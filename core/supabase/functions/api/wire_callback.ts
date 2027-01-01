// PAY-2 and the client's own decision on a wire. Operations file a verified
// contact, then a call placed to it with the evidence, then attach that call
// to a wire. The database compares the payee details and the times. Nothing
// here creates a call by itself, and a receipt that no contact was available
// cannot change the gate.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { PartnerContext } from "./auth.ts";
import { GATE_RULE_SET, WIRE_BENEFICIARY as G } from "./gate_rules.gen.ts";
import {
  apiError, internalErrorResponse, isUuid, jsonResponse, notFoundResponse, pageEnvelope, paginate,
  parseJsonBody, parsePageParams, serviceUnavailableResponse, sha256Hex, validationError,
} from "./lib.ts";
import { screenSender as screenName, searchable, StaleList } from "./sdn.ts";
import { blnkConfigFromEnv } from "../_shared/blnk.ts";
import { releaseDeclinedWire } from "./wire_funding.ts";

interface Inputs {
  profiled: boolean;
  screened: boolean;
  matched: boolean;
  confirmed: boolean;
  known_payee: boolean;
  releasing: boolean;
}

export function beneficiaryDecision(input: Inputs) {
  const rule = G.order.find((id) => G.when[id](input));
  return {
    fires: rule ? [rule] : [], alerts: 0, held: false,
    refused: !!rule && G.effect[rule] === "refuse", ruleSets: [GATE_RULE_SET],
  };
}

type Screening = { result?: string } | null | undefined;
type GateRow = {
  business_prior_cents?: number | null; prepared_by_person?: string | null; payee_check?: string | null;
};
const profiledWire = (row: GateRow) => row.business_prior_cents !== null || !!row.prepared_by_person;

// Read payee_check with these columns. The database computes it from the calls.
export function callbackRequired(row: GateRow) {
  // The G1 snapshot is immutable. A waiver of a limit does not remove it.
  return G.when.callback_required({
    profiled: profiledWire(row), releasing: true,
    confirmed: row.payee_check === "confirmed", known_payee: row.payee_check === "known_payee",
  });
}

/** Is there no clear comparison of this wire's payee on its record? */
export function screeningMissing(row: { beneficiary_screening?: Screening }) {
  const s = row.beneficiary_screening;
  return G.when.screening_required({ screened: !!s, matched: !!s && s.result !== "clear" });
}

/**
 * The rule that stops a second approval or a release of this wire, or null.
 * Read beneficiary_screening with the columns above. A wire with no saved
 * comparison was prepared before every payee was screened, and stops here.
 */
export function releaseRefusal(row: GateRow & { beneficiary_screening?: Screening }) {
  const s = row.beneficiary_screening;
  const decision = beneficiaryDecision({
    profiled: profiledWire(row), releasing: true,
    confirmed: row.payee_check === "confirmed", known_payee: row.payee_check === "known_payee",
    screened: !!s, matched: !!s && s.result !== "clear",
  });
  return decision.refused ? decision.fires[0] : null;
}

/** The answer to a second approval or release that releaseRefusal stopped. */
export function releaseRefused(
  rule: NonNullable<ReturnType<typeof releaseRefusal>>, requestId: string, wireId: string, act: string, close = "Cancel it",
): Response {
  if (rule === "callback_required") {
    return apiError(409, "callback_required", requestId, {
      detail: `Independent beneficiary confirmation is required before ${act}.`,
    });
  }
  return apiError(409, "beneficiary_screening_required", requestId, {
    title: "Payee Screening Required", resourceId: wireId,
    detail: "This wire has no clear sanctions screening of its payee on record, so it cannot go on to " +
      `${act}. ${close} and prepare it again.`,
  });
}

/** What is wrong with a payee name, or null. Every wire names a payee the check can compare. */
export function payeeNameProblem(name: unknown): { type: string; message: string } | null {
  if (typeof name !== "string" || !name.trim()) {
    return { type: "missing_field", message: "the payee's name is required: every wire's payee is screened" };
  }
  if (name.length > 256) return { type: "invalid_value", message: "the payee's name must be at most 256 characters" };
  if (!searchable(name)) {
    return {
      type: "invalid_value",
      message: "the payee's name must contain Latin letters or digits: the sanctions screening cannot compare this name",
    };
  }
  return null;
}

