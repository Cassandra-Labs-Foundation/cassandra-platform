// Capturing, reversing or expiring a card hold: one change at a time, once.
//
// Each change is saved on the card (moving_*) before the ledger is asked, and
// the update that records its result clears it. Whoever finds an unfinished
// change asks the ledger what it did and finishes the record, so a lost answer
// never leads to a second charge. The ledger's own list of a hold's moves is
// used for that, because its search index lags behind by seconds.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type BlnkConfig, BlnkError, type HoldMoves, holdMoves, moveHold } from "../_shared/blnk.ts";
import type { PartnerContext } from "./auth.ts";
import {
  apiError, bankErrorResponse, internalErrorResponse, notFoundResponse, serviceUnavailableResponse, sha256Hex,
} from "./lib.ts";
import { scopeToPartner } from "./ownership.ts";
import { recordMovementArtifacts } from "./transfers.ts";

export interface CardAuthRow {
  id: string;
  amount: number;
  status: string;
  merchant: string | null;
  decline_reason: string | null;
  blnk_inflight_id: string | null;
  blnk_committed_amount: number | null;
  originator?: { account_id?: string } | null;
  blnk_reference: string | null;
  created_at: string;
}

export const CARD_COLS =
  "id, amount, status, merchant, decline_reason, originator, blnk_inflight_id, blnk_committed_amount, blnk_reference, created_at";

interface MovingRow extends CardAuthRow {
  partner_id: string;
  moving_id: string | null;
  moving_as: "capture" | "reverse" | "expire" | null;
  moving_cents: number | null;
  moving_base_cents: number | null;
  moving_at: string | null;
  moving_reason: string | null;
  /** Captures that were saved and never charged: id to cents. */
  abandoned_captures: Record<string, number> | null;
  updated_at: string;
}

const MOVING_COLS =
  `${CARD_COLS}, partner_id, moving_id, moving_as, moving_cents, moving_base_cents, moving_at, moving_reason, abandoned_captures, updated_at`;
const IDLE = {
  moving_id: null, moving_as: null, moving_cents: null, moving_base_cents: null, moving_at: null, moving_reason: null,
};

/** No request lives this long, so a change the ledger has not seen by then was never sent. */
const ABANDONED_MS = 10 * 60 * 1000;
/** How long a request waits for the change before it. One takes well under a second. */
const WAITS_MS = [0, 250, 500, 1000, 1500, 2000];

export interface CardMove {
  /** A capture's comes from the card's partner, so it is worked out once the card is read. */
  id: string | ((partnerId: string) => Promise<string>);
  as: "capture" | "reverse" | "expire";
  /** A capture's amount. Undefined takes what this key was saved with, or else everything that is left. */
  cents?: number;
  reason?: string;
  /** The answer when this change cannot start from the card's status, or null. */
  refuse: (row: CardAuthRow) => Response | null;
}

/** The card after the change, or the answer that explains why there was none. */
export type MoveResult = { row: CardAuthRow; replayed: boolean } | { response: Response };

/**
 * A capture's id. The same key on the same card is the same capture, whoever
 * sends it: staff may repeat a partner's capture for them, and it must not
 * charge again. So the first part is the card's partner, never the caller
 * (ctx.idempotencyScope), which differs for staff.
 */
export async function captureId(partnerId: string, authId: string, idempotencyKey: string): Promise<string> {
  return `cap_${(await sha256Hex(JSON.stringify([partnerId, authId, idempotencyKey]))).slice(0, 40)}`;
}

/** The card as a capture left it, which is what every repeat of it answers. */
const afterCapture = (row: CardAuthRow, total: number): CardAuthRow => ({
  ...row, decline_reason: null, blnk_committed_amount: total, status: total >= row.amount ? "captured" : "partially_captured",
});

/** What a capture took and the total it reached, if it is on record. */
async function recordedCapture(db: SupabaseClient, authId: string, id: string): Promise<{ cents: number; total: number } | null> {
  const { data, error } = await db.schema("core").from("event").select("payload")
    .eq("resource_id", authId).eq("code", "card_authorization.captured").eq("payload->>capture_id", id).maybeSingle();
  if (error) throw new Error(`capture lookup: ${error.message}`);
  const p = data?.payload as { captured_cents: number; captured_total_cents: number } | undefined;
  return p ? { cents: p.captured_cents, total: p.captured_total_cents } : null;
}

/** Only the change this row was read with, never a later one that reuses its id. */
const onlyThis = (db: SupabaseClient, row: MovingRow, patch: Record<string, unknown>) =>
  db.schema("core").from("card_authorization").update({ ...patch, ...IDLE })
    .eq("id", row.id).eq("moving_id", row.moving_id!).eq("moving_at", row.moving_at!);

