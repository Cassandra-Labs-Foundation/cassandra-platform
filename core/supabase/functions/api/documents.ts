// The partner submits a plain-text exhibit, including the original content.
// Staff inspect the submission without writing on the partner's behalf.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type PartnerContext } from "./auth.ts";
import { traceOwnership } from "./beneficial_owners.ts";
import {
  apiError, internalErrorResponse, isNonEmptyString, isUuid, jsonResponse, notFoundResponse,
  pageEnvelope, paginate, parseJsonBody, parsePageParams, sha256Hex, validationError,
} from "./lib.ts";

const privateHeaders = { "Cache-Control": "private, no-store" };
const COLUMNS = "id, subject_ref, type, wire_id, attached, content_text, content_sha256, parent_entity_id, owner_entity_id, percent, certified_by, certified_at, signed_by, signed_at, agreement_version, signer_ids, evidence_ids, created_at";

function business(db: SupabaseClient, ctx: PartnerContext, id: string) {
  return db.schema("core").from("entity").select("id,status").eq("partner_id", ctx.ownerPartnerId)
    .eq("id", id).eq("type", "business").maybeSingle();
}

function documents(db: SupabaseClient, ctx: PartnerContext) {
  const query = db.schema("core").from("onboarding_document").select(COLUMNS).eq("partner_id", ctx.ownerPartnerId);
  return ctx.tokenId === "tok_demo_bootstrap" ? query.neq("type", "invoice") : query;
}

export async function getDocuments(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const { limit, after, errors } = parsePageParams(params);
  const subject = params.get("subject_ref");
  const wireId = params.get("wire_id");
  if (wireId !== null && (!isUuid(wireId) || params.getAll("wire_id").length !== 1)) {
    errors.push({ type: "invalid_value", field: "wire_id", message: "Supply one wire identifier." });
  }
  if (!subject) errors.push({ type: "missing_field", field: "subject_ref", message: "A business is required." });
  if (!subject || errors.length) return validationError(requestId, errors);
  const target = await business(db, ctx, subject);
  if (target.error) return internalErrorResponse(requestId, target.error);
  if (!target.data) return notFoundResponse(requestId, "entity", subject);
  let query = documents(db, ctx).eq("subject_ref", subject)
    .order("created_at", { ascending: false }).limit(limit + 1);
  if (wireId) query = query.eq("wire_id", wireId);
  if (after) query = query.lt("created_at", after);
  const { data, error } = await query;
  if (error) return internalErrorResponse(requestId, error);
  const { page, has_more, next_after } = paginate(data ?? [], limit);
  return jsonResponse(pageEnvelope(page, { limit, has_more, next_after }), 200, requestId, privateHeaders);
}

export async function getDocument(
  _req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const { data, error } = await documents(db, ctx).eq("id", id).maybeSingle();
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return notFoundResponse(requestId, "document", id);
  return jsonResponse(data, 200, requestId, privateHeaders);
}