// Run for every wire, after the reservation trigger has determined the actual
// profile, but before opening approvals or holding any funds. Conditional
// writes preserve the original evidence on retries. Refusals free the volume
// reservation. A wire under the bank profile takes only the exact US payee
// details its callback compares. Any other wire needs a name to compare.
export async function screenWire(
  db: SupabaseClient, wireId: string, beneficiary: Record<string, unknown>, profiled: boolean, requestId: string,
): Promise<Response | null> {
  const { name, country, routing_number, account_number } = beneficiary;
  const named = payeeNameProblem(name) === null;
  const valid = named && (!profiled ||
    country === "US" && typeof routing_number === "string" && /^\d{9}$/.test(routing_number) &&
    typeof account_number === "string" && /^\d{1,17}$/.test(account_number) &&
    Object.keys(beneficiary).every((key) => ["name", "country", "routing_number", "account_number"].includes(key)));
  let stale = false;
  const result = valid
    ? await screenName(name as string).catch((err) => {
      stale = err instanceof StaleList;
      console.error(`[${requestId}] payee screening of ${wireId}: ${err instanceof Error ? err.message : "failed"}`);
      return null;
    })
    : null;
  const matched = !!result?.matches.length;
  const decision = beneficiaryDecision({
    profiled, releasing: false, confirmed: false, known_payee: false, matched, screened: !!result,
  });
  const screening = result ? {
    ...result,
    result: matched ? "potential_match" : "clear",
    reference: `OFAC-SDN:${wireId}:${result.primary.sha256}:${result.aliases.sha256}`,
    rule_set: GATE_RULE_SET,
  } : null;
  const { data, error } = await db.schema("core").from("wire_transfer")
    .update({ beneficiary_screening: screening, status: decision.refused ? "rejected" : "pending_approval" })
    .eq("id", wireId).eq("status", "pending_approval").is("beneficiary_screening", null)
    .select("id").maybeSingle();
  if (error || !data) return internalErrorResponse(requestId, error);
  if (!valid) return validationError(requestId, [{
    type: "invalid_value", field: named ? "beneficiary" : "beneficiary.name",
    message: named
      ? "Supply only the payee name, US country, routing number and account number."
      : payeeNameProblem(name)!.message,
  }]);
  if (!result) {
    return serviceUnavailableResponse(requestId, stale
      ? "Treasury's sanctions lists are out of date (more than 30 days old), so the payee could not be screened. " +
        "The wire is rejected. Prepare it again, with a new Idempotency-Key, once Treasury publishes."
      : "Treasury's sanctions lists could not be fetched, so the payee could not be screened. " +
        "A current Treasury name and alias check is required. The wire is rejected. Prepare it again shortly, " +
        "with a new Idempotency-Key.");
  }
  if (decision.refused) {
    return apiError(422, "beneficiary_review_required", requestId, {
      title: "Payee Matches A Sanctions Name", resourceId: wireId,
      detail: "The payee's name matches a name or alias on Treasury's sanctions lists. The wire is rejected.",
    });
  }
  return null;
}

export async function postWireCallback(
  req: Request, wireId: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!isUuid(wireId)) return notFoundResponse(requestId, "wire_transfer", wireId);
  const key = req.headers.get("Idempotency-Key")?.trim();
  if (!key || key.length > 200) return apiError(400, "idempotency_key_required", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  const reference = body?.reference;
  if (body && Object.keys(body).length === 1 && text(reference, 200)) {
    return await attachCall(db, wireId, reference, requestId, ctx);
  }
  if (body?.outcome !== "not_attempted" || Object.keys(body).length !== 1) {
    return validationError(requestId, [{
      type: "invalid_value", field: "reference",
      message: "Supply only the reference of a filed call, or only outcome not_attempted.",
    }]);
  }
  // The profile guard makes the owner immutable on profiled wires.
  // Verify that owner before asking the RPC to create or replay a receipt.
  const owned = await db.schema("core").from("wire_transfer").select("id")
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).not("business_prior_cents", "is", null).maybeSingle();
  if (owned.error) return internalErrorResponse(requestId, owned.error);
  if (!owned.data) return notFoundResponse(requestId, "wire_transfer", wireId);
  const { data, error } = await db.schema("core").rpc("record_wire_no_contact", {
    p_id: wireId, p_actor: ctx.tokenId, p_provenance: ctx.evidenceProvenance,
    p_key: await sha256Hex(JSON.stringify([ctx.instanceId, ctx.tokenId, key])),
    code: "wire_transfer.callback.recorded",
  });
  if (error?.code === "P4004") return notFoundResponse(requestId, "wire_transfer", wireId);
  if (error?.code === "P4009") return apiError(409, error.message, requestId);
  if (error) return internalErrorResponse(requestId, error);
  const r = data.receipt;
  return jsonResponse({
    id: r.id, wire_id: r.wire_id, outcome: r.outcome, reason: r.reason,
    recorded_at: r.recorded_at, recorded_by: r.recorded_by,
  }, 201, requestId, data.replay ? { "Idempotent-Replayed": "true" } : {});
}

