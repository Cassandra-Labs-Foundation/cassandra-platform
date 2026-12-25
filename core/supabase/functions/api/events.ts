// Card 16: events outbox + worker.
//
// core.event IS the outbox — every rail, entity, lock and verification writes
// into it (cards 22/24/29/31/39-42). The worker sweeps rows that are
// undelivered and due, POSTs each to the target, marks delivery only on a
// 2xx, and reschedules with exponential backoff when the target is down. An
// event is never lost: failure only pushes next_attempt_at into the future.
//
// Scheduling: pg_cron -> pg_net calls POST /events/deliver every minute (the
// vault-keyed pattern blnk-reconcile established). The default target is our
// own /sandbox/event-sink, so the loop is provable end-to-end with no
// external dependency; EVENT_WEBHOOK_URL overrides it for a real consumer.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { internalErrorResponse, jsonResponse, sha256Hex } from "./lib.ts";
import { signInstanceJwt } from "../aggregator/auth.ts";

// 500, not 50: the control-writer tier emits far more evidence than the money
// rails, and at 50/min the outbox could never keep up — invisible while those
// events were dateless (they sorted last and starved silently; defect class 8,
// migration 20260722000200), visible the moment they got timestamps and the
// backlog took the queue head. The aggregator path is one batched POST per
// sweep either way, so a bigger sweep is the same request, just honest about
// the required throughput.
const SWEEP_LIMIT = 500;
// The delivered-mark PATCHes `id=in.(...)` through the QUERYSTRING, and 500
// event ids are ~25KB of URL — past the gateway's limit, a flat 400 (measured:
// 500 ids reject, 50 pass). When that happened the error was logged-and-
// swallowed, the batch still reported "delivered", and the same 500 rows
// re-delivered every cron minute forever — the July 23 egress loop
// (~450KB/min of reads and re-POSTs, backlog frozen at 15,246). The mark now
// rides in chunks the URL can carry, and a failed chunk is FAILED: backoff,
// honest counts, never "delivered".
const MARK_CHUNK = 50;
const BASE_BACKOFF_MS = 30_000; // 30s, 60s, 120s, ... capped below
const MAX_BACKOFF_MS = 15 * 60_000;

export interface DeliverDeps {
  fetchFn: (url: string, init?: RequestInit) => Promise<Response>;
  targetUrl: string;
  apiKey: string | null;
  /**
   * Card 55: when set, the outbox targets the AGGREGATOR for real — one
   * batched POST /events/ingest with a Bearer instance JWT — instead of the
   * per-event sandbox sink. All-or-nothing per sweep: a 200 marks the whole
   * batch delivered (the aggregator dedups by event_id, so partial server
   * writes plus a retry converge), anything else reschedules the whole batch
   * with the same backoff as the sink path.
   */
  aggregator?: { url: string; jwt: string };
}

interface OutboxRow {
  id: string;
  code: string;
  type: string;
  resource_id: string;
  entity_hash: string | null;
  payload: unknown;
  delivery_attempts: number | null;
  created_at: string;
}

// Only internal audit records link to a filing or written communication.
// Outbound consumers get an independent event ID and no staff information.
export const privateRecordCodes = ["exam_request.requested", "support_contact.received", "referral.created"];

function publicResource(row: OutboxRow) {
  return privateRecordCodes.includes(row.code) ? row.id : row.resource_id;
}

