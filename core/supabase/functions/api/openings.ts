import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  blnkConfigFromEnv, BlnkError, createCustomerBalance, getBalance, recordTransaction,
} from "../_shared/blnk.ts";
import { type PartnerContext } from "./auth.ts";
import { scopeToPartner } from "./ownership.ts";
import { ownershipGaps, traceOwnership } from "./beneficial_owners.ts";
import {
  apiError, bankErrorResponse, internalErrorResponse, jsonResponse, notFoundResponse,
  pageEnvelope, paginate, parseJsonBody, parsePageParams, validationError,
} from "./lib.ts";

const APPLICATION = "id,entity_id,entity_name,account_type,opening_deposit_cents,status,created_at";
const DECISION = "id,entity_id,entity_name,account_type,opening_deposit_cents,status,created_at,approved_by,approved_at,reason,recommendation,recommendation_reason,recommended_by,recommended_at";

export async function getAccountOpenings(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const { limit, after, errors } = parsePageParams(params);
  const entity = params.get("entity_id");
  const status = params.get("status");
  if (entity === "") errors.push({ type: "invalid_value", field: "entity_id", message: "Expected an entity id." });
  if (status !== null && !["pending", "approved", "open"].includes(status)) {
    errors.push({ type: "invalid_value", field: "status", message: "Expected pending, approved or open." });
  }
  if (errors.length) return validationError(requestId, errors);
  // A partner can track its applications without seeing the bank's internal notes.
  const columns = ctx.actorType === "partner" ? APPLICATION : `${DECISION},identity_hold`;
  let q = scopeToPartner(db.schema("core").from("account_opening").select(columns), ctx)
    .order("created_at", { ascending: false }).limit(limit + 1);
  if (entity) q = q.eq("entity_id", entity);
  if (status) q = q.eq("status", status);
  if (after) q = q.lt("created_at", after);
  const { data, error } = await q;
  if (error) return internalErrorResponse(requestId, error);
  const { page, has_more, next_after } = paginate(data as unknown as Record<string, unknown>[], limit);
  if (ctx.actorType !== "partner" && page.length) {
    // The database gives the notes to a named staff credential only. The
    // shared demo credential authenticates as operations and gets none.
    const notes = await db.schema("core").rpc("savings_reviews", {
      p_actor: ctx.tokenId, p_instance: ctx.instanceId, p_openings: page.map((row) => row.id),
    });
    if (notes.error) return internalErrorResponse(requestId, notes.error);
    for (const row of page) row.savings_review = notes.data[String(row.id)] ?? null;
  }
  return jsonResponse(pageEnvelope(page, { limit, has_more, next_after }), 200, requestId);
}

export async function recommendAccountOpening(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (body?.recommendation !== "approve") {
    return validationError(requestId, [{ type: "invalid_value", field: "recommendation", message: "Expected approve." }]);
  }
  const unknown = Object.keys(body).find((key) => key !== "recommendation" && key !== "reason");
  if (unknown !== undefined) {
    return validationError(requestId, [{ type: "invalid_value", field: unknown, message: "Unexpected field." }]);
  }
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length > 2000 || !/\p{L}/u.test(reason) || reason.includes("\0")) {
    return validationError(requestId, [{ type: "invalid_value", field: "reason", message: "Explain the recommendation in writing, up to 2000 characters." }]);
  }

  // A conditional update and its trigger commit the note, time and audit
  // event together. A racing analyst can neither replace it nor approve it.
  const openings = () => db.schema("core").from("account_opening");
  const { data, error } = await openings().update({
    recommendation: body.recommendation, recommendation_reason: reason,
    recommended_by: ctx.tokenId, code: "account.opening.reviewed",
  }).eq("id", id).eq("status", "pending").is("recommended_by", null)
    .neq("submitted_by", ctx.tokenId).select(DECISION).maybeSingle();
  if (error?.code === "P4009") return apiError(409, error.message, requestId);
  if (error) return internalErrorResponse(requestId, error);
  if (data) return jsonResponse(data, 201, requestId);
  const existing = await openings().select("id").eq("id", id).maybeSingle();
  if (existing.error) return internalErrorResponse(requestId, existing.error);
  if (!existing.data) return notFoundResponse(requestId, "account_opening", id);
  return apiError(409, "opening_conflict", requestId, {
    detail: "Only an unreviewed pending application from another applicant can receive a recommendation.",
  });
}