const text = (value: unknown, max: number): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= max && !value.includes("\0");

function refusal(error: { code?: string; message: string }, requestId: string, table: string, id: string): Response {
  if (error.code === "P4003") return apiError(403, error.message, requestId);
  if (error.code === "P4004") return notFoundResponse(requestId, table, id);
  if (error.code === "P4009") return apiError(409, error.message, requestId);
  return internalErrorResponse(requestId, error);
}

async function attachCall(
  db: SupabaseClient, wireId: string, reference: string, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const { data, error } = await db.schema("core").rpc("link_wire_callback", {
    p_actor: ctx.tokenId, p_partner: ctx.ownerPartnerId, p_wire: wireId, p_reference: reference,
    p_provenance: ctx.evidenceProvenance, code: "wire_transfer.callback.recorded",
  });
  if (error) return refusal(error, requestId, "wire_transfer", wireId);
  const saved = await db.schema("core").from("beneficiary_callback")
    .select("id,wire_id,reference,outcome,recorded_at,recorded_by").eq("id", data.callback_id).single();
  if (saved.error) return internalErrorResponse(requestId, saved.error);
  const c = saved.data;
  return jsonResponse({
    id: c.id, wire_id: c.wire_id, reference: c.reference, outcome: c.outcome,
    recorded_at: c.recorded_at, recorded_by: c.recorded_by,
  }, 201, requestId, data.replay ? { "Idempotent-Replayed": "true" } : {});
}

const CONTACT_COLS = "id, name, phone, verification_method, verified_by, verified_at";
const privateHeaders = { "Cache-Control": "private, no-store" };

/** GET /beneficiary-contacts */
export async function getBeneficiaryContacts(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (ctx.tokenId === "tok_demo_bootstrap") return apiError(403, "operations_required", requestId);
  const q = new URL(req.url).searchParams;
  const { limit, after, errors } = parsePageParams(q);
  if (errors.length) return validationError(requestId, errors);
  let query = db.schema("core").from("beneficiary_contact").select(CONTACT_COLS)
    .eq("partner_id", ctx.ownerPartnerId).order("verified_at", { ascending: false }).limit(limit + 1);
  const name = q.get("name");
  if (name) query = query.ilike("name", name.replace(/[\\%_]/g, "\\$&"));
  if (after) query = query.lt("verified_at", after);
  const { data, error } = await query;
  if (error) return internalErrorResponse(requestId, error);
  const { page, has_more, next_after } = paginate(data ?? [], limit, "verified_at");
  return jsonResponse(pageEnvelope(page, { limit, has_more, next_after }), 200, requestId, privateHeaders);
}

async function requestKey(req: Request, ctx: PartnerContext): Promise<string | null> {
  const key = req.headers.get("Idempotency-Key")?.trim();
  return key && key.length <= 200 ? await sha256Hex(JSON.stringify([ctx.instanceId, ctx.tokenId, key])) : null;
}

/** POST /beneficiary-contacts. The database sets verified_at. */
export async function postBeneficiaryContact(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const key = await requestKey(req, ctx);
  if (!key) return apiError(400, "idempotency_key_required", requestId);
  const body = (await parseJsonBody(req) ?? {}) as Record<string, unknown>;
  const { name, phone, verification_method } = body;
  const field = !text(name, 256) ? "name" : typeof phone !== "string" || !/^\+[1-9]\d{7,14}$/.test(phone) ? "phone"
    : !text(verification_method, 1000) ? "verification_method"
    : Object.keys(body).find((k) => !["name", "phone", "verification_method"].includes(k));
  if (field) return validationError(requestId, [{ type: "invalid_value", field, message: "Supply a payee name, an E.164 phone and how it was verified." }]);
  const { data, error } = await db.schema("core").rpc("verify_beneficiary_contact", {
    p_actor: ctx.tokenId, p_partner: ctx.ownerPartnerId, p_name: name, p_phone: phone, p_method: verification_method,
    p_key: key, p_provenance: ctx.evidenceProvenance, code: "beneficiary.contact.verified",
  });
  if (error) return refusal(error, requestId, "beneficiary_contact", "new");
  const saved = await db.schema("core").from("beneficiary_contact").select(CONTACT_COLS).eq("id", data.contact_id).single();
  if (saved.error) return internalErrorResponse(requestId, saved.error);
  const c = saved.data;
  return jsonResponse({
    id: c.id, name: c.name, phone: c.phone, verification_method: c.verification_method,
    verified_by: c.verified_by, verified_at: c.verified_at,
  }, 201, requestId, { ...privateHeaders, ...(data.replay ? { "Idempotent-Replayed": "true" } : {}) });
}

