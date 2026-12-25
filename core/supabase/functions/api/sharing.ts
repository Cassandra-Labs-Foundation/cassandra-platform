// Application instructions are private receipts, never connection credentials.
// Even demo-provenance tokens on another project cannot enable this surface.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { extractToken, type PartnerContext } from "./auth.ts";
import { apiError, internalErrorResponse, jsonResponse, parseJsonBody, sha256Hex } from "./lib.ts";

const privateHeaders = { "Cache-Control": "no-store" };
const cashScope = "GET /entities/{id}/cash-view";

// Filing needs a pending application. Once the account opens, the same
// administrator can still read or withdraw an earlier instruction.
function applicant(ctx: PartnerContext, filing = false) {
  return Deno.env.get("SUPABASE_URL") === "https://jynsipdvrgqdkeqrlzcv.supabase.co" &&
    ctx.evidenceProvenance === "demo" && ctx.partnerId && ctx.client?.role === "administrator" &&
    ctx.client.scope !== "sweep" && (!filing || ctx.client.status === "pending") ? ctx.client : null;
}

async function receipt(db: SupabaseClient, requestId: string, ctx: PartnerContext, id: string, status: number, replay = false) {
  const client = applicant(ctx);
  if (!client) return apiError(403, "applicant_required", requestId);
  const { data, error } = await db.schema("core").from("sharing_proposal")
    .select("id,entity_id,party_id,viewer_id,scopes,status,proposed_by,proposed_at,revoked_by,revoked_at")
    .eq("id", id).eq("partner_id", ctx.partnerId).eq("entity_id", client.entity_id)
    .eq("proposed_by", client.person_entity_id).eq("provenance", "demo").maybeSingle();
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return apiError(404, "proposal_not_found", requestId);
  return jsonResponse({ data, access_enabled: false }, status, requestId,
    replay ? { ...privateHeaders, "Idempotent-Replayed": "true" } : privateHeaders);
}

export async function getCashSharingProposal(
  _req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  return await receipt(db, requestId, ctx, id, 200);
}

async function record(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
  action: { code: string; id: string | null; viewer: string | null },
) {
  const client = applicant(ctx);
  if (!client) return apiError(403, "applicant_required", requestId);
  const key = req.headers.get("Idempotency-Key");
  if (!key?.trim()) return apiError(400, "idempotency_key_required", requestId);
  const { data, error } = await db.schema("core").rpc("record_sharing_proposal", {
    p_hash: await sha256Hex(extractToken(req)!), p_instance: ctx.instanceId, p_entity: client.entity_id,
    p_key: await sha256Hex(JSON.stringify([ctx.partnerId, client.entity_id, client.person_entity_id, key])),
    p_event: action.code, p_id: action.id, p_party: action.viewer ? "oak_ventures" : null,
    p_viewer: action.viewer, p_scopes: action.viewer ? [cashScope] : null,
  });
  if (error?.code === "P4003") return apiError(403, "applicant_required", requestId);
  if (error?.code === "P4009") return apiError(409, error.message, requestId);
  if (error) return internalErrorResponse(requestId, error);
  return await receipt(db, requestId, ctx, data.id, action.id ? 200 : 201, data.replay);
}

export async function proposeCashSharing(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const client = applicant(ctx, true);
  if (!client) return apiError(403, "applicant_required", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (!body || body.entity_id !== client.entity_id || body.party_id !== "oak_ventures" ||
    typeof body.viewer_id !== "string" || !body.viewer_id.trim() || body.viewer_id.includes("\0") ||
    !Array.isArray(body.scopes) || body.scopes.length !== 1 || body.scopes[0] !== cashScope ||
    Object.keys(body).some((k) => !["entity_id", "party_id", "viewer_id", "scopes"].includes(k))) {
    return apiError(400, "invalid_sharing_proposal", requestId);
  }
  return await record(req, db, requestId, ctx, {
    code: "connection.sharing.proposed", id: null, viewer: body.viewer_id,
  });
}

export async function withdrawCashSharingProposal(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!applicant(ctx)) return apiError(403, "applicant_required", requestId);
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
    Object.keys(body).some((k) => k !== "proposal_id") ||
    (body.proposal_id !== undefined && body.proposal_id !== id)) {
    return apiError(400, "invalid_withdrawal", requestId);
  }
  return await record(req, db, requestId, ctx, {
    code: "connection.sharing.revoked", id, viewer: null,
  });
}
