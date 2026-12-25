// Distinguish verified CDD roles from pending client nominations.
// Only the owning partner can record them. Only the bank's opening decision
// activates a nomination (business_opening_activate_roles).
import { clientProof } from "./client_sessions.ts";
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type PartnerContext } from "./auth.ts";
import { scopeToPartner } from "./ownership.ts";
import {
  apiError, internalErrorResponse, isNonEmptyString, jsonResponse, notFoundResponse,
  pageEnvelope, paginate, parseJsonBody, parsePageParams, sha256Hex, validationError,
} from "./lib.ts";

const COLUMNS = "id, entity_id, person_entity_id, role, title, status, granted_at";

function entity(db: SupabaseClient, ctx: PartnerContext, id: string) {
  return scopeToPartner(db.schema("core").from("entity").select("id,type,status").eq("id", id), ctx).maybeSingle();
}

export async function getEntityRoles(
  req: Request, entityId: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const { limit, after, errors } = parsePageParams(new URL(req.url).searchParams);
  if (errors.length) return validationError(requestId, errors);
  const target = await entity(db, ctx, entityId);
  if (target.error) return internalErrorResponse(requestId, target.error);
  if (!target.data) return notFoundResponse(requestId, "entity", entityId);
  let query = scopeToPartner(db.schema("core").from("entity_role").select(COLUMNS)
    .eq("entity_id", entityId), ctx).order("granted_at", { ascending: false }).limit(limit + 1);
  if (after) query = query.lt("granted_at", after);
  const { data, error } = await query;
  if (error) return internalErrorResponse(requestId, error);
  const { page, has_more, next_after } = paginate(data ?? [], limit, "granted_at");
  return jsonResponse(pageEnvelope(page, { limit, has_more, next_after }), 200, requestId);
}

export async function postEntityRole(
  req: Request, entityId: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const raw = await parseJsonBody(req).catch(() => null);
  const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const personId = body.person_entity_id;
  const role = body.role;
  const title = body.title ?? null;
  const invalid = (field: string, message: string) =>
    validationError(requestId, [{ type: "invalid_value", field, message }]);
  if (!isNonEmptyString(personId)) return invalid("person_entity_id", "A person is required.");
  const client = role === "administrator" || role === "approver" || role === "viewer";
  if (!client && role !== "trustee" && role !== "controlling_person") return invalid("role", "Unknown role.");
  let authUserId: string | null = null;
  if (client) {
    const proof = await clientProof(req, db, requestId);
    if (proof instanceof Response) return proof;
    if (proof.user !== body.auth_user_id) return apiError(403, "client_authentication_required", requestId);
    authUserId = proof.user;
  }
  if (title !== null && (!isNonEmptyString(title) || title.length > 200)) return invalid("title", "Expected a title up to 200 characters.");
  const allowed = ["role", "person_entity_id", "title"];
  if (client) allowed.push("auth_user_id");
  const extra = Object.keys(body).find((key) => !allowed.includes(key));
  if (extra) return invalid(extra, "This field is not supported on this role.");

  const [target, person] = await Promise.all([entity(db, ctx, entityId), entity(db, ctx, personId)]);
  if (target.error) return internalErrorResponse(requestId, target.error);
  if (!target.data) return notFoundResponse(requestId, "entity", entityId);
  if (person.error) return internalErrorResponse(requestId, person.error);
  if (!person.data) return notFoundResponse(requestId, "entity", personId);
  if (person.data.type !== "person") return invalid("person_entity_id", "A person must hold the role.");
  if (target.data.type !== (role === "trustee" ? "trust" : "business")) {
    return invalid("role", "Record a trustee on a trust or other roles on a business.");
  }

  // The key and assignment share one insert. A concurrent retry reads the
  // winning row and cannot emit another audit event.
  const key = req.headers.get("Idempotency-Key");
  const requestKey = key ? await sha256Hex(JSON.stringify([ctx.idempotencyScope, key])) : null;
  const replay = async () => {
    if (!requestKey) return null;
    const saved = await scopeToPartner(db.schema("core").from("entity_role")
      .select("id,entity_id,person_entity_id,role,title,status,granted_at,auth_user_id").eq("request_key", requestKey), ctx).maybeSingle();
    if (saved.error) return internalErrorResponse(requestId, saved.error);
    if (!saved.data) return null;
    const { auth_user_id, ...row } = saved.data;
    if (auth_user_id !== authUserId || row.entity_id !== entityId || row.person_entity_id !== personId || row.role !== role || row.title !== title) {
      return apiError(409, "idempotency_key_reused", requestId);
    }
    return jsonResponse(row, 201, requestId, { "Idempotent-Replayed": "true" });
  };
  const existing = await replay();
  if (existing) return existing;
  if ([person.data.status, target.data.status].some((s) => s === "disabled" || s === "archived")) {
    return apiError(409, "entity_inactive", requestId);
  }

  let verificationId: string | null = null;
  if (!client) {
    const check = await db.schema("core").from("verification").select("id,status,ofac_result")
      .eq("entity_id", personId).eq("type", "kyc").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (check.error) return internalErrorResponse(requestId, check.error);
    if (check.data?.status !== "approved" || check.data.ofac_result !== "clear") {
      return apiError(409, "verification_required", requestId, { detail: "Verify and screen the person first." });
    }
    verificationId = check.data.id;
  }
  const { data, error } = await db.schema("core").from("entity_role").insert({
    id: `erol_${crypto.randomUUID()}`, entity_id: entityId, person_entity_id: personId, role, title,
    partner_id: ctx.partnerId, verification_id: verificationId, recorded_by: ctx.tokenId,
    auth_user_id: authUserId, status: client ? "pending" : "active",
    request_key: requestKey, provenance: ctx.evidenceProvenance,
    // The trigger uses these for the same-transaction audit event.
    code: "entity.role.added", entity_hash: await sha256Hex(entityId),
  }).select(COLUMNS).single();
  if (error?.code === "P4009") return apiError(409, error.message, requestId);
  if (error?.code === "23505") return await replay() ?? apiError(409, "role_already_recorded", requestId);
  if (error) return internalErrorResponse(requestId, error);
  return jsonResponse(data, 201, requestId);
}
