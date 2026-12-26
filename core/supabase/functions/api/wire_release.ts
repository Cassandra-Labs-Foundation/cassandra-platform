// Sending or closing a wire, once. Both are decisions saved on the wire
// before the ledger is asked, and the database lets only one of them be taken
// (20261226029000_wire_release_every_wire). The final status then records it.
//
// If an answer is lost, the decision says who sent how much from which hold,
// and the ledger says what happened, so a repeat finishes the record. It never
// pays again. The ledger refuses a second full payment of a hold, but accepts
// a second partial one, so a partial release is sent once: a repeat voids the
// hold instead, and what comes back shows whether the first one was paid.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  type BlnkConfig, type BlnkTransaction, getTransaction, lookupReference, searchTransactions, settleHold, voidRemainder,
} from "../_shared/blnk.ts";
import type { PartnerContext } from "./auth.ts";
import { apiError, internalErrorResponse, serviceUnavailableResponse } from "./lib.ts";
import { recordMovementArtifacts } from "./transfers.ts";
import { provenanceFor } from "./bsa.ts";

/** What every step here reads from a wire. */
export const RELEASE_COLS = "release_by, release_person, release_amount_cents, release_hold_id, release_pending, closing_as";

export interface ReleaseRow {
  id: string;
  amount: number;
  status: string;
  originator?: { account_id?: string } | null;
  blnk_transaction_id: string | null;
  release_by?: string | null;
  release_person?: string | null;
  release_amount_cents?: number | null;
  release_hold_id?: string | null;
  release_pending?: boolean | null;
  closing_as?: string | null;
}

/**
 * What the ledger did with a wire's hold. `none`: nothing yet. `unclear`: it
 * cannot be told, so neither send nor close. `cents` is what was paid.
 */
export interface ReleaseOutcome {
  state: "none" | "paid" | "voided" | "unclear";
  hold: string | null;
  cents: number;
}

/** Who stops a wire. Answers show only the party. */
export interface Closer {
  party: "bank" | "operations" | "partner" | "client";
  token: string;
  person?: string;
  role?: string;
}

export function closerOf(ctx: PartnerContext): Closer {
  if (ctx.client) {
    return { party: "client", token: ctx.tokenId, person: ctx.client.person_entity_id, role: ctx.client.role };
  }
  return {
    party: ctx.actorType === "cu_admin" ? "bank" : ctx.actorType === "pynthia_ops" ? "operations" : "partner",
    token: ctx.tokenId,
  };
}

/** What a partner or client wrote. The bank's and operations' own words are never copied here. */
export const customerWords = (ctx: PartnerContext, words: string | undefined): string | null =>
  words && ["partner", "client"].includes(closerOf(ctx).party) ? words : null;

/** The columns that say who stopped a wire and why. Saved together, once, with the decision. */
export const closing = (ctx: PartnerContext, reason: string | undefined) => ({
  closer: closerOf(ctx), return_reason: reason ?? null, customer_reason: customerWords(ctx, reason),
});

/** The canceled event, from the saved decision. Written before the wire closes, so a repeat after a crash still writes it. */
export async function recordCanceled(db: SupabaseClient, wireId: string, ctx: PartnerContext): Promise<void> {
  const { error } = await db.schema("core").rpc("record_wire_canceled", {
    p_wire: wireId, p_event: { code: "wire_transfer.canceled", provenance: provenanceFor("core", ctx) },
  });
  if (error) throw new Error(`canceled event: ${error.message}`);
}

const CENTS = (t: BlnkTransaction) => Number(t.precise_amount);
const holdReference = (id: string) => `wire_transfer:${id}`;

/** A void gives back only what was not paid, so this one shows that exactly the claimed part was. */
const provesPart = (end: BlnkTransaction, wire: ReleaseRow, cents: number) =>
  end.status === "VOID" && cents > 0 && cents < wire.amount && CENTS(end) === wire.amount - cents;

/**
 * Read it from the ledger itself where possible. The search index can lag, and
 * the webhook replaces the row's transaction id with the payment's or the
 * void's, which is then the quickest proof there is.
 */
