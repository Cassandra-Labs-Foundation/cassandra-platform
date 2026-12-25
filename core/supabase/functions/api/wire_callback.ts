// PAY-2. Until the bank supplies an independent verified contact and callback
// source, every profiled instruction needs its own check. A staff receipt can
// explain why no call was made. It cannot change the gate.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { PartnerContext } from "./auth.ts";
import { GATE_RULE_SET, WIRE_BENEFICIARY as G } from "./gate_rules.gen.ts";
import {
  apiError, internalErrorResponse, isUuid, jsonResponse, notFoundResponse,
  parseJsonBody, serviceUnavailableResponse, sha256Hex, validationError,
} from "./lib.ts";
import { screenSender as screenName } from "./sdn.ts";

interface Inputs {
  profiled: boolean;
  screened: boolean;
  matched: boolean;
  releasing: boolean;
}

export function beneficiaryDecision(input: Inputs) {
  const rule = G.order.find((id) => G.when[id](input));
  return {
    fires: rule ? [rule] : [], alerts: 0, held: false,
    refused: !!rule && G.effect[rule] === "refuse", ruleSets: [GATE_RULE_SET],
  };
}

export function callbackRequired(row: { business_prior_cents?: number | null }) {
  // The G1 snapshot is immutable. A waiver of a limit does not remove it.
  return G.when.callback_required({ profiled: row.business_prior_cents !== null, releasing: true });
}

// Run after the reservation trigger has determined the actual profile, but
// before opening approvals or holding any funds. Conditional writes preserve
// the original evidence on retries. Refusals free the volume reservation.
export async function screenBusinessWire(
  db: SupabaseClient, wireId: string, beneficiary: Record<string, unknown>, requestId: string,
): Promise<Response | null> {
  const { name, country, routing_number, account_number } = beneficiary;
  const valid = typeof name === "string" && name.trim() && name.length <= 256 &&
    country === "US" && typeof routing_number === "string" && /^\d{9}$/.test(routing_number) &&
    typeof account_number === "string" && /^\d{1,17}$/.test(account_number) &&
    Object.keys(beneficiary).every((key) => ["name", "country", "routing_number", "account_number"].includes(key));
  const result = valid ? await screenName(name).catch(() => null) : null;
  const matched = !!result?.matches.length;
  const decision = beneficiaryDecision({ profiled: true, releasing: false, matched, screened: !!result });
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
    type: "invalid_value", field: "beneficiary",
    message: "Supply only the payee name, US country, routing number and account number.",
  }]);
  if (!result) return serviceUnavailableResponse(requestId, "A current Treasury name and alias check is required.");
  if (decision.refused) return apiError(422, "beneficiary_review_required", requestId, { resourceId: wireId });
  return null;
}

export async function postWireCallback(
  req: Request, wireId: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!isUuid(wireId)) return notFoundResponse(requestId, "wire_transfer", wireId);
  const key = req.headers.get("Idempotency-Key")?.trim();
  if (!key || key.length > 200) return apiError(400, "idempotency_key_required", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (body?.outcome !== "not_attempted" || Object.keys(body).length !== 1) {
    return validationError(requestId, [{
      type: "invalid_value", field: "outcome",
      message: "Only a missing verified contact can be recorded. Supply only outcome not_attempted.",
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