/** Evidence first, then the card: a crash in between leaves the change open, and the next request finishes it. */
async function record(db: SupabaseClient, row: MovingRow, moves: HoldMoves): Promise<CardAuthRow> {
  const cents = Number(row.moving_cents);
  const total = row.moving_as === "capture" ? Number(row.moving_base_cents) + cents : moves.taken;
  const now = new Date().toISOString();
  const accountId = row.originator?.account_id ?? null;
  let after: CardAuthRow;
  if (row.moving_as === "capture") {
    after = afterCapture(row, total);
    // Each capture is its own money movement with its own evidence. The entry
    // books what this one took, so a card's entries add up to what moved.
    await recordMovementArtifacts(db, {
      bkeId: `bke_${row.id}_captured_c${total}`,
      evtId: `evt_${row.id}_captured_c${total}`,
      code: "card_authorization.captured",
      resourceType: "card_authorization",
      resourceId: row.id,
      amountCents: cents,
      accountId,
      payload: {
        capture_id: row.moving_id,
        captured_cents: cents,
        captured_total_cents: total,
        remaining_cents: row.amount - total,
        merchant: row.merchant,
        blnk_transaction_id: moves.last,
      },
    });
  } else if (row.moving_as === "expire") {
    after = { ...row, blnk_committed_amount: total, status: "expired", decline_reason: "authorization_expired" };
    // An expiry books no money: the rest of the hold never left. The event
    // still matters, because it changes what the member can spend.
    await recordMovementArtifacts(db, {
      bkeId: `bke_${row.id}_expired`,
      evtId: `evt_${row.id}_expired`,
      code: "card_authorization.expired",
      resourceType: "card_authorization",
      resourceId: row.id,
      amountCents: 0,
      accountId,
      payload: { released_cents: row.amount - total, captured_total_cents: total, merchant: row.merchant },
    });
  } else {
    after = { ...row, blnk_committed_amount: total, status: "reversed", decline_reason: row.moving_reason ?? row.decline_reason };
  }
  const { error } = await onlyThis(db, row, {
    status: after.status, blnk_committed_amount: total, decline_reason: after.decline_reason, synced_at: now,
  });
  if (error) throw new Error(`record ${row.moving_as} of ${row.id}: ${error.message}`);
  return after;
}

/**
 * Finish the change saved on a card by what the ledger shows. `done` was
 * recorded, `none` never happened and is cleared, and `waiting` cannot be told
 * yet. `refused` means the ledger answered that it did nothing.
 */
async function settle(
  db: SupabaseClient, cfg: BlnkConfig, row: MovingRow, refused = false,
): Promise<{ state: "done"; row: CardAuthRow } | { state: "none" | "waiting" }> {
  const moves = await holdMoves(cfg, row.blnk_inflight_id!, row.id);
  const base = Number(row.moving_base_cents);
  if (row.moving_as === "capture") {
    if (moves.taken === base + Number(row.moving_cents)) return { state: "done", row: await record(db, row, moves) };
    if (moves.taken !== base) {
      // Another request may have finished this one and gone on to its own.
      const known = await recordedCapture(db, row.id, row.moving_id!);
      if (known) return { state: "done", row: afterCapture(row, known.total) };
      console.error(`card ${row.id}: the ledger took ${moves.taken}, expected ${base} or ${base + Number(row.moving_cents)}`);
      return { state: "waiting" };
    }
  } else if (moves.voided) return { state: "done", row: await record(db, row, moves) };
  if (!refused && Date.now() - Date.parse(row.moving_at!) < ABANDONED_MS) return { state: "waiting" };
  // Its key keeps meaning this amount, whoever clears it.
  const { error } = await onlyThis(db, row, row.moving_as === "capture"
    ? { abandoned_captures: { ...row.abandoned_captures, [row.moving_id!]: Number(row.moving_cents) } }
    : {});
  if (error) throw new Error(`clear ${row.moving_as} of ${row.id}: ${error.message}`);
  return { state: "none" };
}

