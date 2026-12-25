// This provisional form belongs to the demo program. Do not serve it to
// production applicants or infer identity or account authority from a receipt.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { extractToken, type PartnerContext } from "./auth.ts";
import {
  apiError, internalErrorResponse, isNonEmptyString, jsonResponse,
  notFoundResponse, parseJsonBody, sha256Hex, validationError,
} from "./lib.ts";

const statement = "TFE is not a bank. RiverBank provides the checking account.";
const version = "riverbank-checking-demo-v1";
const consentText = "I can read and save this electronic notice. I consent to receive the checking agreement electronically and to sign it electronically if I accept its terms.";
const privateHeaders = { "Cache-Control": "no-store" };
const COLUMNS = "entity_id, partner_id, person_entity_id, consent_text, version, consent_id, consented_at, delivery_id, delivered_at, content_text, content_sha256, signed_by, signed_at, document_id";

export function getOpeningDisclosure(
  _req: Request, _db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Response {
  if (ctx.evidenceProvenance !== "demo") return apiError(403, "agreement_unavailable", requestId);
  return jsonResponse({ statement, version }, 200, requestId, privateHeaders);
}

// Signing needs a pending application. The signer can still read their own
// receipt once the bank has opened the account.
function applicant(ctx: PartnerContext, id: string, signing = false) {
  return ctx.client?.role === "administrator" && (!signing || ctx.client.status === "pending") && ctx.client.scope !== "sweep" &&
    ctx.client.entity_id === id && ctx.partnerId && ctx.evidenceProvenance === "demo" ? ctx.client : null;
}

// Returning the reference acknowledges receipt of this session's electronic
// notice. It is not a credential and cannot be reused in another session.
function accessReference(session: string, id: string) {
  return sha256Hex(JSON.stringify([session, id, version, statement, consentText]));
}

export async function getOpeningAgreement(
  _req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const client = applicant(ctx, id);
  if (!client && ctx.actorType !== "cu_admin" && ctx.actorType !== "pynthia_ops") {
    return apiError(403, "applicant_required", requestId);
  }
  const scope = client ? { partner_id: ctx.partnerId, person_entity_id: client.person_entity_id } : {};
  const { data, error } = await db.schema("core").from("opening_agreement").select(COLUMNS)
    .eq("entity_id", id).match(scope).maybeSingle();
  if (error) return internalErrorResponse(requestId, error);
  if (data) return jsonResponse(data, 200, requestId, privateHeaders);
  if (!client) return notFoundResponse(requestId, "opening_agreement", id);
  return jsonResponse({
    entity_id: id, partner_id: ctx.partnerId, person_entity_id: client.person_entity_id,
    consent_text: consentText, version, access_reference: await accessReference(client.session_id, id),
  }, 200, requestId, privateHeaders);
}

export async function postOpeningAgreement(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const client = applicant(ctx, id, true);
  if (!client) return apiError(403, "applicant_required", requestId);
  const key = req.headers.get("Idempotency-Key");
  const invalid = (field: string) =>
    validationError(requestId, [{ type: "invalid_value", field, message: "Invalid agreement submission." }]);
  if (!key?.trim()) return invalid("Idempotency-Key");
  const raw = await parseJsonBody(req).catch(() => null);
  const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const action = body.action;
  const fields = ["action"];
  if (action === "consent") {
    fields.push("demonstrated_access", "access_reference");
    if (body.demonstrated_access !== true) return invalid("demonstrated_access");
    if (body.access_reference !== await accessReference(client.session_id, id)) return invalid("access_reference");
  } else if (action === "sign") {
    fields.push("version", "content_text");
    if (!isNonEmptyString(body.version)) return invalid("version");
    if (!isNonEmptyString(body.content_text) || body.content_text.includes("\0")) return invalid("content_text");
  } else if (action !== "deliver") return invalid("action");
  const extra = Object.keys(body).find((field) => !fields.includes(field));
  if (extra !== undefined) return invalid(extra);

  // The transaction revalidates the live MFA session, serializes the file
  // and saves each receipt together with its event or signed document.
  const event = {
    sign: { code: "document.onboarding.recorded" },
    deliver: { code: "disclosure.account_opening.delivered" },
    consent: { code: "member.esign_consent.captured" },
  }[action];
  const { error } = await db.schema("core").rpc("record_opening_agreement", {
    p_hash: await sha256Hex(extractToken(req)!), p_instance: ctx.instanceId, p_entity: id,
    p_action: action, p_key: await sha256Hex(JSON.stringify([ctx.idempotencyScope, key])),
    p_version: action === "sign" ? body.version : version, p_statement: statement,
    p_notice: consentText, p_access: body.access_reference ?? null, p_text: body.content_text ?? null,
    p_event: event.code,
  });
  if (error?.code === "P4003") return apiError(403, "applicant_required", requestId);
  if (error?.code === "P4009") return apiError(409, error.message, requestId);
  if (error) return internalErrorResponse(requestId, error);
  return await getOpeningAgreement(req, id, db, requestId, ctx);
}