export async function deliverEvents(
  db: SupabaseClient,
  deps: DeliverDeps,
): Promise<{ swept: number; delivered: number; failed: number }> {
  const now = new Date().toISOString();
  const { data, error } = await db.schema("core").from("event")
    // entity_hash is in the select because the aggregator batch SENDS it —
    // PostgREST returns only listed columns (the wire-confirm lesson)
    .select("id, code, type, resource_id, entity_hash, payload, delivery_attempts, created_at")
    .is("delivered_at", null)
    .or(`next_attempt_at.is.null,next_attempt_at.lte.${now}`)
    .order("created_at", { ascending: true })
    .limit(SWEEP_LIMIT);
  if (error) throw new Error(`outbox sweep: ${error.message}`);

  const rows = (data ?? []) as unknown as OutboxRow[];
  let delivered = 0;
  let failed = 0;

  if (deps.aggregator && rows.length > 0) {
    return await deliverBatchToAggregator(db, deps, rows);
  }

  for (const row of rows) {
    let ok = false;
    try {
      const res = await deps.fetchFn(deps.targetUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(deps.apiKey ? { "X-Api-Key": deps.apiKey } : {}),
        },
        body: JSON.stringify({
          ...await publicEventFields(row, "webhook"),
          code: row.code,
          type: row.type,
          resource_id: publicResource(row),
          created_at: row.created_at,
        }),
      });
      ok = res.ok;
    } catch {
      ok = false; // network down = target down: retry, never crash the sweep
    }

    if (ok) {
      const { error: updErr } = await db.schema("core").from("event")
        .update({ delivered_at: new Date().toISOString() })
        .eq("id", row.id);
      if (updErr) console.error(`delivery mark failed for ${row.id}: ${updErr.message}`);
      delivered++;
    } else {
      const attempts = (row.delivery_attempts ?? 0) + 1;
      const backoff = Math.min(BASE_BACKOFF_MS * 2 ** (attempts - 1), MAX_BACKOFF_MS);
      const { error: updErr } = await db.schema("core").from("event")
        .update({
          delivery_attempts: attempts,
          next_attempt_at: new Date(Date.now() + backoff).toISOString(),
        })
        .eq("id", row.id);
      if (updErr) console.error(`retry schedule failed for ${row.id}: ${updErr.message}`);
      failed++;
    }
  }

  return { swept: rows.length, delivered, failed };
}

// Identity crosses the instance boundary only as entity_hash (card 55) — the
// aggregator refuses these keys with a 400, and a 400 fails the WHOLE batch,
// so one legacy entity.created payload carrying a name would starve every
// event behind it (observed live: section-30 delivery stalled). Redacting at
// the sender is the fix that matches the architecture, not an escape hatch;
// the aggregator's named 400 stays as the boundary's own defense. Must match
// RAW_PII_KEYS in ../aggregator/handler.ts.
const BOUNDARY_PII_KEYS = ["name", "ssn", "date_of_birth", "dob", "address", "email", "phone"];

const WIRE_STOPS = [
  "wire_transfer.canceled", "wire_transfer.rejected", "wire_transfer.returned", "wire_transfer.reservation.released",
];

// Use the same projection on stored history and new deliveries. Never edit
// the source event: the wire review and outbox marks still need its original
// payload and key. An invoice event's key is itself "evt_" + the document ID.
export async function publicEventFields(
  { id, code, payload }: { id?: unknown; code?: unknown; payload?: unknown },
  target: "dashboard" | "aggregator" | "webhook",
) {
  const data = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown> : null;
  if (code === "document.onboarding.recorded" && data?.document_type === "invoice") {
    return { id: `evt_invoice_${await sha256Hex(String(id))}`, payload: { document_type: "invoice" } };
  }
  // Decisions have no document_id. Neither event can safely publish the
  // staff text or authors, even before a decision or after cancellation.
  if (code === "wire_transfer.limit_exception.reviewed" || code === "wire_transfer.limit_exception.decided") {
    const { wire_id, amount_cents, limit_cents, hold_reason, outcome } = data ?? {};
    return { id, payload: { wire_id, amount_cents, limit_cents, hold_reason, outcome } };
  }
  // Who at the bank or in operations stopped a wire, and what they wrote, is
  // for their own staff. Only a partner's or client's own words go out. An
  // event from before the two were kept apart shows no words at all.
  if (data && WIRE_STOPS.includes(String(code))) {
    const { reason, customer_reason, note: _note, canceled_by, rejected_by, closed_by, recorded_by: _by, ...shared } = data;
    const theirs = data.closed_by_party === "partner" || data.closed_by_party === "client";
    return {
      id,
      payload: {
        ...shared,
        ...(theirs ? { canceled_by, rejected_by, closed_by } : {}),
        // On a reservation this is the core's own word for the outcome.
        ...(code === "wire_transfer.reservation.released" ? { reason } : customer_reason ? { reason: customer_reason } : {}),
      },
    };
  }
  if (privateRecordCodes.includes(String(code))) return { id, payload: {} };
  // Who shares a company's cash with whom is between them and the bank.
  if (code === "connection.sharing.proposed" || code === "connection.sharing.revoked" ||
    code === "connection.cash_view.viewed" || (String(code).startsWith("connection.") && data?.viewer_id)) {
    return { id, payload: {} };
  }
  if (!data || target === "webhook") return { id, payload };
  const copy = { ...data };
  for (const k of BOUNDARY_PII_KEYS) delete copy[k];
  return { id, payload: copy };
}

