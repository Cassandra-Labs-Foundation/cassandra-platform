// A partner can nominate a client for an application. Only that login,
// independently authenticated at aal2, may exchange its assignment. A pending
// session is no account, sharing or payment credential. It reads as active
// once the bank opens the account, and wires then check it again on each act.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { extractToken, type PartnerContext } from "./auth.ts";
import {
  apiError, internalErrorResponse, isNonEmptyString, jsonResponse,
  parseJsonBody, serviceUnavailableResponse, sha256Hex, validationError,
} from "./lib.ts";

const privateHeaders = { "Cache-Control": "no-store" };

function demoProject(ctx: PartnerContext) {
  return Deno.env.get("SUPABASE_URL") === "https://jynsipdvrgqdkeqrlzcv.supabase.co" && ctx.evidenceProvenance === "demo";
}

export function sweepDemo(ctx: PartnerContext) {
  return demoProject(ctx) && ctx.tokenPrefix === "cass_test" && !ctx.client;
}

// A sweep session is only ever issued through sweepDemo. Recheck the project here.
export function sweepSession(ctx: PartnerContext) {
  return demoProject(ctx) && ctx.client?.scope === "sweep" ? ctx.client : null;
}

export async function clientProof(req: Request, db: SupabaseClient, requestId: string) {
  const denied = () => apiError(403, "client_authentication_required", requestId);
  const jwt = req.headers.get("X-Client-Authorization")?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i)?.[1];
  if (!jwt) return denied();
  // Verify with this project's Auth server BEFORE reading any signed claims.
  const verified = await db.auth.getUser(jwt);
  if (verified.error || !verified.data.user) return denied();
  const user = verified.data.user.id;
  let claims: Record<string, unknown>;
  try {
    claims = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return denied();
  }
  const sessionId = claims.session_id;
  if (claims.sub !== user || claims.aal !== "aal2" || claims.role !== "authenticated" ||
    typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now() ||
    !isNonEmptyString(sessionId)) return denied();
  const live = await db.schema("core").rpc("client_mfa_live", { p_user: user, p_session: sessionId });
  if (live.error) return serviceUnavailableResponse(requestId);
  if (live.data !== true) return denied();
  return { user, sessionId, expires: claims.exp * 1000 };
}

/** A session for one bank-approved grant. A refusal leaves the sign-in unused. */
async function grantSession(
  db: SupabaseClient, requestId: string, ctx: PartnerContext, entity: string,
  proof: { user: string; sessionId: string; expires: number }, scope: "sweep" | "wire_prepare" | "wire_approve",
): Promise<Response> {
  if (!sweepDemo(ctx)) return apiError(403, "client_role_required", requestId);
  const sweep = scope === "sweep";
  const token = `${sweep ? "cass_cs_sw_" : "cass_cs_pay_"}${crypto.randomUUID()}${crypto.randomUUID()}`;
  // The database caps these sessions at 15 minutes on its own clock. Stay a
  // minute inside it so ordinary clock drift cannot reject the sign-in.
  const expires = new Date(Math.min(proof.expires, Date.now() + 14 * 60_000)).toISOString();
  const id = `cs_${crypto.randomUUID()}`;
  const request = {
    p_actor: ctx.tokenId, p_instance: ctx.instanceId, p_business: entity, p_user: proof.user,
    p_session: proof.sessionId, p_id: id, p_hash: await sha256Hex(token), p_expires: expires,
  };
  const { data, error } = sweep
    ? await db.schema("core").rpc("issue_sweep_session", request)
    : await db.schema("core").rpc("issue_payment_session", { ...request, p_scope: scope });
  if (error?.code === "23505") return apiError(409, "fresh_sign_in_required", requestId);
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return apiError(403, "client_role_required", requestId);
  return jsonResponse({
    token, session_id: id, entity_id: entity, person_entity_id: data.person_entity_id,
    role: data.role, status: "active", account_id: data.account_id, scope, expires_at: expires,
  }, 201, requestId, privateHeaders);
}

