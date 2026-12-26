import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  blnkConfigFromEnv, blnkReference, getBalance, getTransaction, getTransactionByReference, recordTransaction,
} from "../_shared/blnk.ts";
import { type PartnerContext } from "./auth.ts";
import { triageDueAt } from "./bsa.ts";
import { GATE_RULE_SET, INBOUND_FUNDING as G } from "./gate_rules.gen.ts";
import {
  apiError, claimIdempotency, idempotencyInProgressResponse, internalErrorResponse, jsonResponse,
  notFoundResponse, pageEnvelope, paginate, parseJsonBody, parsePageParams, serviceUnavailableResponse,
  sha256Hex, storeIdempotencyResponse, validationError,
} from "./lib.ts";
import { screenSender } from "./sdn.ts";

interface Inputs {
  eligible: boolean; screened: boolean; matched: boolean;
  amount: number; prior: number; expected: number;
}

export function fundingDecision(input: Inputs) {
  const fires = [];
  let alerts = 0, held = false, refused = false;
  for (const id of G.order) {
    if (!G.when[id](input)) continue;
    fires.push(id);
    if (G.effect[id] === "alert") alerts++;
    else {
      held = G.effect[id] === "hold";
      refused = G.effect[id] === "refuse";
      break;
    }
  }
  return { fires, alerts, held, refused, ruleSets: [GATE_RULE_SET] };
}

function demoBank(ctx: PartnerContext) {
  return ctx.actorType === "cu_admin" && demoStaff(ctx);
}

function demoStaff(ctx: PartnerContext) {
  return (ctx.actorType === "cu_admin" || ctx.actorType === "pynthia_ops") && ctx.evidenceProvenance === "demo" &&
    Deno.env.get("SUPABASE_URL") === "https://jynsipdvrgqdkeqrlzcv.supabase.co";
}

const FIELDS = "id,account_id,amount_cents,reference,originator,ofac_result,screening_reference,reviewed_at,screening," +
  "cdd_profile_id,round_cents,prior_cents,activity_result,rule_set,status,transaction_id,credited_at,alert_id," +
  "return_reason,returned_at,created_at,provenance";

function invalid(requestId: string, field: string, message: string) {
  return validationError(requestId, [{ field, type: "invalid_value", message }]);
}

// The ledger balance can include funds reserved for outgoing payments.
// Never substitute the account mirror or a receipt subtotal on a failed read.
export async function availableCents(balanceId: string | null): Promise<number | null> {
  if (!balanceId) return null;
  try {
    const ledger = await getBalance(blnkConfigFromEnv(), balanceId);
    const held = ledger.inflight_debit_balance;
    if (ledger.balance_id !== balanceId || ledger.currency !== "USD" ||
      typeof ledger.balance !== "number" || !Number.isSafeInteger(ledger.balance) ||
      typeof held !== "number" || !Number.isSafeInteger(held) || held < 0) return null;
    const available = ledger.balance - held;
    return Number.isSafeInteger(available) ? available : null;
  } catch {
    return null;
  }
}

export async function getInboundWires(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!demoStaff(ctx)) return notFoundResponse(requestId, "route", "GET /inbound-wires");
  const params = new URL(req.url).searchParams;
  const account = params.get("account_id");
  if (params.getAll("account_id").length !== 1 || !account || !/^[\w-]{1,128}$/.test(account)) {
    return invalid(requestId, "account_id", "Supply exactly one account ID.");
  }
  // D16 uses the last receipt ID. Resolve its timestamp inside the same
  // account so a tied review time cannot drop a receipt between pages.
  const after = params.get("after");
  params.delete("after");
  const { limit, errors } = parsePageParams(params);
  if (errors.length) return validationError(requestId, errors);
  const core = db.schema("core");
  const owner = await core.from("account").select("blnk_balance_id")
    .eq("partner_id", ctx.ownerPartnerId).eq("id", account).maybeSingle();
  if (owner.error) return internalErrorResponse(requestId);
  if (!owner.data) return notFoundResponse(requestId, "account", account);

  const scope = { partner_id: ctx.ownerPartnerId, account_id: account, provenance: "demo" };
  let query = core.from("inbound_wire")
    .select("id,sender:originator->>name,amount_cents,status,ofac_result,reviewed_at,activity_result")
    .match(scope).order("reviewed_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
  if (after !== null) {
    const badCursor = () => invalid(requestId, "after", "Supply the last receipt ID for this account.");
    if (!/^iw_[a-f0-9-]{36}$/.test(after)) return badCursor();
    const cursor = await core.from("inbound_wire").select("reviewed_at").match(scope).eq("id", after).maybeSingle();
    if (cursor.error) return internalErrorResponse(requestId);
    if (!cursor.data) return badCursor();
    const stamp = cursor.data.reviewed_at;
    query = query.or(`reviewed_at.lt.${stamp},and(reviewed_at.eq.${stamp},id.lt.${after})`);
  }
  const { data, error } = await query;
  if (error) return internalErrorResponse(requestId);
  const { page, has_more, next_after } = paginate(data ?? [], limit, "id");
  const available_cents = await availableCents(owner.data.blnk_balance_id);
  return jsonResponse({
    ...pageEnvelope(page, { limit, has_more, next_after }), available_cents,
  }, 200, requestId, { "Cache-Control": "private, no-store" });
}

