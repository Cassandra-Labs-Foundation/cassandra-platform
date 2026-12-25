// Existing-customer sweep mandates. Staff may record and approve but may
// never claim a role. A client's proof is always verified independently.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { PartnerContext } from "./auth.ts";
import { clientProof, sweepDemo } from "./client_sessions.ts";
import {
  apiError, internalErrorResponse, isNonEmptyString, isUuid, jsonResponse,
  parseJsonBody, validationError,
} from "./lib.ts";

const privateHeaders = { "Cache-Control": "no-store" };
const actor = (ctx: PartnerContext) => ({ p_actor: ctx.tokenId, p_instance: ctx.instanceId });
export const unavailable = (rid: string) => apiError(404, "sweep_access_unavailable", rid);
const invalid = (rid: string, field: string) =>
  validationError(rid, [{ type: "invalid_value", field, message: "Invalid sweep access request." }]);

export function exact(value: unknown, fields: string[]): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === fields.length && fields.every((k) => Object.hasOwn(value, k));
}

function signer(value: unknown): value is { person_entity_id: string; auth_user_id: string; role: string } {
  return exact(value, ["person_entity_id", "role", "auth_user_id"]) &&
    isNonEmptyString(value.person_entity_id) && isNonEmptyString(value.auth_user_id) &&
    isUuid(value.auth_user_id) && (value.role === "administrator" || value.role === "approver");
}

export function safeText(value: unknown, limit: number): value is string {
  return isNonEmptyString(value) && value.length <= limit && !!value.trim() &&
    !value.includes("\0") && !/bearer\s+|cass_(?:cs|pt|test)_|access_token|auth_user_id|password/i.test(value);
}

/** Shared with payment mandates: two different people, one per role, and no credential in the signed text. */
export function mandateProblem(body: unknown): "mandate" | "signers" | null {
  if (!exact(body, ["signers", "content_text", "signed_at"]) ||
    !Array.isArray(body.signers) || body.signers.length !== 2 || !body.signers.every(signer) ||
    !safeText(body.content_text, 20000) || !isNonEmptyString(body.signed_at) ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(body.signed_at) ||
    !Number.isFinite(Date.parse(body.signed_at)) || Date.parse(body.signed_at) > Date.now()) return "mandate";
  const [a, b] = body.signers;
  const copy = body.content_text.toLowerCase();
  return a.role === b.role || a.person_entity_id === b.person_entity_id ||
      a.auth_user_id.toLowerCase() === b.auth_user_id.toLowerCase() ||
      copy.includes(a.auth_user_id.toLowerCase()) || copy.includes(b.auth_user_id.toLowerCase())
    ? "signers" : null;
}

export async function recordSweepMandate(
  req: Request, account: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!sweepDemo(ctx)) return unavailable(requestId);
  const body = await parseJsonBody(req);
  const problem = mandateProblem(body);
  if (problem) return invalid(requestId, problem);
  const { signers, signed_at, content_text } = body as Record<string, unknown>;
  const { data, error } = await db.schema("core").rpc("record_sweep_mandate", {
    ...actor(ctx), p_account: account, p_signers: signers,
    p_signed: signed_at, p_copy: content_text,
  });
  if (error?.code === "23505") return apiError(409, "sweep_mandate_exists", requestId);
  if (error?.code === "P4003" || error?.code === "22008") return invalid(requestId, "mandate");
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({ id: data }, 201, requestId, privateHeaders);
}

export async function claimSweepAccess(
  req: Request, mandate: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!sweepDemo(ctx)) return unavailable(requestId);
  const body = await parseJsonBody(req);
  if (!exact(body, ["person_entity_id", "role"]) || !isNonEmptyString(body.person_entity_id) ||
    (body.role !== "administrator" && body.role !== "approver")) return invalid(requestId, "claim");
  const proof = await clientProof(req, db, requestId);
  if (proof instanceof Response) return proof;
  const { data, error } = await db.schema("core").rpc("claim_sweep_access", {
    ...actor(ctx), p_mandate: mandate, p_person: body.person_entity_id, p_role: body.role,
    p_user: proof.user, p_session: proof.sessionId,
  });
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({ id: data, status: "pending" }, 201, requestId, privateHeaders);
}

export async function approveSweepAccess(
  req: Request, claim: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!sweepDemo(ctx)) return unavailable(requestId);
  const body = await parseJsonBody(req);
  if (!exact(body, ["reason"]) || !safeText(body.reason, 1024)) return invalid(requestId, "reason");
  const { data, error } = await db.schema("core").rpc("approve_sweep_access", {
    ...actor(ctx), p_claim: claim, p_reason: body.reason,
  });
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({ id: data, status: "active" }, 200, requestId, privateHeaders);
}

export async function getSweepAccess(
  _req: Request, account: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!sweepDemo(ctx)) return unavailable(requestId);
  const { data, error } = await db.schema("core").rpc("read_sweep_access", {
    ...actor(ctx), p_account: account,
  });
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({
    account_id: data.account_id, entity_id: data.entity_id, mandate: data.mandate, claims: data.claims,
  }, 200, requestId, privateHeaders);
}