/** POST /beneficiary-contacts/{id}/calls. An operator attests to a call and files its evidence. */
export async function postBeneficiaryCall(
  req: Request, contactId: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const key = await requestKey(req, ctx);
  if (!key) return apiError(400, "idempotency_key_required", requestId);
  const body = (await parseJsonBody(req) ?? {}) as Record<string, unknown>;
  const { reference, routing_number, account_number, outcome, performed_by, performed_at, evidence_text } = body;
  const checks: Record<string, boolean> = {
    reference: text(reference, 200),
    routing_number: typeof routing_number === "string" && /^\d{9}$/.test(routing_number),
    account_number: typeof account_number === "string" && /^\d{1,17}$/.test(account_number),
    outcome: typeof outcome === "string" && ["confirmed", "not_confirmed", "no_answer"].includes(outcome),
    performed_by: text(performed_by, 200),
    // Require a zone. A bare local time could shift the call across a wire.
    performed_at: typeof performed_at === "string" && /^\d{4}-\d\d-\d\dT.+(Z|[+-]\d\d:\d\d)$/.test(performed_at) &&
      !Number.isNaN(Date.parse(performed_at)),
    evidence_text: text(evidence_text, 20000),
  };
  const field = Object.keys(checks).find((k) => !checks[k]) ?? Object.keys(body).find((k) => !(k in checks));
  if (field) return validationError(requestId, [{ type: "invalid_value", field, message: "Supply the complete record of the call." }]);
  const { data, error } = await db.schema("core").rpc("record_beneficiary_call", {
    p_actor: ctx.tokenId, p_partner: ctx.ownerPartnerId, p_contact: contactId, p_reference: reference,
    p_routing: routing_number, p_account: account_number, p_outcome: outcome, p_performed_by: performed_by,
    p_performed_at: performed_at, p_evidence: evidence_text, p_key: key,
    p_provenance: ctx.evidenceProvenance, code: "beneficiary.callback.filed",
  });
  if (error) return refusal(error, requestId, "beneficiary_contact", contactId);
  const saved = await db.schema("core").from("beneficiary_callback")
    .select("id,contact_id,contact_verified_at,reference,outcome,performed_by,performed_at,evidence_sha256,recorded_by,recorded_at")
    .eq("id", data.callback_id).single();
  if (saved.error) return internalErrorResponse(requestId, saved.error);
  const c = saved.data;
  return jsonResponse({
    id: c.id, contact_id: c.contact_id, contact_verified_at: c.contact_verified_at, reference: c.reference,
    outcome: c.outcome, performed_by: c.performed_by, performed_at: c.performed_at,
    evidence_sha256: c.evidence_sha256, recorded_by: c.recorded_by, recorded_at: c.recorded_at,
  }, 201, requestId, { ...privateHeaders, ...(data.replay ? { "Idempotent-Replayed": "true" } : {}) });
}

// ------------------------------------------------- the client's own authority

/** Is this the client's own business account? Callers answer 404 when not. */
export async function ownsWireAccount(
  db: SupabaseClient, ctx: PartnerContext, accountId: string | undefined,
): Promise<boolean> {
  if (!ctx.client || !accountId || ctx.client.account_id && ctx.client.account_id !== accountId) return false;
  const { data, error } = await db.schema("core").from("account").select("id").eq("id", accountId)
    .eq("partner_id", ctx.ownerPartnerId).eq("entity_id", ctx.client.entity_id).maybeSingle();
  if (error) throw new Error(`client account lookup: ${error.message}`);
  return !!data;
}

/**
 * Does this act need a personal administrator, and is this one? Once the bank
 * has activated an administrator or approver on a business, its wires need
 * them. The insert trigger and the approval guard enforce the same rule.
 */