export async function postDocument(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const raw = await parseJsonBody(req).catch(() => null);
  const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const subject = body.subject_ref;
  const type = body.type;
  const name = body.attached;
  const wireId = body.wire_id;
  const content = body.content_text;
  const parent = body.parent_entity_id ?? null;
  const owner = body.owner_entity_id ?? null;
  const certifier = body.certified_by ?? null;
  const signedBy = body.signed_by ?? null;
  const signedAt = body.signed_at ?? null;
  const signers = body.signer_ids ?? [];
  const invalid = (field: string, message: string) =>
    validationError(requestId, [{ type: "invalid_value", field, message }]);
  if (!isNonEmptyString(subject)) return invalid("subject_ref", "A business is required.");
  if (!isNonEmptyString(name) || !/^[^/\\\x00-\x1f]{1,160}\.txt$/i.test(name)) {
    return invalid("attached", "Supply a plain text filename ending in .txt.");
  }
  if (!isNonEmptyString(content) || !content.trim() || content.includes("\0") || new TextEncoder().encode(content).length > 32768) {
    return invalid("content_text", "Supply the original text, up to 32768 bytes.");
  }
  const fields = ["type", "attached", "subject_ref", "content_text"];
  if (type === "invoice") {
    fields.push("wire_id");
    if (typeof wireId !== "string" || !isUuid(wireId)) return invalid("wire_id", "Identify the held wire.");
    body.wire_id = wireId.toLowerCase();
  } else if (type === "bo_certification") {
    fields.push("certified_by");
    if (!isNonEmptyString(certifier)) return invalid("certified_by", "Identify the control person.");
  } else if (type === "ownership_evidence" || type === "trust_certification") {
    fields.push("parent_entity_id", "owner_entity_id");
    if (!isNonEmptyString(parent)) return invalid("parent_entity_id", "Identify the company.");
    if (!isNonEmptyString(owner)) return invalid("owner_entity_id", "Identify the holder.");
  } else if (type === "board_resolution") {
    fields.push("signed_by", "signed_at", "signer_ids");
    if (!isNonEmptyString(signedBy)) return invalid("signed_by", "Identify the controller who signed the copy.");
    if (typeof signedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(signedAt)
      || !Number.isFinite(Date.parse(signedAt)) || Date.parse(signedAt) > Date.now()
      || new Date(signedAt).toISOString().slice(0, 19) !== signedAt.slice(0, 19)) {
      return invalid("signed_at", "Supply the signing time in UTC, no later than receipt.");
    }
    if (!Array.isArray(signers) || !signers.every(isNonEmptyString)
      || new Set(signers).size !== signers.length || !signers.includes(signedBy)) {
      return invalid("signer_ids", "List each authorized owner once, including the signing controller.");
    }
  } else if (type !== "formation_document") return invalid("type", "Unsupported onboarding document type.");
  const extra = Object.keys(body).find((field) => !fields.includes(field));
  if (extra) return invalid(extra, "This field is not accepted for this submission.");

  const target = await business(db, ctx, subject);
  if (target.error) return internalErrorResponse(requestId, target.error);
  if (!target.data) return notFoundResponse(requestId, "entity", subject);
  const key = req.headers.get("Idempotency-Key");
  const requestKey = key ? await sha256Hex(JSON.stringify([ctx.idempotencyScope, key])) : null;
  const replay = async () => {
    if (!requestKey) return null;
    const { data, error } = await documents(db, ctx).eq("request_key", requestKey).maybeSingle();
    if (error) return internalErrorResponse(requestId, error);
    if (!data) return null;
    if (fields.some((field) => {
      const previous = (data as Record<string, unknown>)[field];
      if (field === "signed_at") return Date.parse(String(previous)) !== Date.parse(String(body[field]));
      if (field === "signer_ids") return JSON.stringify(previous) !== JSON.stringify(body[field]);
      return previous !== body[field];
    })) {
      return apiError(409, "idempotency_key_reused", requestId);
    }
    return jsonResponse(data, 201, requestId, { ...privateHeaders, "Idempotent-Replayed": "true" });
  };
  const existing = await replay();
  if (existing) return existing;
  if (["disabled", "archived"].includes(target.data.status)) return apiError(409, "entity_inactive", requestId);
  if (type === "bo_certification") {
    const chain = await traceOwnership(db, subject, ctx);
    if (!chain.complete || !chain.owners_recorded) return apiError(409, "ownership_incomplete", requestId);
  }

  // The trigger binds the percentage or certification snapshot and refuses
  // an unrelated line, unrelated certifier or incompletely supported chart.
  const { data, error } = await db.schema("core").from("onboarding_document").insert({
    id: `odoc_${crypto.randomUUID()}`, subject_ref: subject, type, attached: name, wire_id: body.wire_id ?? null,
    content_text: content, content_sha256: await sha256Hex(content),
    parent_entity_id: parent, owner_entity_id: owner, certified_by: certifier,
    signed_by: signedBy, signed_at: signedAt, signer_ids: signers,
    partner_id: ctx.partnerId, recorded_by: ctx.tokenId, request_key: requestKey,
    code: "document.onboarding.recorded", entity_hash: await sha256Hex(subject), provenance: ctx.evidenceProvenance,
  }).select(COLUMNS).single();
  if (error?.code === "P4009") return apiError(409, error.message, requestId);
  if (error?.code === "23505") return await replay() ?? apiError(409, "document_conflict", requestId);
  if (error && ["P4001", "P4002", "P4003", "P4004", "P4005"].includes(error.code)) return apiError(409, error.message, requestId);
  if (error) return internalErrorResponse(requestId, error);
  return jsonResponse(data, 201, requestId, privateHeaders);
}