export async function postClientSession(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const raw = await parseJsonBody(req);
  const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const { entity_id, scope } = body;
  if (!isNonEmptyString(entity_id) || Object.keys(body).some((k) => k !== "entity_id" && k !== "scope")) {
    return validationError(requestId, [{ type: "invalid_value", field: "entity_id", message: "Supply only the business ID and, for payments, the scope." }]);
  }
  if (scope !== undefined && scope !== "wire_prepare" && scope !== "wire_approve") {
    return validationError(requestId, [{ type: "invalid_value", field: "scope", message: "Use wire_prepare or wire_approve, or leave it out." }]);
  }
  const proof = await clientProof(req, db, requestId);
  if (proof instanceof Response) return proof;
  // Payment access is asked for by name. It never falls back to another grant.
  if (scope) return await grantSession(db, requestId, ctx, entity_id, proof, scope);
  const { data: role, error } = await db.schema("core").from("entity_role")
    .select("id,entity_id,person_entity_id,role,status,business:entity!entity_id!inner(id),person:entity!person_entity_id!inner(id)")
    .eq("partner_id", ctx.partnerId).eq("entity_id", entity_id)
    .eq("business.partner_id", ctx.partnerId).eq("person.partner_id", ctx.partnerId)
    .in("business.status", ["pending", "active"]).in("person.status", ["pending", "active"])
    .eq("auth_user_id", proof.user).in("status", ["pending", "active"]).maybeSingle();
  if (error) return internalErrorResponse(requestId, error);
  // The bank-approved sweep scope is independent of every pending role. Do not
  // exchange a production credential or synthesize an application role.
  if (!role) return await grantSession(db, requestId, ctx, entity_id, proof, "sweep");
  const token = `cass_cs_${crypto.randomUUID()}${crypto.randomUUID()}`;
  const expires = new Date(Math.min(proof.expires, Date.now() + 15 * 60_000)).toISOString();
  const id = `cs_${crypto.randomUUID()}`;
  const saved = await db.schema("core").from("client_session").insert({
    id, token_hash: await sha256Hex(token), role_id: role.id, issuer_token_id: ctx.tokenId,
    auth_session_id: proof.sessionId, expires_at: expires,
  });
  if (saved.error?.code === "23505") return apiError(409, "fresh_sign_in_required", requestId);
  if (saved.error) return internalErrorResponse(requestId, saved.error);
  return jsonResponse({
    token, session_id: id, entity_id: role.entity_id, person_entity_id: role.person_entity_id,
    role: role.role, status: role.status, expires_at: expires,
  }, 201, requestId, privateHeaders);
}

export function getClientSession(
  _req: Request, _db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Response {
  if (!ctx.client) return apiError(403, "personal_session_required", requestId);
  const client = ctx.client;
  return jsonResponse({
    session_id: client.session_id, entity_id: client.entity_id, person_entity_id: client.person_entity_id,
    role: client.role, status: client.status, expires_at: client.expires_at,
    account_id: client.account_id, scope: client.scope,
  }, 200, requestId, privateHeaders);
}

export async function revokeClientSession(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!ctx.client) return apiError(403, "personal_session_required", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
    Object.keys(body).some((k) => k !== "session_id") ||
    (body.session_id !== undefined && body.session_id !== ctx.client.session_id)) {
    return validationError(requestId, [{ type: "invalid_value", field: "session_id", message: "Only the current session can be ended." }]);
  }
  if (ctx.client.scope) {
    const { data, error } = await db.schema("core").rpc(ctx.client.scope === "sweep" ? "revoke_sweep_session" : "revoke_payment_session", {
      p_id: ctx.client.session_id, p_hash: await sha256Hex(extractToken(req)!),
    });
    if (error) return internalErrorResponse(requestId, error);
    if (!data) return apiError(401, "unauthorized", requestId);
    return jsonResponse({ session_id: ctx.client.session_id, revoked_at: data }, 200, requestId, privateHeaders);
  }
  const saved = await db.schema("core").from("client_session").update({ revoked_at: new Date().toISOString() })
    .eq("id", ctx.client.session_id).is("revoked_at", null).select("id,revoked_at").maybeSingle();
  if (saved.error) return internalErrorResponse(requestId, saved.error);
  if (!saved.data) return apiError(401, "unauthorized", requestId);
  return jsonResponse({ session_id: saved.data.id, revoked_at: saved.data.revoked_at }, 200, requestId, privateHeaders);
}
