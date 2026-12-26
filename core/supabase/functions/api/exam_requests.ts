import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type PartnerContext } from "./auth.ts";
import {
  API_VERSION, apiError, internalErrorResponse, jsonResponse, notFoundResponse, pageEnvelope,
  paginate, parseJsonBody, parsePageParams, sha256Hex, validationError,
} from "./lib.ts";

const privateHeaders = { "Cache-Control": "private, no-store" };
const receipt = "id,subject_ref,requested_for,requested_by,requested_at,window_days,window_start,window_end,scope,status,fulfilled_at";
const metadata = receipt + ",manifest_id,sha256,reviewed_by,reviewed_at,released_by,released_at,elapsed_ms";

function officer(ctx: PartnerContext) {
  return ctx.actorType === "cu_admin" && ctx.roles.includes("bsa_officer");
}

export function examReader(ctx: PartnerContext) {
  return officer(ctx) || investigator(ctx);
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
    .select(metadata + ",entity!inner(),partner!inner()")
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
  const scope = body?.scope === undefined ? "full" : body.scope;
  const purpose = typeof body?.requested_for === "string" ? body.requested_for.trim() : "";
  if (!body || !validId(body.subject_ref) || body.window_days !== 90 ||
    !/\p{L}/u.test(purpose) || purpose.includes("\0") || purpose.length > 2000 ||
    (scope !== "full" && !(scope === "written_support" && ctx.evidenceProvenance === "demo")) ||
    Object.keys(body).some(k => !["scope", "subject_ref", "window_days", "requested_for"].includes(k))) {
    return apiError(400, "invalid_exam_request", requestId, {
      detail: "Supply a business, a written purpose up to 2000 characters and a 90-day window.",
    });
  }

  const requestKey = await sha256Hex(key);
  const { data, error } = await db.schema("core").from("exam_request").insert({
    scope, subject_ref: body.subject_ref, requested_for: purpose, window_days: body.window_days,
    partner_id: ctx.ownerPartnerId, instance_id: ctx.instanceId, requested_by: ctx.tokenId,
    provenance: ctx.evidenceProvenance, code: "exam_request.requested", request_key: requestKey,
  }).select(receipt).single();
  if (error?.code === "P4004") return notFoundResponse(requestId, "entity", body.subject_ref);
  if (error?.code === "23505") {
    const saved = await filings(db, ctx, body.subject_ref)
      .eq("requested_by", ctx.tokenId).eq("request_key", requestKey).maybeSingle();
    if (saved.error) return internalErrorResponse(requestId, saved.error);
    const original = saved.data as unknown as Record<string, unknown> | null;
    if (original?.requested_for !== purpose || original.window_days !== body.window_days || original.scope !== scope) {
      return apiError(409, "idempotency_key_reused", requestId);
    }
    // Replay the intake receipt. Current progress belongs to list/detail.
    const intake = Object.fromEntries(receipt.split(",").map(field => [field, original[field]]));
    return jsonResponse({ ...intake, status: "pending", fulfilled_at: null }, 201, requestId, { ...privateHeaders, "Idempotent-Replayed": "true" });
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
  return jsonResponse(pageEnvelope(page.map(row => describe(row, ctx)), { limit, has_more, next_after }), 200, requestId, privateHeaders);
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
  return jsonResponse(describe(data as unknown as Filing, ctx), 200, requestId, privateHeaders);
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

type Filing = Record<string, unknown>;

// The queue contains metadata, never file contents. The officer receives
// the identifier only at release. The reviewer can reopen the exact proof.
function describe(row: Filing, ctx: PartnerContext) {
  const { manifest_id, sha256, ...fields } = row;
  const reviewer = row.reviewed_by === ctx.tokenId && investigator(ctx);
  const can_download = row.status === "released" && officer(ctx) && row.requested_by === ctx.tokenId;
  return {
    ...fields,
    ...(reviewer || can_download ? { manifest_id, sha256 } : {}),
    can_release: reviewer && row.status === "reviewed",
    can_download,
  };
}

function investigator(ctx: PartnerContext) {
  return ctx.actorType === "pynthia_ops" && ctx.roles.includes("bsa_investigator");
}

type Action = "inspect" | "working_copy" | "review" | "release" | "download";
type FileProof = { manifest_id?: string; sha256?: string };

async function fileAction(
  action: Action, req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext, proof: FileProof,
): Promise<Response> {
  const download = action === "download";
  if (ctx.evidenceProvenance !== "demo" || !(download ? officer(ctx) : investigator(ctx))) {
    return apiError(403, "insufficient_role", requestId);
  }
  const subject = subjectOf(req);
  if (!subject || !validId(id) || [...new URL(req.url).searchParams.keys()].some(k => k !== "subject_ref")) {
    return apiError(400, "invalid_exam_filter", requestId);
  }
  const key = download ? null : req.headers.get("Idempotency-Key")?.trim();
  if (!download && (!key || key.length > 200)) return apiError(400, "idempotency_key_required", requestId);
  const { data, error } = await db.schema("core").rpc("access_exam_file", {
    p_actor: ctx.tokenId, p_instance: ctx.instanceId, p_partner: ctx.ownerPartnerId,
    p_subject: subject, p_request: id, p_action: action, p_key: key ? await sha256Hex(key) : null,
    p_manifest: proof.manifest_id ?? null, p_sha256: proof.sha256 ?? null,
  });
  if (error?.code === "P4004") return notFoundResponse(requestId, "exam_request", id);
  if (error?.code === "P4009" || error?.code === "23505") return apiError(409, "exam_conflict", requestId);
  // Do not write document text or failed row values to the function log.
  if (error || !data?.body) return internalErrorResponse(requestId, error?.code);
  if (download) {
    if (typeof data.body.document !== "string") return internalErrorResponse(requestId);
    return new Response(data.body.document, {
      headers: {
        ...privateHeaders,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="' + id + '.json"',
        "X-Content-Type-Options": "nosniff",
        "X-Request-Id": requestId,
        "X-API-Version": API_VERSION,
      },
    });
  }
  return jsonResponse(data.body, 200, requestId, {
    ...privateHeaders, ...(data.replay ? { "Idempotent-Replayed": "true" } : {}),
  });
}

export async function inspectExamFile(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
    Object.keys(body).some(k => k !== "manifest_id") ||
    (body.manifest_id !== undefined && !validId(body.manifest_id))) {
    return apiError(400, "invalid_inspection", requestId);
  }
  return fileAction("inspect", req, id, db, requestId, ctx, { manifest_id: body.manifest_id });
}

export async function getExamWorkingCopy(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (!body || !validId(body.manifest_id) || Object.keys(body).length !== 1) {
    return apiError(400, "invalid_file_reference", requestId);
  }
  return fileAction("working_copy", req, id, db, requestId, ctx, { manifest_id: body.manifest_id });
}

async function decision(
  action: "review" | "release", req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (!body || !validId(body.manifest_id) || typeof body.sha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(body.sha256) || Object.keys(body).length !== 2) {
    return apiError(400, "invalid_file_reference", requestId);
  }
  return fileAction(action, req, id, db, requestId, ctx, { manifest_id: body.manifest_id, sha256: body.sha256 });
}

export function reviewExamFile(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  return decision("review", req, id, db, requestId, ctx);
}

export function releaseExamFile(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  return decision("release", req, id, db, requestId, ctx);
}

export function downloadExamFile(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  return fileAction("download", req, id, db, requestId, ctx, {});
}
