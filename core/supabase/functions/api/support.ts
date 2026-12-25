// Partner support intake and internal referrals. A receipt records what
// happened in the app. It does not assert a response or resolution.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type PartnerContext } from "./auth.ts";
import { examReader, validId } from "./exam_requests.ts";
import {
  apiError, internalErrorResponse, jsonResponse, pageEnvelope, paginate,
  parseJsonBody, parsePageParams, sha256Hex, validationError,
} from "./lib.ts";

const privateHeaders = { "Cache-Control": "private, no-store" };

function analyst(ctx: PartnerContext) {
  return ctx.actorType === "pynthia_ops" && ctx.roles.length === 0 &&
    ctx.partnerId === null && ctx.tokenPrefix !== "cass_demo";
}

function written(value: unknown): value is string {
  return typeof value === "string" && value.length <= 4000 && !value.includes("\0") && /[\p{L}\p{N}]/u.test(value);
}

export async function postSupportContact(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (ctx.actorType !== "partner" || !ctx.partnerId || ctx.client) return apiError(403, "insufficient_role", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (!body || !validId(body.subject_ref) || !written(body.message) ||
    Object.keys(body).some(k => !["subject_ref", "message"].includes(k))) {
    return apiError(400, "invalid_support_contact", requestId);
  }
  return save(req, db, requestId, ctx, "support_contact", {
    subject_ref: body.subject_ref, message: body.message, code: "support_contact.received",
  });
}

export async function postReferral(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!analyst(ctx)) return apiError(403, "insufficient_role", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (!body || !validId(body.subject_ref) || !validId(body.contact_id) || !written(body.reason) ||
    Object.keys(body).some(k => !["subject_ref", "contact_id", "reason"].includes(k))) {
    return apiError(400, "invalid_referral", requestId);
  }
  return save(req, db, requestId, ctx, "referral", {
    subject_ref: body.subject_ref, contact_id: body.contact_id, reason: body.reason, code: "referral.created",
  });
}

async function save(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
  table: "support_contact" | "referral", fields: Record<string, string>,
) {
  const key = req.headers.get("Idempotency-Key")?.trim();
  if (!key || key.length > 200) return apiError(400, "idempotency_key_required", requestId);
  const scope = {
    created_by: ctx.tokenId, instance_id: ctx.instanceId, partner_id: ctx.ownerPartnerId,
    provenance: ctx.evidenceProvenance, request_key: await sha256Hex(key),
  };
  const { data, error } = await db.schema("core").from(table).insert({ ...scope, ...fields })
    .select("id,created_at").single();
  if (!error) return jsonResponse(data, 201, requestId, privateHeaders);
  if (error.code === "P4004") return apiError(404, "support_record_unavailable", requestId);
  // A replay must match every field under the original credential. The
  // separate contact_id constraint prevents competing handoffs with new keys.
  if (error.code === "23505") {
    const saved = await db.schema("core").from(table).select("*").match(scope).maybeSingle();
    if (saved.error) return internalErrorResponse(requestId, saved.error.code);
    const original = saved.data;
    if (!original || Object.entries(fields).some(([k, v]) => original[k] !== v)) {
      return apiError(409, "support_record_conflict", requestId);
    }
    return jsonResponse({ id: original.id, created_at: original.created_at }, 201, requestId,
      { ...privateHeaders, "Idempotent-Replayed": "true" });
  }
  // Database error details can contain private text.
  return internalErrorResponse(requestId, error.code);
}

export function getSupportInbox(req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext) {
  return history("inbox", req, db, requestId, ctx);
}

export function getExamContacts(req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext) {
  return history("contacts", req, db, requestId, ctx);
}

export function getExamReferrals(req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext) {
  return history("referrals", req, db, requestId, ctx);
}

async function history(
  section: "inbox" | "contacts" | "referrals", req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
) {
  if (section === "inbox" ? !analyst(ctx) : !examReader(ctx)) return apiError(403, "insufficient_role", requestId);
  const q = new URL(req.url).searchParams;
  const subject = q.get("subject_ref");
  const request = q.get("request_ref");
  const after = q.get("after");
  for (const k of q.keys()) {
    if (!["subject_ref", "request_ref", "limit", "after"].includes(k) || q.getAll(k).length !== 1) {
      return apiError(400, "invalid_support_filter", requestId);
    }
  }
  if (!validId(subject) || (section === "inbox" ? request !== null : !validId(request)) ||
    (after !== null && !validId(after))) return apiError(400, "invalid_support_filter", requestId);
  q.delete("after"); // These pages use unique record IDs instead of the default timestamp cursor.
  const { limit, errors } = parsePageParams(q);
  if (errors.length) return validationError(requestId, errors);
  const { data, error } = await db.schema("core").rpc("support_history", {
    p_reader: ctx.tokenId, p_instance: ctx.instanceId, p_partner: ctx.ownerPartnerId,
    p_subject: subject, p_request: request, p_section: section, p_after: after, p_limit: limit,
  });
  if (error) return internalErrorResponse(requestId, error.code);
  if (data === null) return apiError(404, "support_record_unavailable", requestId);
  const { page, has_more, next_after } = paginate(data as Record<string, unknown>[], limit, "id");
  return jsonResponse(pageEnvelope(page, { limit, has_more, next_after }), 200, requestId, privateHeaders);
}
