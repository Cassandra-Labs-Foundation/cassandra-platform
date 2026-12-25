// The bank's separate decision that an existing customer's own people may pay
// from one account. It follows sweep access step by step, but the mandate,
// claims, decisions and sessions are its own: neither grant implies the other.
// The administrator's scope is wire_prepare, the approver's is wire_approve.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { PartnerContext } from "./auth.ts";
import { clientProof, sweepDemo } from "./client_sessions.ts";
import { apiError, internalErrorResponse, isNonEmptyString, jsonResponse, parseJsonBody, validationError } from "./lib.ts";
import { exact, mandateProblem, safeText } from "./sweep_access.ts";

const privateHeaders = { "Cache-Control": "no-store" };
const actor = (ctx: PartnerContext) => ({ p_actor: ctx.tokenId, p_instance: ctx.instanceId });
const unavailable = (rid: string) => apiError(404, "payment_access_unavailable", rid);
const invalid = (rid: string, field: string) =>
  validationError(rid, [{ type: "invalid_value", field, message: "Invalid payment access request." }]);

export async function recordPaymentMandate(
  req: Request, account: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!sweepDemo(ctx)) return unavailable(requestId);
  const body = await parseJsonBody(req);
  const problem = mandateProblem(body);
  if (problem) return invalid(requestId, problem);
  const { signers, signed_at, content_text } = body as Record<string, unknown>;
  const { data, error } = await db.schema("core").rpc("record_payment_mandate", {
    ...actor(ctx), p_account: account, p_signers: signers,
    p_signed: signed_at, p_copy: content_text,
  });
  if (error?.code === "23505") return apiError(409, "payment_mandate_exists", requestId);
  if (error?.code === "P4003" || error?.code === "22008") return invalid(requestId, "mandate");
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({ id: data }, 201, requestId, privateHeaders);
}

export async function claimPaymentAccess(
  req: Request, mandate: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!sweepDemo(ctx)) return unavailable(requestId);
  const body = await parseJsonBody(req);
  if (!exact(body, ["person_entity_id", "role"]) || !isNonEmptyString(body.person_entity_id) ||
    (body.role !== "administrator" && body.role !== "approver")) return invalid(requestId, "claim");
  const proof = await clientProof(req, db, requestId);
  if (proof instanceof Response) return proof;
  const { data, error } = await db.schema("core").rpc("claim_payment_access", {
    ...actor(ctx), p_mandate: mandate, p_person: body.person_entity_id, p_role: body.role,
    p_user: proof.user, p_session: proof.sessionId,
  });
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({ id: data, status: "pending" }, 201, requestId, privateHeaders);
}

export async function approvePaymentAccess(
  req: Request, claim: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!sweepDemo(ctx)) return unavailable(requestId);
  const body = await parseJsonBody(req);
  if (!exact(body, ["reason"]) || !safeText(body.reason, 1024)) return invalid(requestId, "reason");
  const { data, error } = await db.schema("core").rpc("approve_payment_access", {
    ...actor(ctx), p_claim: claim, p_reason: body.reason,
  });
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({ id: data, status: "active" }, 200, requestId, privateHeaders);
}

export async function getPaymentAccess(
  _req: Request, account: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!sweepDemo(ctx)) return unavailable(requestId);
  const { data, error } = await db.schema("core").rpc("read_payment_access", {
    ...actor(ctx), p_account: account,
  });
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({
    account_id: data.account_id, entity_id: data.entity_id, mandate: data.mandate, claims: data.claims,
  }, 200, requestId, privateHeaders);
}