export async function approveAccountOpening(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!reason || reason.length > 2000) {
    return validationError(requestId, [{ type: "invalid_value", field: "reason", message: "Give the approval reason in 1 to 2000 characters." }]);
  }
  const openings = () => db.schema("core").from("account_opening");
  const { data: app, error } = await openings().select("*").eq("id", id).maybeSingle();
  if (error) return internalErrorResponse(requestId, error);
  if (!app) return notFoundResponse(requestId, "account_opening", id);
  const conflict = (detail: string) => apiError(409, "opening_conflict", requestId, { detail });
  if (app.submitted_by === ctx.tokenId) return conflict("The applicant cannot approve their own request.");
  if (app.recommended_by === ctx.tokenId) return conflict("The analyst cannot approve their recommendation.");
  if (app.status !== "pending" && (app.approved_by !== ctx.tokenId || app.reason !== reason)) {
    return conflict("A bank decision has already been recorded.");
  }
  const result = async () => {
    const { data, error } = await openings().select(DECISION).eq("id", id).single();
    if (error) return internalErrorResponse(requestId, error);
    return jsonResponse(data, 200, requestId);
  };
  if (app.status === "open") return await result();
  if (app.status === "pending") {
    const chain = await traceOwnership(db, app.entity_id, ctx);
    if (!chain.complete) return conflict(`Complete ownership review before opening. ${ownershipGaps(chain).join("; ")}.`);
  }
  const cfg = blnkConfigFromEnv();
  // Only one reviewer can win. The approval, EDD check and audit event share
  // a DB transaction. A lost worker can be retried after its lease expires.
  const lease = crypto.randomUUID();
  const lease_until = new Date(Date.now() + 120000).toISOString();
  const patch = app.status === "pending" ? {
    status: "approved", reason, approved_by: ctx.tokenId, code: "account.opening.approved",
    provenance: app.provenance === "demo" ? "demo" : ctx.evidenceProvenance,
    lease, lease_until,
  } : { lease, lease_until };
  let claim = openings().update(patch).eq("id", id).eq("status", app.status);
  if (app.status === "approved") claim = claim.lt("lease_until", new Date().toISOString());
  const { data: approved, error: claimErr } = await claim.select("*").maybeSingle();
  if (claimErr?.message === "independent_identity_required") {
    return conflict("Independent identity checks and bank confirmation are required before opening any account for this business.");
  }
  if (claimErr?.message === "identity_file_changed") {
    return conflict("The owners or roles changed while this was being decided. Read the application again.");
  }
  if (claimErr?.message === "savings_terms_required") {
    return conflict("Savings needs identity evidence and its own signed savings terms before the bank can approve it.");
  }
  if (claimErr?.message === "outstanding_edd") return conflict("Complete enhanced due diligence first.");
  if (claimErr) return internalErrorResponse(requestId, claimErr);
  if (!approved) return conflict("Another approval is in progress. Refresh the queue.");
  const finish = () => openings().update({ lease: null, lease_until: new Date().toISOString() })
    .eq("id", id).eq("lease", lease);
  const resource = { table: "account", id };
  try {
    let balanceId = approved.blnk_balance_id;
    if (!balanceId) {
      const { mirror } = await createCustomerBalance(cfg, { coreResource: resource, currency: "USD" });
      balanceId = mirror.blnk_balance_id;
      const saved = await openings().update({
        blnk_balance_id: balanceId, blnk_ledger_id: mirror.blnk_ledger_id,
      }).eq("id", id).eq("lease", lease).select("id").single();
      if (saved.error) throw saved.error;
    }
    const amount = approved.opening_deposit_cents;
    if (amount) {
      // The exact same Blnk reference is reused across delivery retries.
      await recordTransaction(cfg, {
        coreResource: resource, leg: "open", amountCents: amount, currency: "USD",
        source: "@OpeningFunding", destination: balanceId, description: "opening deposit", allowOverdraft: true,
      });
    }
    const balance = amount ? (await getBalance(cfg, balanceId)).balance : 0;
    if (balance !== (amount ?? 0)) throw new BlnkError("Pending opening balance", 502, {});
    const opened = await openings().update({ status: "open", balance, lease: null, lease_until: null })
      .eq("id", id).eq("lease", lease).select("id").single();
    if (opened.error) throw opened.error;
    return await result();
  } catch (e) {
    await finish();
    if (e instanceof BlnkError) return bankErrorResponse(requestId);
    return internalErrorResponse(requestId, e);
  }
}
