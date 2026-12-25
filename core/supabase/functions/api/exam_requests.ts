import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type PartnerContext } from "./auth.ts";
import {
  apiError, internalErrorResponse, jsonResponse, notFoundResponse, pageEnvelope,
  paginate, parseJsonBody, parsePageParams, sha256Hex, validationError,
} from "./lib.ts";

const privateHeaders = { "Cache-Control": "private, no-store" };
const receipt = "id,subject_ref,requested_for,requested_by,requested_at,window_days,window_start,window_end,status,fulfilled_at";

function officer(ctx: PartnerContext) {
  return ctx.actorType === "cu_admin" && ctx.roles.includes("bsa_officer");
}

export function examReader(ctx: PartnerContext) {
  return officer(ctx) || (ctx.actorType === "pynthia_ops" && ctx.roles.includes("bsa_investigator"));
}

export function validId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_:-]{1,200}$/.test(value);
}

function subjectOf(req: Request) {
  const values = new URL(req.url).searchParams.getAll("subject_ref");
  return values.length === 1 && validId(values[0]) ? values[0] : null;
}

// Scope both the original filing and the current owner. Empty embeds filter
// the parent receipt without returning any related entity or partner fields.
function filings(db: SupabaseClient, ctx: PartnerContext, subject: string) {
  return db.schema("core").from("exam_request")
    .select(receipt + ",entity!inner(),partner!inner()")
    .eq("subject_ref", subject).eq("partner_id", ctx.ownerPartnerId).eq("instance_id", ctx.instanceId)
    .eq("entity.partner_id", ctx.ownerPartnerId).eq("entity.type", "business")
    .eq("partner.instance_id", ctx.instanceId).eq("partner.status", "active");
}

export async function postExamRequest(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!officer(ctx)) return apiError(403, "insufficient_role", requestId);
  const key = req.headers.get("Idempotency-Key")?.trim();
  if (!key || key.length > 200) return apiError(400, "idempotency_key_required", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  const purpose = typeof body?.requested_for === "string" ? body.requested_for.trim() : "";
  if (!body || !validId(body.subject_ref) || body.window_days !== 90 ||
    !/\p{L}/u.test(purpose) || purpose.includes("\0") || purpose.length > 2000 ||
    Object.keys(body).some(k => !["subject_ref", "window_days", "requested_for"].includes(k))) {
    return apiError(400, "invalid_exam_request", requestId, {
      detail: "Supply a business, a written purpose up to 2000 characters and a 90-day window.",
    });
  }

  const requestKey = await sha256Hex(key);
  const { data, error } = await db.schema("core").from("exam_request").insert({
    subject_ref: body.subject_ref, requested_for: purpose, window_days: body.window_days,
    partner_id: ctx.ownerPartnerId, instance_id: ctx.instanceId, requested_by: ctx.tokenId,
    provenance: ctx.evidenceProvenance, code: "exam_request.requested", request_key: requestKey,
  }).select(receipt).single();
  if (error?.code === "P4004") return notFoundResponse(requestId, "entity", body.subject_ref);
  if (error?.code === "23505") {
    const saved = await filings(db, ctx, body.subject_ref)
      .eq("requested_by", ctx.tokenId).eq("request_key", requestKey).maybeSingle();
    if (saved.error) return internalErrorResponse(requestId, saved.error);
    const original = saved.data as unknown as Record<string, unknown> | null;
    if (original?.requested_for !== purpose || original.window_days !== body.window_days) {
      return apiError(409, "idempotency_key_reused", requestId);
    }
    return jsonResponse(original, 201, requestId, { ...privateHeaders, "Idempotent-Replayed": "true" });
  }
  if (error) return internalErrorResponse(requestId, error);
  return jsonResponse(data, 201, requestId, privateHeaders);
}

export async function getExamRequests(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!examReader(ctx)) return apiError(403, "insufficient_role", requestId);
  const subject = subjectOf(req);
  if (!subject) return apiError(400, "business_required", requestId);
  const { limit, after, errors } = parsePageParams(new URL(req.url).searchParams);
  if (errors.length) return validationError(requestId, errors);
  let query = filings(db, ctx, subject).order("requested_at", { ascending: false }).limit(limit + 1);
  if (after) query = query.lt("requested_at", after);
  const { data, error } = await query;
  if (error) return internalErrorResponse(requestId, error);
  const { page, has_more, next_after } = paginate(data as unknown as Record<string, unknown>[], limit, "requested_at");
  return jsonResponse(pageEnvelope(page, { limit, has_more, next_after }), 200, requestId, privateHeaders);
}

export async function getExamRequest(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!examReader(ctx)) return apiError(403, "insufficient_role", requestId);
  const subject = subjectOf(req);
  if (!subject) return apiError(400, "business_required", requestId);
  const { data, error } = await filings(db, ctx, subject).eq("id", id).maybeSingle();
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return notFoundResponse(requestId, "exam_request", id);
  return jsonResponse(data, 200, requestId, privateHeaders);
}

export function getExamWireAlerts(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  return examWirePage("alert", new URL(req.url).searchParams, db, requestId, ctx);
}

export async function examWirePage(
  section: "wire" | "alert", q: URLSearchParams, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!examReader(ctx)) return apiError(403, "insufficient_role", requestId);
  const subject = section === "wire" ? "account_id" : "subject_ref";
  const request = q.get("request_ref");
  const account = q.get(subject);
  const after = q.get("after");
  for (const key of q.keys()) {
    if (!["request_ref", subject, "limit", "after"].includes(key) || q.getAll(key).length !== 1) {
      return apiError(400, "invalid_exam_filter", requestId);
    }
  }
  if (!validId(request) || !validId(account) || (after !== null && !validId(after))) {
    return apiError(400, "invalid_exam_filter", requestId);
  }
  // These sections page by unique ID, not the timestamp used on ordinary wire lists.
  const pageParams = new URLSearchParams(q);
  pageParams.delete("after");
  const { limit, errors } = parsePageParams(pageParams);
  if (errors.length) return validationError(requestId, errors);
  const { data, error } = await db.schema("core").rpc("exam_wire_records", {
    p_reader: ctx.tokenId, p_instance: ctx.instanceId, p_partner: ctx.ownerPartnerId,
    p_request: request, p_account: account, p_section: section, p_after: after, p_limit: limit,
  });
  if (error) return internalErrorResponse(requestId, error);
  if (data === null) return notFoundResponse(requestId, "exam_request", request);
  const { page, has_more, next_after } = paginate(data as Record<string, unknown>[], limit, "id");
  return jsonResponse(pageEnvelope(page, { limit, has_more, next_after }), 200, requestId, privateHeaders);
}
