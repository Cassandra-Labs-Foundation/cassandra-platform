// One named investor's view of one business's cash. The business's active
// administrator grants it and removes it. The database functions decide every
// request again, so nothing here is remembered between two requests.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { blnkConfigFromEnv, getBalance } from "../_shared/blnk.ts";
import { extractToken, type PartnerContext } from "./auth.ts";
import {
  apiError, internalErrorResponse, jsonResponse, notFoundResponse, parseJsonBody, serviceUnavailableResponse, sha256Hex,
} from "./lib.ts";

const privateHeaders = { "Cache-Control": "private, no-store" };
export const CASH_SCOPE = "GET /entities/{id}/cash-view";
const VIEWS_SHOWN = 100;
const LEDGER_MS = 5000;

// Demo only, like sharing.ts, until the bank decides how sharing is offered.
function person(ctx: PartnerContext, role: "administrator" | "viewer") {
  return Deno.env.get("SUPABASE_URL") === "https://jynsipdvrgqdkeqrlzcv.supabase.co" &&
    ctx.evidenceProvenance === "demo" && ctx.partnerId && ctx.client?.role === role &&
    ctx.client.scope !== "sweep" && ctx.client.status === "active" ? ctx.client : null;
}

function permission(row: Record<string, unknown>) {
  const { id, entity_id, party_id, viewer_id, scopes, status, granted_by, consent_granted_at, revoked_by, revoked_at } = row;
  return { id, entity_id, party_id, viewer_id, scopes, status, granted_by, granted_at: consent_granted_at, revoked_by, revoked_at };
}

/** POST /privacy/connections from a personal session. */
export async function grantCashView(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const client = person(ctx, "administrator");
  if (!client) return apiError(403, "administrator_required", requestId);
  const key = req.headers.get("Idempotency-Key");
  if (!key?.trim()) return apiError(400, "idempotency_key_required", requestId);
  const body = await parseJsonBody(req).catch(() => null) as Record<string, unknown> | null;
  if (body && typeof body.entity_id === "string" && body.entity_id !== client.entity_id) {
    return apiError(403, "administrator_required", requestId);
  }
  if (!body || body.entity_id !== client.entity_id ||
    typeof body.party_id !== "string" || !/^[a-z0-9][a-z0-9_-]{0,99}$/i.test(body.party_id) ||
    typeof body.viewer_id !== "string" || !/^[\w-]{1,128}$/.test(body.viewer_id) ||
    !Array.isArray(body.scopes) || body.scopes.length !== 1 || body.scopes[0] !== CASH_SCOPE ||
    Object.keys(body).some((k) => !["entity_id", "party_id", "viewer_id", "scopes"].includes(k))) {
    return apiError(400, "invalid_cash_view_permission", requestId, {
      detail: `Name one viewer at one party, with only the scope ${CASH_SCOPE}.`,
    });
  }
  const event = { code: "connection.consent.granted" };
  const { data, error } = await db.schema("core").rpc("grant_cash_view", {
    p_hash: await sha256Hex(extractToken(req)!), p_instance: ctx.instanceId, p_entity: client.entity_id,
    p_party: body.party_id, p_viewer: body.viewer_id,
    p_key: await sha256Hex(JSON.stringify(["cash-view", ctx.partnerId, client.entity_id, client.person_entity_id, key])),
    p_event: event.code,
  });
  if (error?.code === "P4003") return apiError(403, error.message, requestId);
  if (error?.code === "P4009") return apiError(409, error.message, requestId);
  if (error) return internalErrorResponse(requestId, error);
  return jsonResponse({ data: permission(data) }, 201, requestId, privateHeaders);
}

/** POST /privacy/connections/{id}/revoke. Safe to repeat. */
export async function revokeCashView(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!person(ctx, "administrator")) return apiError(403, "administrator_required", requestId);
  const body = (await parseJsonBody(req).catch(() => null) ?? {}) as Record<string, unknown>;
  if (Object.keys(body).some((k) => k !== "connection_id") ||
    (body.connection_id !== undefined && body.connection_id !== id)) {
    return apiError(400, "invalid_removal", requestId, { detail: "The permission is named in the URL. Send nothing else." });
  }
  const event = { code: "connection.revoke.requested" };
  const { data, error } = await db.schema("core").rpc("revoke_cash_view", {
    p_hash: await sha256Hex(extractToken(req)!), p_instance: ctx.instanceId, p_id: id,
    p_event: event.code,
  });
  if (error?.code === "P4003") return apiError(403, "administrator_required", requestId);
  if (error) return internalErrorResponse(requestId, error);
  return jsonResponse({ data: permission(data) }, 200, requestId, privateHeaders);
}