export async function releaseOutcome(
  db: SupabaseClient, cfg: BlnkConfig, wire: ReleaseRow,
): Promise<ReleaseOutcome> {
  const known = wire.release_hold_id ?? wire.blnk_transaction_id;
  // A wire held at program banks has no hold of its own until it is paid.
  if (!known) return { state: "none", hold: null, cents: 0 };
  const reference = holdReference(wire.id);
  const saved = await getTransaction(cfg, known);
  const parent = saved.parent_transaction ? await getTransaction(cfg, String(saved.parent_transaction)) : saved;
  const hold = parent.transaction_id;
  const unclear = (why: string): ReleaseOutcome => {
    console.error(`wire ${wire.id}: ledger outcome unclear, ${why}`);
    return { state: "unclear", hold, cents: 0 };
  };
  if (parent.reference !== reference || parent.status !== "INFLIGHT" || CENTS(parent) !== wire.amount) {
    return unclear(`${hold} is not its hold`);
  }
  const latest = wire.blnk_transaction_id;
  const [mirrored, commit, voided, indexed] = await Promise.all([
    latest && latest !== hold && latest !== saved.transaction_id ? getTransaction(cfg, latest) : null,
    lookupReference(cfg, `${reference}:commit`),
    lookupReference(cfg, `${reference}:void`),
    searchTransactions(cfg, { q: "*", queryBy: "reference", filterBy: `parent_transaction:=${hold}`, perPage: 5 }),
  ]);
  const children = new Map([saved, mirrored, commit, voided, ...indexed]
    .filter((t): t is BlnkTransaction => t?.parent_transaction === hold)
    .map((t) => [t.transaction_id, t]));
  const applied = [...children.values()].filter((t) => t.status === "APPLIED");
  const ended = [...children.values()].filter((t) => t.status === "VOID");
  if (applied.length > 1) return unclear("the hold was paid more than once");
  const claimed = wire.release_by ? Number(wire.release_amount_cents) : 0;
  // The payment may not be visible yet when the void of the rest already is.
  const rest = applied.length === 0 && ended.length === 1 && provesPart(ended[0], wire, claimed);
  if (applied.length === 1 || rest) {
    const proof = await getTransaction(cfg, (rest ? ended : applied)[0].transaction_id);
    const { data: funded, error } = await db.schema("core").rpc("wire_payer", { p_wire: wire.id });
    if (error) throw new Error(`wire payer: ${error.message}`);
    let payer = funded as string | null;
    if (!payer) {
      const account = await db.schema("core").from("account").select("blnk_balance_id")
        .eq("id", wire.originator?.account_id ?? "").maybeSingle();
      if (account.error) throw new Error(`account lookup: ${account.error.message}`);
      payer = account.data?.blnk_balance_id ?? null;
    }
    const cents = rest ? wire.amount - CENTS(proof) : CENTS(proof);
    if (!payer || proof.source !== payer || proof.source !== parent.source || proof.destination !== parent.destination ||
      !Number.isSafeInteger(cents) || cents < 1 || cents > wire.amount ||
      wire.release_by && cents !== claimed) return unclear(`${proof.transaction_id} does not match the release`);
    return { state: "paid", hold, cents };
  }
  // A void for less than the hold means part of it was paid. If that is not
  // the claimed part, nobody can say what was sent.
  if (ended.length) {
    return ended.every((t) => CENTS(t) === wire.amount) ? { state: "voided", hold, cents: 0 } : unclear("part of the hold is missing");
  }
  if (children.size || latest && latest !== hold) return unclear("its transaction id is not a known result");
  return { state: "none", hold, cents: 0 };
}

export function releaseInProgress(requestId: string): Response {
  return apiError(409, "release_in_progress", requestId, {
    title: "Release In Progress",
    detail: "This wire is already being sent. Read it again shortly; if it is still submitted, repeat the request.",
  });
}

const awaiting = (requestId: string) =>
  serviceUnavailableResponse(requestId, "Awaiting reconciliation of the released wire.");

function refused(error: { code?: string; message: string }, requestId: string): Response {
  if (error.code === "P4003") return apiError(403, error.message, requestId);
  if (error.code === "P4009") {
    if (error.message === "release_in_progress") return releaseInProgress(requestId);
    if (error.message === "release_amount_is_final") {
      return apiError(409, error.message, requestId, {
        title: "Release Amount Is Final",
        detail: "An earlier confirm of this wire named another amount. Repeat that amount, or cancel the wire.",
      });
    }
    return apiError(409, error.message, requestId, error.message === "wire_closing"
      ? { title: "Wire Closing", detail: "This wire is being canceled or rejected. Repeat that request to finish it." } : undefined);
  }
  return internalErrorResponse(requestId, error);
}

/** Null when the hold may be given back. A wire that was paid, or may have been, may not. */
export function voidRefused(outcome: ReleaseOutcome, wire: ReleaseRow, requestId: string): Response | null {
  if (outcome.state === "paid") {
    return apiError(409, "already_released", requestId, {
      title: "Already Released", detail: "The ledger already sent this wire. Confirm it to finish its record.",
    });
  }
  if (wire.release_pending) return releaseInProgress(requestId);
  return outcome.state === "unclear" ? awaiting(requestId) : null;
}