/** Capture, reverse or expire a hold. Waits for its turn, moves the money once, and records it. */
export async function moveCard(
  db: SupabaseClient, cfg: BlnkConfig, authId: string, move: CardMove, requestId: string, ctx: PartnerContext,
): Promise<MoveResult> {
  const table = () => db.schema("core").from("card_authorization");
  try {
    const keyReused = (): MoveResult => ({
      response: apiError(409, "idempotency_key_reused", requestId, {
        title: "Idempotency Key Reused", detail: "Idempotency-Key was used for a capture of another amount",
      }),
    });
    for (const wait of WAITS_MS) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      const { data, error } = await scopeToPartner(table().select(MOVING_COLS).eq("id", authId), ctx).maybeSingle();
      if (error) return { response: internalErrorResponse(requestId, error) };
      if (!data) return { response: notFoundResponse(requestId, "card_authorization", authId) };
      const row = data as unknown as MovingRow;
      const id = typeof move.id === "string" ? move.id : await move.id(row.partner_id);
      if (row.moving_id) {
        if (row.moving_id === id && move.cents !== undefined && move.cents !== Number(row.moving_cents)) return keyReused();
        // Finish what an earlier request left, then read the card again.
        if ((await settle(db, cfg, row)).state === "waiting") continue;
        const again = await table().select(MOVING_COLS).eq("id", authId).single();
        if (again.error) return { response: internalErrorResponse(requestId, again.error) };
        Object.assign(row, again.data);
        if (row.moving_id) continue;
      }
      if (move.as === "capture") {
        const known = await recordedCapture(db, authId, id);
        if (known && move.cents !== undefined && move.cents !== known.cents) return keyReused();
        if (known) return { row: afterCapture(row, known.total), replayed: true };
      }
      const saved = row.abandoned_captures?.[id];
      if (saved !== undefined && move.cents !== undefined && move.cents !== saved) return keyReused();
      const asked = move.cents ?? saved;
      const refusal = move.refuse(row);
      if (refusal) return { response: refusal };
      if (!row.blnk_inflight_id) {
        return { response: apiError(409, "not_held", requestId, {
          title: "Not Held", detail: `authorization has no inflight Blnk transaction to ${move.as}`,
        }) };
      }
      const exceeds = (remaining: number) => ({
        response: apiError(422, "capture_exceeds_authorization", requestId, {
          title: "Capture Exceeds Authorization",
          detail: `cannot capture ${asked === undefined ? "the rest" : `${asked} cents`}; only ${remaining} of the ` +
            `${row.amount} authorization remains held`,
        }),
      });
      // More than the whole authorization is never held, whatever the ledger says.
      if ((asked ?? 0) > row.amount) return exceeds(row.amount - (row.blnk_committed_amount ?? 0));
      const { taken, voided } = await holdMoves(cfg, row.blnk_inflight_id, row.id);
      const remaining = row.amount - taken;
      const cents = move.as === "capture" ? asked ?? remaining : 0;
      if (move.as === "capture" && (voided || cents > remaining || remaining <= 0)) {
        // Another request, perhaps this same capture, may have moved the hold
        // after the card was read. Only an unchanged card makes this a refusal.
        const now = await table().select("updated_at").eq("id", authId).single();
        if (now.error) return { response: internalErrorResponse(requestId, now.error) };
        if (now.data.updated_at !== row.updated_at) continue;
        if (!voided) return exceeds(remaining);
        return { response: apiError(409, "not_held", requestId, {
          title: "Not Held", detail: "The ledger already released this hold. Reverse or expire the authorization to close it.",
        }) };
      }
      // Every write to the card changes updated_at, so if it is still what was
      // read above, no other change ran and `taken` still holds.
      const { data: mine, error: claimErr } = await table().update({
        moving_id: id, moving_as: move.as, moving_cents: cents, moving_base_cents: taken,
        moving_at: new Date().toISOString(), moving_reason: move.reason ?? null,
      }).eq("id", authId).is("moving_id", null).eq("updated_at", row.updated_at).select(MOVING_COLS).maybeSingle();
      if (claimErr) return { response: internalErrorResponse(requestId, claimErr) };
      if (!mine) continue;
      const claimed = mine as unknown as MovingRow;

      let refused = false;
      let last: string | null = null;
      try {
        last = await moveHold(cfg, row.blnk_inflight_id, move.as === "capture" ? cents : "void");
      } catch (err) {
        // A 4xx says the ledger did nothing. Anything else, or no answer, says nothing.
        refused = err instanceof BlnkError && err.status >= 400 && err.status < 500 && err.status !== 408;
        console.error(`card ${authId} ${move.as}: ${err instanceof Error ? err.message : err}`);
      }
      if (last) return { row: await record(db, claimed, { taken, voided: move.as !== "capture", last }), replayed: false };
      const end = await settle(db, cfg, claimed, refused);
      if (end.state === "done") return { row: end.row, replayed: false };
      if (end.state === "none") return { response: bankErrorResponse(requestId) };
      return { response: unanswered(requestId) };
    }
  } catch (err) {
    // The change stays saved, so the repeat finds out what the ledger did.
    if (err instanceof BlnkError) return { response: bankErrorResponse(requestId) };
    return { response: internalErrorResponse(requestId, err) };
  }
  const busy = apiError(409, "card_move_in_progress", requestId, {
    title: "Card Move In Progress",
    detail: "Another capture, reversal or expiry of this authorization is not finished. Nothing was done for this request; " +
      "repeat it shortly with the same Idempotency-Key.",
  });
  busy.headers.set("Retry-After", "5");
  return { response: busy };
}

const unanswered = (requestId: string) =>
  serviceUnavailableResponse(requestId, "The ledger has not confirmed this yet. Repeat the request with the same Idempotency-Key; it never charges twice.");