async function read(refs: string[]): Promise<number[] | null> {
  const cfg = blnkConfigFromEnv();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("ledger timeout")), LEDGER_MS); });
  try {
    const answers = await Promise.race([Promise.all(refs.map((ref) => getBalance(cfg, ref))), late]);
    return answers.every((b, i) => b.balance_id === refs[i] && b.currency === "USD" && Number.isSafeInteger(b.balance))
      ? answers.map((b) => b.balance as number) : null;
  } finally {
    clearTimeout(timer);
  }
}

// One balance is one answer. With several, money moving between two of them
// during the read could be counted twice or missed, so read until two passes
// agree. Null means the ledger gave no usable answer, never zero.
async function ledgerCash(refs: string[]): Promise<number | null> {
  try {
    let seen = await read(refs);
    for (let pass = 0; seen && refs.length > 1; pass++) {
      const again = await read(refs);
      if (again && again.every((cents, i) => cents === seen![i])) break;
      if (pass === 2) return null;
      seen = again;
    }
    const total = seen?.reduce((sum, cents) => sum + cents, 0) ?? null;
    return Number.isSafeInteger(total) ? total : null;
  } catch {
    return null;
  }
}

/** GET /entities/{id}/cash-view. Every answer is one saved view. */
export async function getCashView(
  req: Request, entityId: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const refused = () => apiError(403, "cash_view_not_permitted", requestId);
  const client = person(ctx, "viewer");
  if (!client || client.entity_id !== entityId) return refused();
  const who = { p_hash: await sha256Hex(extractToken(req)!), p_instance: ctx.instanceId, p_entity: entityId };
  const opened = await db.schema("core").rpc("open_cash_view", who);
  if (opened.error?.code === "P4003") return refused();
  if (opened.error) return internalErrorResponse(requestId, opened.error);
  const refs = opened.data as string[] | null;
  const balance = refs?.length ? await ledgerCash(refs) : null;
  if (balance === null) return serviceUnavailableResponse(requestId, "The ledger balance is unavailable. Try again.");
  const event = { code: "connection.cash_view.viewed" };
  const viewed = await db.schema("core").rpc("record_cash_view", {
    ...who, p_balances: refs, p_event: event.code,
  });
  if (viewed.error?.code === "P4003") return refused();
  if (viewed.error?.code === "P4009") {
    console.error(`[${requestId}] cash view for ${entityId}: ${viewed.error.message}`);
    return serviceUnavailableResponse(requestId, "The cash figures cannot be confirmed right now. Try again.");
  }
  if (viewed.error || !Number.isSafeInteger(viewed.data)) return internalErrorResponse(requestId, viewed.error ?? "no spend");
  const spend = viewed.data as number;
  return jsonResponse({
    balance_cents: balance,
    monthly_spend_cents: spend,
    runway_months: spend === 0 ? null : Math.round(Math.max(balance, 0) / spend * 100) / 100,
  }, 200, requestId, privateHeaders);
}

/** GET /entities/{id}/cash-permissions. Staff, or the business's own active administrator: who allowed whom, and each view. */
export async function getCashPermissions(
  _req: Request, entityId: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (ctx.actorType === "partner" && person(ctx, "administrator")?.entity_id !== entityId) {
    return notFoundResponse(requestId, "entity", entityId);
  }
  const core = db.schema("core");
  const [entity, held] = await Promise.all([
    core.from("entity").select("id").eq("id", entityId).maybeSingle(),
    core.from("connection").select("*").eq("entity_id", entityId).not("viewer_id", "is", null)
      .order("consent_granted_at", { ascending: false }),
  ]);
  if (entity.error || held.error) return internalErrorResponse(requestId, entity.error ?? held.error);
  if (!entity.data) return notFoundResponse(requestId, "entity", entityId);
  const data = [];
  for (const row of held.data) {
    const log = await core.from("event").select("id,created_at,payload", { count: "exact" })
      .eq("resource_id", row.id).eq("code", "connection.cash_view.viewed")
      .order("created_at", { ascending: false }).limit(VIEWS_SHOWN);
    if (log.error || log.count === null) return internalErrorResponse(requestId, log.error ?? "no view count");
    data.push({
      ...permission(row), view_count: log.count,
      views: log.data.map((view) => ({ id: view.id, viewer_id: view.payload?.viewer_id, viewed_at: view.created_at })),
    });
  }
  return jsonResponse({ data }, 200, requestId, privateHeaders);
}