/**
 * Take the release decision. The database checks the approval, the payee and,
 * on a client's wire, the live administrator. A partial release is claimed
 * once: `settlePartRelease` finishes one that was already claimed.
 */
export async function claimRelease(
  db: SupabaseClient, wireId: string, amountCents: number, part: boolean, requestId: string, ctx: PartnerContext,
): Promise<Response | null> {
  let claim = db.schema("core").from("wire_transfer")
    .update({ release_by: ctx.tokenId, release_amount_cents: amountCents, release_at: new Date().toISOString() })
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).eq("status", "submitted");
  if (part) claim = claim.is("release_by", null);
  const { data, error } = await claim.select("id").maybeSingle();
  if (error) return refused(error, requestId);
  if (data) return null;
  // The wire left `submitted` after this request read it. Say how it ended: a
  // cancel or rejection that finished first means that nothing is being sent.
  const now = await db.schema("core").from("wire_transfer").select("status")
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).single();
  if (now.error) return internalErrorResponse(requestId, now.error);
  if (now.data.status === "canceled" || now.data.status === "rejected") {
    return apiError(409, "invalid_state", requestId, {
      title: "Invalid State", detail: `wire_transfer ${wireId} is ${now.data.status}`,
    });
  }
  return releaseInProgress(requestId);
}

/** Pay a claimed release from its hold. Null when the ledger shows exactly that payment. */
export async function payRelease(
  cfg: BlnkConfig, wire: ReleaseRow, hold: string, cents: number, requestId: string,
): Promise<Response | null> {
  const paid = await settleHold(cfg, { id: hold, reference: holdReference(wire.id) }, "commit",
    cents < wire.amount ? cents : undefined);
  if (paid.status === "VOID" && CENTS(paid) === wire.amount) {
    return apiError(409, "not_held", requestId, { title: "Not Held", detail: "The hold was released. Cancel this wire." });
  }
  return paid.status === "APPLIED" && paid.parent_transaction === hold && CENTS(paid) === cents ? null : awaiting(requestId);
}

/**
 * Settle a partial release that was claimed earlier and whose payment is not
 * visible. Sending it again could pay twice, so the hold is voided: nothing can
 * be paid from it after that, and what came back says what was. Null when the
 * claimed amount was sent, so its record can be finished.
 */
export async function settlePartRelease(
  cfg: BlnkConfig, wire: ReleaseRow, hold: string, cents: number, requestId: string,
): Promise<Response | null> {
  // A closing wire voids its own hold, and another amount was never claimed.
  if (wire.closing_as) return refused({ code: "P4009", message: "wire_closing" }, requestId);
  if (cents !== wire.release_amount_cents) return refused({ code: "P4009", message: "release_amount_is_final" }, requestId);
  const end = await settleHold(cfg, { id: hold, reference: holdReference(wire.id) }, "void");
  if (end.parent_transaction !== hold) return awaiting(requestId);
  if (provesPart(end, wire, cents) || end.status === "APPLIED" && CENTS(end) === cents) return null;
  if (end.status === "VOID" && CENTS(end) === wire.amount) {
    return apiError(409, "not_held", requestId, {
      title: "Not Held",
      detail: "The earlier confirm never sent this wire, and its hold is now released. Cancel this wire and prepare a new one.",
    });
  }
  return awaiting(requestId);
}

/**
 * Finish the record of a release the ledger has paid: give back what a partial
 * release left on hold, save the evidence, then complete the wire. Every part
 * can be repeated, so it runs again after any failure, by any request.
 */
export async function recordRelease(
  db: SupabaseClient, cfg: BlnkConfig, wire: ReleaseRow, hold: string, ctx: PartnerContext,
  complete: () => Promise<void> = () => completeWire(db, wire.id),
): Promise<void> {
  // Who and how much come from the claim, not from whoever finishes the record.
  const { data: claim, error } = await db.schema("core").from("wire_transfer")
    .select("release_by, release_person, release_amount_cents").eq("id", wire.id).single();
  if (error) throw new Error(`release claim: ${error.message}`);
  const cents = Number(claim.release_amount_cents);
  if (!claim.release_by || !cents) throw new Error(`wire ${wire.id} has no release claim`);
  if (cents < wire.amount) {
    // Blnk keeps the rest of a partly paid hold set aside until it is voided.
    // The payment is final either way, and the conservation sweep reports what
    // stays held, so this does not stop the record.
    await voidRemainder(cfg, { id: hold, reference: holdReference(wire.id) })
      .catch((err) => console.error(`remainder release failed for wire ${wire.id}: ${err}`));
  }
  await recordMovementArtifacts(db, {
    bkeId: `bke_${wire.id}_completed`,
    evtId: `evt_${wire.id}_completed`,
    code: "wire_transfer.completed",
    resourceType: "wire_transfer",
    resourceId: wire.id,
    amountCents: cents,
    accountId: wire.originator?.account_id ?? null,
    payload: {
      amount_cents: cents,
      held_cents: wire.amount,
      blnk_transaction_id: hold,
      released_by: claim.release_by,
      ...(claim.release_person ? { released_by_person: claim.release_person } : {}),
      ...(claim.release_by === ctx.tokenId ? {} : { recorded_by: ctx.tokenId }),
    },
  });
  await complete();
}