// Save only final business refusals after this request owns the claim.
// Never overwrite a concurrent writer's claim or close a posting that
// still needs reconciliation after a lost response.
async function finalRefusal(
  db: SupabaseClient, ctx: PartnerContext, key: string, requestId: string,
  type: "wire_reference_conflict" | "ineligible_destination" | "wire_not_returnable",
): Promise<Response> {
  const refusal = apiError(409, type, requestId);
  await storeIdempotencyResponse(db, ctx.idempotencyScope, key, 409, await refusal.clone().json());
  return refusal;
}

export async function receiveInboundWire(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const path = "POST /inbound-wires";
  if (!demoBank(ctx)) return notFoundResponse(requestId, "route", path);
  const key = req.headers.get("Idempotency-Key")?.trim();
  if (!key || key.length > 200) return apiError(400, "idempotency_key_required", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (!body || Object.keys(body).some(k => !["account_id","amount_cents","reference","originator"].includes(k))) {
    return invalid(requestId, "body", "Supply the account, amount, reference and US originator only.");
  }
  const account = body.account_id, amount = body.amount_cents, ref = body.reference;
  const sender = body.originator as { name?: unknown; country?: unknown } | null;
  if (typeof account !== "string" || !/^[\w-]{1,128}$/.test(account)) return invalid(requestId, "account_id", "Identify the account.");
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0) return invalid(requestId, "amount_cents", "Use positive whole cents.");
  if (typeof ref !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(ref)) return invalid(requestId, "reference", "Identify the bank instruction.");
  if (!sender || Object.keys(sender).length !== 2 || sender.country !== "US" || typeof sender.name !== "string" ||
    sender.name !== sender.name.trim() || !/^[A-Za-z0-9 .,/'&()-]{1,160}$/.test(sender.name) || !/[A-Za-z]/.test(sender.name)) {
    return invalid(requestId, "originator", "Supply a Latin-script sender name and US country only.");
  }
  const originator = { name: sender.name, country: sender.country };
  const hash = await sha256Hex(JSON.stringify([path, account, amount, ref, originator]));
  const claim = await claimIdempotency(db, ctx.idempotencyScope, key, hash, "iw_" + crypto.randomUUID(), path);
  if (claim.kind === "conflict") return apiError(409, "idempotency_key_reused", requestId);
  if (claim.kind === "in_progress") return idempotencyInProgressResponse(requestId);
  if (claim.kind === "replay") return jsonResponse(claim.responseBody, claim.responseStatus, requestId, { "Idempotent-Replayed": "true" });

  const core = db.schema("core");
  const wires = () => core.from("inbound_wire");
  const internal = "id,account_id,amount_cents,originator,destination,status,screening_reference,cdd_profile_id,round_cents,rule_set";
  const existing = await wires().select(internal).eq("reference", ref).eq("partner_id", ctx.ownerPartnerId).maybeSingle();
  if (existing.error) return internalErrorResponse(requestId);
  let row = existing.data;
  if (row && (row.account_id !== account || row.amount_cents !== amount || row.originator.name !== originator.name ||
    row.originator.country !== originator.country)) {
    return await finalRefusal(db, ctx, key, requestId, "wire_reference_conflict");
  }

  if (!row || row.status === "posting") {
    const { data: context, error } = await core.rpc("inbound_context", { p_account: account, p_partner: ctx.ownerPartnerId });
    if (error) return internalErrorResponse(requestId);
    const eligible = !!context && Number.isSafeInteger(context.round_cents) && context.round_cents >= 0 &&
      Number.isSafeInteger(context.prior_cents) && context.prior_cents >= 0;
    const cfg = blnkConfigFromEnv();
    const resource = { table: "account", id: account };
    const id = row?.id ?? claim.transferId;
    // The existing webhook refreshes an account's balance for each such
    // ledger leg. The receipt id is the stable leg, never the request key.
    const reference = blnkReference(resource, id);
    let txn;
    if (row) {
      // Recover an interrupted finalization even if a later freeze now
      // prevents any NEW movement. Confirm the authoritative by-id leg below.
      try { txn = await getTransactionByReference(cfg, reference); }
      catch { return serviceUnavailableResponse(requestId); }
    }
    if (!txn) {
      const screening = eligible ? await screenSender(originator.name).catch(() => null) : null;
      const matched = !!screening?.matches.length;
      const prior = eligible ? context.prior_cents - (row ? amount : 0) : 0;
      const expected = eligible ? context.round_cents : 0;
      const decision = fundingDecision({ eligible, screened: !!screening, matched, amount, prior, expected });
      if (decision.refused || !screening) {
        if (!eligible && !row) return await finalRefusal(db, ctx, key, requestId, "ineligible_destination");
        if (!eligible) return apiError(409, "ineligible_destination", requestId);
        return serviceUnavailableResponse(requestId, "Current Treasury SDN names and aliases are required.");
      }
      const screeningReference = "OFAC-SDN:" + screening.primary.sha256 + ":" + screening.aliases.sha256;
      if (!row) {
        const hold = decision.held ? {
          status: "in_review", code: "inbound_wire.held", alert_id: "alert_" + id,
          triage_due_at: triageDueAt(new Date()),
        } : { status: "posting" };
        const receipt = await wires().insert({
          id, reference: ref, account_id: account, amount_cents: amount, originator,
          partner_id: ctx.ownerPartnerId, received_by: ctx.tokenId, entity_id: context.entity_id,
          destination: context.destination, cdd_profile_id: context.cdd_profile_id,
          prior_cents: prior, round_cents: expected, rule_set: GATE_RULE_SET,
          activity_result: G.when.hold({ amount, prior, expected, matched: false }) ? "above_expectation" : "within_expectation",
          screening, ofac_result: matched ? "potential_match" : "clear", screening_reference: screeningReference,
          ...hold,
        }).select(internal).single();
        if (receipt.error?.code === "23505" || receipt.error?.code === "P4009") {
          return apiError(409, "receipt_changed", requestId);
        }
        if (receipt.error) return internalErrorResponse(requestId, receipt.error);
        row = receipt.data;
      } else if (decision.held || row.destination !== context.destination || row.screening_reference !== screeningReference ||
        row.cdd_profile_id !== context.cdd_profile_id || row.round_cents !== expected || row.rule_set !== GATE_RULE_SET) {
        return apiError(409, "receipt_reconciliation_required", requestId);
      }
    }
    if (!row) return internalErrorResponse(requestId);
    if (row.status === "in_review") {
      // The filing trigger commits both events and the linked alert. Confirm
      // their presence before returning the original hold to the operator.
      const audit = [{ code: "bsa_alert.created" }, { code: "bsa_alert.triage.timer" }];
      const receipt = await core.from("event").select("code").in("id", ["evt_alert_"+id,"evt_alert_"+id+"_triage_timer"]);
      if (receipt.error || audit.some(({code}) => !receipt.data.some(event => event.code === code))) {
        return internalErrorResponse(requestId);
      }
    }
    if (row.status === "posting") {
      try {
        txn ??= (await recordTransaction(cfg, {
          coreResource: resource, leg: id, metaData: { inbound_wire_id: id }, currency: "USD",
          source: "@FedWire", destination: row.destination, amountCents: amount, allowOverdraft: true,
          description: "Domestic inbound wire receipt",
        })).transaction;
        const actual = await getTransaction(cfg, txn.transaction_id);
        if (actual.status !== "APPLIED" || actual.reference !== reference || actual.destination !== row.destination ||
          Number(actual.precise_amount) !== amount || actual.precision !== 100 || actual.currency !== "USD" ||
          actual.meta_data?.inbound_wire_id !== id) return serviceUnavailableResponse(requestId, "Awaiting ledger confirmation.");
        const credited = await wires().update({
          status: "credited", code: "inbound_wire.credited", transaction_id: actual.transaction_id,
        }).eq("id", id).eq("status", "posting").select("id");
        if (credited.error) return internalErrorResponse(requestId, credited.error);
      } catch {
        return serviceUnavailableResponse(requestId, "Retry the same reference for ledger confirmation.");
      }
    }
  }
  // The credit and its audit event are already durable. If a separate
  // balance refresh failed, a retry repairs the mirror without posting again.
  if (row.status === "posting" || row.status === "credited") {
    const asOf = new Date().toISOString();
    const ledger = await getBalance(blnkConfigFromEnv(), row.destination).catch(() => null);
    if (!ledger || !Number.isSafeInteger(ledger.balance)) return serviceUnavailableResponse(requestId);
    const mirror = await core.from("account").update({ balance: ledger.balance, balance_synced_at: asOf })
      .eq("id", account).eq("blnk_balance_id", row.destination).lt("balance_synced_at", asOf);
    if (mirror.error) return internalErrorResponse(requestId, mirror.error);
  }
  const saved = await wires().select(FIELDS).eq("id", row.id).single();
  if (saved.error) return internalErrorResponse(requestId);
  await storeIdempotencyResponse(db, ctx.idempotencyScope, key, 201, saved.data);
  return jsonResponse(saved.data, 201, requestId);
}

export async function returnInboundWire(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!demoBank(ctx)) return notFoundResponse(requestId, "route", "inbound-wires");
  const key = req.headers.get("Idempotency-Key")?.trim();
  if (!key || key.length > 200) return apiError(400, "idempotency_key_required", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!body || Object.keys(body).length !== 1 || !/\p{L}/u.test(reason) || reason.length > 2000 || reason.includes("\0")) {
    return invalid(requestId, "reason", "Explain the return in writing.");
  }
  // Share the bank credential's keyspace with receipt intake. A claim
  // covers both the operation and its target before touching any hold.
  const path = "POST /inbound-wires/{id}/return";
  const hash = await sha256Hex(JSON.stringify([path, id, reason]));
  const claim = await claimIdempotency(db, ctx.idempotencyScope, key, hash, id, path);
  if (claim.kind === "conflict") return apiError(409, "idempotency_key_reused", requestId);
  if (claim.kind === "in_progress") return idempotencyInProgressResponse(requestId);
  if (claim.kind === "replay") {
    return jsonResponse(claim.responseBody, claim.responseStatus, requestId, { "Idempotent-Replayed": "true" });
  }
  const wires = () => db.schema("core").from("inbound_wire");
  const result = await wires().update({
    status: "returned", code: "inbound_wire.returned", returned_by: ctx.tokenId, return_reason: reason,
  }).eq("partner_id", ctx.ownerPartnerId).eq("id", id).eq("status","in_review").eq("ofac_result","clear").select(FIELDS).maybeSingle();
  if (result.error) return internalErrorResponse(requestId, result.error);
  let saved = result.data;
  if (!saved) {
    // A previous attempt can commit the return and audit event but lose
    // its response. Recover only this actor's identical, immutable return.
    const retry = await wires().select(FIELDS).eq("partner_id", ctx.ownerPartnerId).eq("id", id)
      .eq("status", "returned").eq("returned_by", ctx.tokenId).eq("return_reason", reason).maybeSingle();
    if (retry.error) return internalErrorResponse(requestId);
    saved = retry.data;
  }
  if (!saved) return await finalRefusal(db, ctx, key, requestId, "wire_not_returnable");
  await storeIdempotencyResponse(db, ctx.idempotencyScope, key, 200, saved);
  return jsonResponse(saved, 200, requestId);
}