/** One batched push to the aggregator's ingest (card 55). */
async function deliverBatchToAggregator(
  db: SupabaseClient,
  deps: DeliverDeps,
  rows: OutboxRow[],
): Promise<{ swept: number; delivered: number; failed: number }> {
  const agg = deps.aggregator!;
  let ok = false;
  try {
    const res = await deps.fetchFn(`${agg.url.replace(/\/+$/, "")}/events/ingest`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${agg.jwt}`,
      },
      body: JSON.stringify({
        events: await Promise.all(rows.map(async (r) => ({
          ...await publicEventFields(r, "aggregator"),
          code: r.code,
          resource_id: publicResource(r),
          entity_hash: r.entity_hash ?? null,
          schema_version: 1,
        }))),
      }),
    });
    ok = res.ok;
  } catch {
    ok = false;
  }

  const nowIso = new Date().toISOString();
  if (ok) {
    // Mark in MARK_CHUNK-sized slices — the in-list travels in the URL and
    // must stay under the gateway's limit. A chunk whose mark fails is
    // FAILED, not delivered: it gets backoff like any other failure, so a
    // future mark defect degrades into a visible, self-throttling retry
    // instead of an invisible every-minute redelivery loop.
    let delivered = 0;
    const unmarked: OutboxRow[] = [];
    for (let i = 0; i < rows.length; i += MARK_CHUNK) {
      const chunk = rows.slice(i, i + MARK_CHUNK);
      const { error } = await db.schema("core").from("event")
        .update({ delivered_at: nowIso }).in("id", chunk.map((r) => r.id));
      if (error) {
        console.error(`aggregator batch mark failed (${chunk.length} rows): ${error.message}`);
        unmarked.push(...chunk);
      } else {
        delivered += chunk.length;
      }
    }
    if (unmarked.length > 0) await scheduleRetry(db, unmarked);
    return { swept: rows.length, delivered, failed: unmarked.length };
  }

  await scheduleRetry(db, rows);
  return { swept: rows.length, delivered: 0, failed: rows.length };
}

/** Backoff for rows whose delivery (or delivery MARK) did not complete. */
async function scheduleRetry(db: SupabaseClient, rows: OutboxRow[]): Promise<void> {
  for (const row of rows) {
    const attempts = (row.delivery_attempts ?? 0) + 1;
    const backoff = Math.min(BASE_BACKOFF_MS * 2 ** (attempts - 1), MAX_BACKOFF_MS);
    const { error } = await db.schema("core").from("event")
      .update({
        delivery_attempts: attempts,
        next_attempt_at: new Date(Date.now() + backoff).toISOString(),
      })
      .eq("id", row.id);
    if (error) console.error(`aggregator retry schedule failed for ${row.id}: ${error.message}`);
  }
}

/** POST /events/deliver — one worker sweep (cron target; also callable ad hoc). */
export async function postDeliverEvents(
  _req: Request,
  db: SupabaseClient,
  requestId: string,
): Promise<Response> {
  const targetUrl = Deno.env.get("EVENT_WEBHOOK_URL") ??
    `${Deno.env.get("SUPABASE_URL")}/functions/v1/api/sandbox/event-sink`;

  // Card 55: with an aggregator configured, the outbox targets it for real —
  // a short-lived instance JWT per sweep, never a stored credential.
  let aggregator: { url: string; jwt: string } | undefined;
  const aggUrl = Deno.env.get("AGGREGATOR_URL");
  const aggSecret = Deno.env.get("AGGREGATOR_JWT_SECRET");
  const instanceId = Deno.env.get("INSTANCE_ID");
  if (aggUrl && aggSecret && instanceId) {
    const now = Math.floor(Date.now() / 1000);
    aggregator = {
      url: aggUrl,
      jwt: await signInstanceJwt(
        { instance_id: instanceId, iat: now, exp: now + 300 },
        aggSecret,
      ),
    };
  }

  try {
    const out = await deliverEvents(db, {
      fetchFn: (url, init) => fetch(url, init),
      targetUrl,
      apiKey: Deno.env.get("DEMO_API_KEY") ?? null,
      aggregator,
    });
    return jsonResponse(out, 200, requestId);
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
}

/** POST /sandbox/event-sink — default delivery target; proves the round trip. */
export function postEventSink(requestId: string): Response {
  return jsonResponse({ ok: true }, 200, requestId);
}