async function completeWire(db: SupabaseClient, id: string): Promise<void> {
  const table = () => db.schema("core").from("wire_transfer");
  // A cancel that lost to the payment left its decision. The wire was sent, so nobody stopped it.
  const { data, error } = await table().update({
    status: "completed", synced_at: new Date().toISOString(), closer: null, return_reason: null, customer_reason: null,
  })
    .eq("id", id).eq("status", "submitted").select("id").maybeSingle();
  if (error) throw new Error(`complete wire: ${error.message}`);
  if (data) return;
  // Another request may have finished the same record.
  const now = await table().select("status").eq("id", id).single();
  if (now.data?.status !== "completed") throw new Error(`wire ${id} is ${now.data?.status ?? "unreadable"} after its release`);
}

/**
 * Give a wire's hold back and close it as canceled or rejected. The decision
 * is saved first, and from then on no release can start. Null when it is
 * closed; a repeat finishes what an earlier one left.
 */
export async function closeWire(
  db: SupabaseClient, cfg: BlnkConfig, wire: ReleaseRow, as: "canceled" | "rejected", requestId: string, ctx: PartnerContext,
  outcome: ReleaseOutcome, reason?: string,
): Promise<Response | null> {
  const stop = voidRefused(outcome, wire, requestId);
  if (stop) return stop;
  const table = () => db.schema("core").from("wire_transfer");
  const changed = (status: unknown) => apiError(409, "invalid_state", requestId, {
    title: "Invalid State", detail: `wire_transfer ${wire.id} is ${status}`,
  });
  let decided = wire.closing_as ?? null;
  let fresh = false;
  if (!decided) {
    const { data, error } = await table()
      .update({ closing_as: as, closing_by: ctx.tokenId, closing_at: new Date().toISOString(), ...closing(ctx, reason) })
      .eq("id", wire.id).eq("status", "submitted").is("closing_as", null).select("closing_as").maybeSingle();
    if (error) return refused(error, requestId);
    if (data) {
      decided = as;
      fresh = true;
    }
    else {
      const now = await table().select("status, closing_as").eq("id", wire.id).single();
      if (now.error) return internalErrorResponse(requestId, now.error);
      if (now.data.status === as) return null;
      if (now.data.status !== "submitted") return changed(now.data.status);
      decided = now.data.closing_as;
    }
  }
  if (decided !== as) return refused({ code: "P4009", message: "wire_closing" }, requestId);
  if (outcome.state !== "voided") {
    const end = await settleHold(cfg, { id: outcome.hold!, reference: holdReference(wire.id) }, "void");
    // An earlier release got there first. Its claim stands, so confirm finishes it.
    if (end.status === "APPLIED" || wire.release_by && provesPart(end, wire, Number(wire.release_amount_cents))) return voidRefused({ ...outcome, state: "paid" }, wire, requestId);
    if (end.status !== "VOID" || CENTS(end) !== wire.amount) return awaiting(requestId);
  }
  // A decision taken before these columns existed has no author yet.
  if (!fresh) {
    const named = await table().update(closing(ctx, reason)).eq("id", wire.id).eq("status", "submitted").is("closer", null);
    if (named.error) return internalErrorResponse(requestId, named.error);
  }
  if (as === "canceled") await recordCanceled(db, wire.id, ctx);
  const { data, error } = await table().update({ status: as, synced_at: new Date().toISOString() })
    .eq("id", wire.id).eq("status", "submitted").select("id").maybeSingle();
  if (error) return refused(error, requestId);
  if (data) return null;
  const now = await table().select("status").eq("id", wire.id).single();
  if (now.error) return internalErrorResponse(requestId, now.error);
  return now.data.status === as ? null : changed(now.data.status);
}