export async function administratorRequired(
  db: SupabaseClient, requestId: string, ctx: PartnerContext, accountId: string, personal: boolean,
): Promise<Response | null> {
  if (!ctx.client) {
    return personal
      ? apiError(403, "personal_session_required", requestId, {
        detail: "This business has its own administrators and approvers. One of them must do this.",
      })
      : null;
  }
  const { data, error } = await db.schema("core").rpc("client_payment_access", {
    p_session: ctx.client.session_id, p_account: accountId,
  }).maybeSingle();
  if (error) return internalErrorResponse(requestId, error);
  const access = data as { role: string } | null;
  if (!access) return apiError(403, "payment_access_refused", requestId);
  return access.role === "administrator" ? null : apiError(403, "administrator_required", requestId);
}

export async function personalPayments(db: SupabaseClient, entityId: string | null): Promise<boolean> {
  if (!entityId) return false;
  const { data, error } = await db.schema("core").rpc("personal_payments_required", { p_entity: entityId });
  if (error) throw new Error(`payment authority lookup: ${error.message}`);
  return data === true;
}

/** ACH and book transfers have no personal approval, so a partner token cannot send such a business's money to others. */
export async function partnerRailRefused(
  db: SupabaseClient, requestId: string, ctx: PartnerContext, payer: string | null, payee?: string | null,
): Promise<Response | null> {
  if (ctx.actorType !== "partner" || payer && payer === payee || !await personalPayments(db, payer)) return null;
  return apiError(403, "personal_approval_required", requestId, {
    title: "Personal Approval Required",
    detail: "This business approves its own payments, which ACH and transfers to others do not support yet. " +
      "Its administrator can prepare a wire.",
  });
}

/** An approver's decision, committed with its evidence under the wire's lock. */
export async function decideClientWire(
  db: SupabaseClient, wireId: string, outcome: string, note: unknown, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!ctx.client) {
    return apiError(403, "personal_approval_required", requestId, {
      detail: "An approver at this business must decide this wire personally.",
    });
  }
  if (note !== undefined && note !== null && !text(note, 2000)) {
    return validationError(requestId, [{ type: "invalid_value", field: "note", message: "Expected up to 2000 characters." }]);
  }
  const { data, error } = await db.schema("core").rpc("decide_client_wire", {
    p_session: ctx.client.session_id, p_partner: ctx.ownerPartnerId, p_wire: wireId, p_outcome: outcome,
    p_note: note ?? null, p_provenance: ctx.evidenceProvenance, code: "eps.wire.second_approval",
  });
  if (error) return refusal(error, requestId, "wire_transfer", wireId);
  if (outcome === "reject") {
    const pending = await releaseDeclinedWire(db, blnkConfigFromEnv(), wireId, requestId, ctx);
    if (pending) return pending;
  }
  return jsonResponse({
    id: data.approval_id, resource_type: "wire_transfer", resource_id: wireId, outcome,
    originator_person: data.originator_person, approver_person: data.approver_person, decided_at: data.decided_at,
  }, 200, requestId, data.replay ? { "Idempotent-Replayed": "true" } : {});
}

/** Who prepared and decided, and the completed call. For dedicated staff on one wire. */
export async function clientWireRecord(db: SupabaseClient, wireId: string) {
  const [approval, call] = await Promise.all([
    db.schema("core").from("payment_approval")
      .select("created_by,created_at,prepared_by_person,approved_by,approved_at,approved_by_person,rejected_by,rejected_at," +
        "rejected_by_person,decided_by_role,decision_note")
      .eq("resource_type", "wire_transfer").eq("resource_id", wireId).maybeSingle<Record<string, string | null>>(),
    db.schema("core").from("beneficiary_callback")
      .select("reference,outcome,performed_by,performed_at,recorded_by,recorded_at,linked_by,linked_at,contact_verified_at," +
        "evidence_text,evidence_sha256,contact:beneficiary_contact!inner(name,phone,verification_method,verified_by)")
      .eq("wire_id", wireId).order("performed_at", { ascending: false }).limit(1).maybeSingle<Record<string, unknown>>(),
  ]);
  if (approval.error || call.error) throw new Error("wire evidence lookup failed");
  return { approval: approval.data, call: call.data };
}

export async function personNames(db: SupabaseClient, ids: (string | null | undefined)[]) {
  const wanted = ids.filter((id): id is string => !!id);
  if (!wanted.length) return new Map<string, string>();
  const { data, error } = await db.schema("core").from("entity").select("id,name").in("id", wanted);
  if (error) throw new Error("person lookup failed");
  return new Map((data ?? []).map((row) => [row.id as string, row.name as string]));
}
