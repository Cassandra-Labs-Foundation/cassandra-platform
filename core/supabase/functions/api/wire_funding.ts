// Demo and post-pilot only. Pays a wire out of swept money.
//
// The plan and every guard live in the database (see the wire_funding
// migration). This file asks it before each step, talks to Blnk and saves
// only what Blnk reports back.
//
// Reserving places one ledger hold per source. All of them point at a balance
// that belongs to this wire alone. Nothing moves, so the customer's total is
// unchanged and what is available falls. Undoing voids the holds. Releasing
// commits them, returns any overshoot to operating, then pays the wire out.
// A release that stopped part way can be undone by the bank: what had come
// back goes to operating, the rest is voided, and nobody is paid.
//
// Recovery: every ledger reference is the wire and the source, so Blnk
// refuses a repeat. A driver holds a 60 second lease. Repeating prepare,
// cancel or confirm continues from what is saved. What nobody repeats is
// undone by the scheduled job, except a release, which waits for a person.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  type BlnkConfig, blnkReference, type BlnkTransaction, createCustomerBalance, insufficientFunds, lookupReference,
  recordOnce, settleHold,
} from "../_shared/blnk.ts";
import { GATE_RULE_SET, WIRE_FUNDING as G } from "./gate_rules.gen.ts";
import { availableCents } from "./inbound.ts";
import type { PartnerContext } from "./auth.ts";
import { serviceUnavailableResponse } from "./lib.ts";
import { type Closer, closerOf, closeWire, RELEASE_COLS, releaseOutcome } from "./wire_release.ts";
import { appliedPosting, bounded, matchesPosting, refreshOperating } from "./sweep_placements.ts";

interface Decision {
  eligible: boolean; releasing: boolean; approved: boolean; all_held: boolean;
  amount: number; operating_part: number; placed_part: number; operating_left: number; target: number; unreserved: number;
}

/** Every rule is a plain comparison. The gate check runs this same function. */
export function fundingDecision(input: Decision) {
  const rule = G.order.find((id) => G.when[id](input));
  return { fires: rule ? [rule] : [], alerts: 0, held: false, refused: !!rule, ruleSets: [GATE_RULE_SET] };
}

interface Line {
  id: string; leg: string; program_bank: string | null; amount_cents: number; attempted: boolean;
  transaction_id: string | null; outcome: string | null; settlement_id: string | null; source_ref: string;
}
interface Funding {
  wire_id: string; account_id: string; state: string; amount_cents: number; operating_cents: number;
  placed_cents: number; remainder_cents: number; undo_reason: string | null; payout_hold_id: string | null;
  remainder_transaction_id: string | null; operating_ref: string; settlement_ref: string | null; lines: Line[];
}

const EVENT = {
  held: { code: "wire_transfer.reservation.held" },
  // The database adds the second one when a person canceled the wire.
  released: { code: "wire_transfer.reservation.released", canceled: "wire_transfer.canceled" },
};
const FEDWIRE_BALANCE = "@FedWire";
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const account = (f: Funding) => ({ table: "account", id: f.account_id });

// The caller supplies the rpc's name and arguments. A failed call is thrown:
// the caller cannot know what was saved, and a repeat finds out.
async function call<T>(db: SupabaseClient, name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.schema("core").rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as T;
}

/** What whole placements could add for this wire, or null when its account has no signed sweep. */
export async function wireCapacity(db: SupabaseClient, wireId: string) {
  return await call<{ target_cents: number; placed_cents: number; own_cents: number; seen: number } | null>(
    db, "wire_capacity", { p_wire: wireId });
}

interface Reservation {
  run_id: string; status: string; outcome: string | null; operating_cents: number; remainder_cents: number;
  returned_cents: number;
  placements: { program_bank: string; name: string; run_id: string; amount_cents: number }[];
  reserved_at: string; expires_at: string; released_at: string | null;
}

/** One answer for the client's people and the bank. Null for a wire paid from operating as usual. */
export async function wireReservation(db: SupabaseClient, wireId: string) {
  return await call<Reservation | null>(db, "wire_reservation_view", { p_wire: wireId });
}

export async function fundingState(db: SupabaseClient, wireId: string): Promise<string | null> {
  const { data, error } = await db.schema("core").from("wire_funding").select("state").eq("wire_id", wireId).maybeSingle();
  if (error) throw new Error(`wire funding: ${error.message}`);
  return data?.state ?? null;
}

/** The balance a funded wire was paid from. Null when that was operating. */
export async function wirePayer(db: SupabaseClient, wireId: string): Promise<string | null> {
  return await call<string | null>(db, "wire_payer", { p_wire: wireId });
}

export type Reserved =
  | { outcome: "operating" | "held" | "busy" | "restricted" | "changed" }
  | { outcome: "insufficient"; available: number };

/**
 * Set the money aside, or say that this wire draws on operating as usual.
 * Repeating it for the same wire continues an interrupted attempt. A refusal
 * leaves nothing held. A throw may, and cancel, a repeat or the scheduled job
 * then finishes it.
 */
export async function reserveWire(
  db: SupabaseClient, config: BlnkConfig, wireId: string, operatingRef: string,
): Promise<Reserved> {
  const cfg = bounded(config);
  const lease = crypto.randomUUID();
  let plan: { outcome: string; wire_id?: string; available_cents?: number; target_cents?: number; free_cents?: number; funding?: Funding } | null = null;
  for (const wait of [0, 1000, 2000, 4000]) {
    if (wait) await pause(wait);
    const capacity = await wireCapacity(db, wireId);
    if (!capacity) return { outcome: "operating" };
    const available = await availableCents(operatingRef);
    if (available === null) throw new Error("operating balance unavailable");
    plan = await call(db, "plan_wire_funding", {
      p_wire: wireId, p_available: available, p_seen: capacity.seen, p_lease: lease,
    });
    // An earlier request for this account died. Give its money back first.
    if (plan!.outcome === "stale") await undoWire(db, config, plan!.wire_id!, "abandoned");
    else if (plan!.outcome !== "busy") break;
  }
  const { outcome, funding: f } = plan!;
  if (outcome === "operating") return { outcome };
  if (outcome === "insufficient") return { outcome, available: plan!.available_cents! };
  if (outcome === "restricted") return { outcome };
  if (outcome !== "reserve" || !f) return { outcome: "busy" };

  const refuse = async (reserved: Reserved): Promise<Reserved> => {
    await undoWire(db, config, wireId, "refused", { lease });
    return reserved;
  };
  if (!f.settlement_ref) {
    const { balance } = await createCustomerBalance(cfg, {
      coreResource: { table: "sweep_balance", id: `${f.account_id}:wire:${wireId}` }, currency: "USD",
      metaData: { nonce: crypto.randomUUID() },
    });
    f.settlement_ref = await call<string | null>(db, "link_wire_balance", {
      p_wire: wireId, p_lease: lease, p_balance: balance.balance_id,
    });
    if (!f.settlement_ref) return { outcome: "busy" };
  }
  for (const line of f.lines) {
    if (!line.transaction_id) {
      const allowed = await call<string>(db, "authorize_wire_posting", {
        p_wire: wireId, p_lease: lease, p_state: "reserving", p_line: line.id,
      });
      if (allowed === "lost") return { outcome: "busy" };
      if (allowed !== "ready") return await refuse({ outcome: "restricted" });
      let hold: BlnkTransaction;
      try {
        hold = await placeHold(cfg, f, line);
      } catch (e) {
        // Another payment got to operating first. A bank position is ours
        // alone, so there the ledger and the plan disagree and nobody guesses.
        if (line.program_bank || !insufficientFunds(e)) throw e;
        const left = await availableCents(operatingRef);
        if (left === null) throw e;
        return await refuse(left + f.placed_cents < f.amount_cents
          ? { outcome: "insufficient", available: left + f.placed_cents } : { outcome: "changed" });
      }
      await saveHold(db, f, line, hold);
    }
    if (!line.program_bank) {
      // Read with the hold in place, so a payment in between cannot take
      // operating below target while placements could still have paid.
      const left = await availableCents(operatingRef);
      if (left === null) throw new Error("operating balance unavailable");
      const unreserved = (await wireCapacity(db, wireId))?.placed_cents ?? 0;
      if (fundingDecision({
        eligible: true, releasing: false, approved: false, all_held: false, amount: f.amount_cents,
        operating_part: f.operating_cents, placed_part: f.placed_cents, operating_left: left,
        target: plan!.target_cents!, unreserved,
      }).refused) return await refuse({ outcome: "changed" });
    }
  }
  if (!await call<boolean>(db, "complete_wire_reservation", { p_wire: wireId, p_lease: lease, p_event: EVENT.held })) {
    throw new Error("reservation is not complete");
  }
  return { outcome: "held" };
}

const holdOf = (f: Funding, line: Line) => ({
  coreResource: account(f), leg: line.leg, amountCents: line.amount_cents, currency: "USD", inflight: true,
  source: line.source_ref, destination: f.settlement_ref!, description: "Demo wire reservation",
  metaData: { wire_id: f.wire_id },
});

async function placeHold(cfg: BlnkConfig, f: Funding, line: Line): Promise<BlnkTransaction> {
  const hold = await recordOnce(cfg, holdOf(f, line));
  if (hold.status !== "INFLIGHT" || hold.reference !== blnkReference(account(f), line.leg) ||
    !matchesPosting(hold, line.source_ref, f.settlement_ref!, line.amount_cents)) {
    throw new Error(`ledger hold ${hold.transaction_id} does not match ${line.leg}`);
  }
  return hold;
}

async function saveHold(db: SupabaseClient, f: Funding, line: Line, hold: BlnkTransaction) {
  if (!await call<boolean>(db, "record_wire_hold", {
    p_wire: f.wire_id, p_line: line.id, p_transaction: hold.transaction_id, p_source: hold.source,
    p_destination: hold.destination, p_amount: Number(hold.precise_amount),
  })) throw new Error(`hold for ${line.leg} was not saved`);
  line.transaction_id = hold.transaction_id;
}

type UndoReason = "canceled" | "declined" | "expired" | "refused" | "abandoned" | "interrupted";

/** `paid`: the ledger had sent the wire before its release could be undone. */
export type Undone = { outcome: "none" | "busy" | "releasing" | "paid" | "undone"; status?: string };

/**
 * Void every hold and close the wire. Works from any point before a release
 * and during a freeze, and repeats finish what an earlier one left. A release
 * that already started is undone only with the reason "interrupted", which
 * the database accepts from a bank reviewer who says why.
 */
export async function undoWire(
  db: SupabaseClient, config: BlnkConfig, wireId: string,
  reason: UndoReason, by: { lease?: string; closer?: Closer; note?: string } = {},
): Promise<Undone> {
  const lease = by.lease ?? crypto.randomUUID();
  const cfg = bounded(config);
  const payout = { table: "wire_transfer", id: wireId };
  const voidPayout = async (hold: string, cents: number) => {
    const end = await settleHold(cfg, { id: hold, reference: blnkReference(payout) }, "void");
    if (end.status === "APPLIED") return null;
    if (end.status !== "VOID" || end.parent_transaction !== hold || Number(end.precise_amount) !== cents) {
      throw new Error(`payout hold ${hold} is not voided`);
    }
    return end.transaction_id;
  };
  const begin = (payoutVoid: string | null) =>
    call<{ outcome: Exclude<Undone["outcome"], "paid"> | "undo" | "payout"; status?: string; funding?: Funding }>(
      db, "begin_wire_undo", {
        p_wire: wireId, p_reason: reason, p_lease: lease, p_actor: by.closer?.token ?? null, p_note: by.note ?? null,
        p_payout_void: payoutVoid, p_closer: by.closer ?? null,
      });
  let begun = await begin(null);
  if (begun.outcome === "payout") {
    // Its commit may be on the way. The ledger settles that: it either voids
    // the hold, and then it can never pay, or says that it has paid.
    const ended = await voidPayout(begun.funding!.payout_hold_id!, begun.funding!.amount_cents);
    if (!ended) return { outcome: "paid" };
    begun = await begin(ended);
  }
  if (begun.outcome === "payout") throw new Error("payout hold is still open");
  if (begun.outcome !== "undo") return { outcome: begun.outcome, status: begun.status };
  const f = begun.funding!;
  const interrupted = f.undo_reason === "interrupted";
  if (!f.payout_hold_id) {
    // A hold on the wire's own reference that nobody saved: the release placed
    // it, or an earlier request took it from operating and its answer was
    // lost. It can no longer be paid, and it must not outlive the wire.
    const unsaved = await lookupReference(cfg, blnkReference(payout));
    if (unsaved && !await voidPayout(unsaved.transaction_id, f.amount_cents)) {
      throw new Error(`unsaved hold ${unsaved.transaction_id} was paid`);
    }
  }
  for (const line of f.lines) {
    if (line.outcome) continue;
    const reference = blnkReference(account(f), line.leg);
    let hold = line.transaction_id;
    if (!hold && line.attempted) {
      // The request may have reached Blnk without an answer. Own its
      // reference before calling this source free, so nothing lands later.
      try {
        hold = ((await lookupReference(cfg, reference)) ?? await placeHold(cfg, f, line)).transaction_id;
      } catch (e) {
        if (!insufficientFunds(e)) throw e; // Blnk recorded nothing.
      }
    }
    let end: BlnkTransaction | null = null;
    if (hold) {
      end = await settleHold(cfg, { id: hold, reference }, "void");
      if (interrupted && end.status === "APPLIED") {
        // It had come back, and only the record was missing.
        await saveReturn(db, f, line, end);
        continue;
      }
      if (end.status !== "VOID") throw new Error(`hold ${hold} was already ${end.status}`);
    }
    if (!await call<boolean>(db, "record_wire_void", {
      p_wire: wireId, p_line: line.id, p_lease: lease, p_hold: hold, p_void: end?.transaction_id ?? null,
    })) throw new Error(`release of ${line.leg} was not saved`);
    line.outcome = "voided";
  }
  if (interrupted) await refundReturned(db, cfg, f);
  const status = await call<string | null>(db, "finish_wire_undo", { p_wire: wireId, p_lease: lease, p_event: EVENT.released });
  if (!status) throw new Error("reservation is not released");
  return { outcome: "undone", status };
}

/** Everything that had come back leaves the wire's own balance for operating, once. */
async function refundReturned(db: SupabaseClient, cfg: BlnkConfig, f: Funding): Promise<void> {
  const back = f.lines.filter((line) => line.outcome === "returned");
  if (!back.length) return;
  // The release may have posted the overshoot already, under this reference.
  const overshoot = back.length === f.lines.length ? f.remainder_cents : 0;
  if (overshoot && !f.remainder_transaction_id) await returnRemainder(db, cfg, f);
  const cents = back.reduce((sum, line) => sum + line.amount_cents, 0) - overshoot;
  const posted = await recordOnce(cfg, {
    coreResource: account(f), leg: `${f.wire_id}:refund`, amountCents: cents, currency: "USD",
    source: f.settlement_ref!, destination: f.operating_ref, description: "Demo wire release undone by the bank",
    metaData: { wire_id: f.wire_id },
  });
  const refund = await appliedPosting(cfg, posted.transaction_id);
  if (!matchesPosting(refund, f.settlement_ref!, f.operating_ref, cents)) {
    throw new Error(`ledger posting ${refund.transaction_id} does not match the refund`);
  }
  if (!await call<boolean>(db, "record_wire_refund", {
    p_wire: f.wire_id, p_transaction: refund.transaction_id, p_source: refund.source, p_destination: refund.destination,
    p_amount: Number(refund.precise_amount),
  })) throw new Error(`refund for ${f.wire_id} was not saved`);
  await refreshOperating(db, f.account_id, f.operating_ref);
}

/** Save a source's return, once the ledger shows its hold committed into the wire's own balance. */
async function saveReturn(db: SupabaseClient, f: Funding, line: Line, back: BlnkTransaction): Promise<void> {
  if (back.status !== "APPLIED" || back.parent_transaction !== line.transaction_id ||
    !matchesPosting(back, line.source_ref, f.settlement_ref!, line.amount_cents)) {
    throw new Error(`ledger return ${back.transaction_id} does not match ${line.leg}`);
  }
  if (!await call<boolean>(db, "record_wire_return", {
    p_wire: f.wire_id, p_line: line.id, p_hold: line.transaction_id, p_return: back.transaction_id,
    p_source: back.source, p_destination: back.destination, p_amount: Number(back.precise_amount),
  })) throw new Error(`return for ${line.leg} was not saved`);
  line.outcome = "returned";
}

async function saveLeg(db: SupabaseClient, wireId: string, leg: "remainder" | "payout", id: string): Promise<void> {
  if (!await call<boolean>(db, "record_wire_leg", { p_wire: wireId, p_leg: leg, p_transaction: id })) {
    throw new Error(`${leg} for ${wireId} was not saved`);
  }
}

/** What whole placements brought back above the wire amount goes to operating. */
async function returnRemainder(db: SupabaseClient, cfg: BlnkConfig, f: Funding): Promise<void> {
  const posted = await recordOnce(cfg, {
    coreResource: account(f), leg: `${f.wire_id}:remainder`, amountCents: f.remainder_cents, currency: "USD",
    source: f.settlement_ref!, destination: f.operating_ref, description: "Demo placement money above the wire amount",
    metaData: { wire_id: f.wire_id },
  });
  const rest = await appliedPosting(cfg, posted.transaction_id);
  if (!matchesPosting(rest, f.settlement_ref!, f.operating_ref, f.remainder_cents)) {
    throw new Error(`ledger posting ${rest.transaction_id} does not match the remainder`);
  }
  await saveLeg(db, f.wire_id, "remainder", rest.transaction_id);
}

export type Released =
  | { outcome: "sent"; holdId: string }
  | { outcome: "done" | "none" | "denied" | "lost" | "unapproved" | "expired" | "busy" | "restricted" };

/**
 * Return every placement, then pay the wire. The caller saves the evidence
 * and calls finishRelease. Anything thrown leaves the money in one of the
 * customer's own balances, and repeating confirm goes on from there.
 */
export async function releaseWire(
  db: SupabaseClient, config: BlnkConfig, wireId: string, session: string, description: string,
): Promise<Released> {
  const cfg = bounded(config);
  const lease = crypto.randomUUID();
  const begun = await call<{ outcome: string; funding?: Funding }>(db, "begin_wire_release", {
    p_session: session, p_wire: wireId, p_lease: lease,
  });
  const f = begun.funding;
  // Another request finished it first.
  if (begun.outcome === "sent") return { outcome: "done" };
  if (!f) return { outcome: begun.outcome as "none" };
  const decision = fundingDecision({
    eligible: begun.outcome !== "restricted", releasing: true, approved: begun.outcome !== "unapproved",
    all_held: f.lines.every((l) => !!l.transaction_id), amount: f.amount_cents, operating_part: f.operating_cents,
    placed_part: f.placed_cents, operating_left: 0, target: 0, unreserved: 0,
  });
  if (begun.outcome !== "release") return { outcome: begun.outcome as "restricted" };
  if (decision.refused) throw new Error(`release refused by ${decision.fires[0]}`);

  const settlement = f.settlement_ref!;
  const authorize = () => call<string>(db, "authorize_wire_posting", {
    p_wire: wireId, p_lease: lease, p_state: "releasing", p_line: null,
  });
  const stopped = (outcome: string): Released => ({ outcome: outcome === "restricted" ? outcome : "busy" });
  for (const line of f.lines) {
    if (line.outcome) continue;
    const allowed = await authorize();
    if (allowed !== "ready") return stopped(allowed);
    const reference = blnkReference(account(f), line.leg);
    const back = await settleHold(cfg, { id: line.transaction_id!, reference }, "commit");
    await saveReturn(db, f, line, back);
  }
  if (f.remainder_cents && !f.remainder_transaction_id) {
    const allowed = await authorize();
    if (allowed !== "ready") return stopped(allowed);
    await returnRemainder(db, cfg, f);
  }
  const allowed = await authorize();
  if (allowed !== "ready") return stopped(allowed);
  const payout = { table: "wire_transfer", id: wireId };
  let holdId = f.payout_hold_id;
  if (!holdId) {
    const hold = await recordOnce(cfg, {
      coreResource: payout, amountCents: f.amount_cents, currency: "USD", inflight: true,
      source: settlement, destination: FEDWIRE_BALANCE, description,
    });
    if (hold.status !== "INFLIGHT" || !matchesPosting(hold, settlement, hold.destination, f.amount_cents)) {
      throw new Error(`ledger hold ${hold.transaction_id} does not match the wire`);
    }
    holdId = hold.transaction_id;
    await saveLeg(db, wireId, "payout", holdId);
  }
  const sent = await settleHold(cfg, { id: holdId, reference: blnkReference(payout) }, "commit");
  if (sent.status !== "APPLIED" || sent.parent_transaction !== holdId ||
    !matchesPosting(sent, settlement, sent.destination, f.amount_cents)) {
    throw new Error(`ledger posting ${sent.transaction_id} does not match the wire`);
  }
  if (f.operating_cents || f.remainder_cents) await refreshOperating(db, f.account_id, f.operating_ref);
  return { outcome: "sent", holdId };
}

export async function finishRelease(db: SupabaseClient, wireId: string): Promise<void> {
  if (!await call<boolean>(db, "finish_wire_release", { p_wire: wireId, p_event: EVENT.released })) {
    throw new Error("release is not complete");
  }
}

/**
 * For the scheduled job: undo reservations that expired, were declined or
 * were left half done, and finish an undo the bank began. A release that
 * stopped part way waits for the administrator to send it or the bank to undo
 * it, because only a person may decide that.
 */
export async function sweepWireFundings(
  db: SupabaseClient, cfg: BlnkConfig, onError: (id: string, error: unknown) => void,
): Promise<number> {
  const due = await call<{ wire_id: string; reason: UndoReason }[]>(db, "lapsed_wire_fundings", { p_limit: 5 });
  let undone = 0;
  for (const { wire_id, reason } of due) {
    try {
      if ((await undoWire(db, cfg, wire_id, reason)).outcome === "undone") undone++;
    } catch (e) {
      onError(wire_id, e);
    }
  }
  return undone;
}

/**
 * An approver's decline ends the wire, so its money goes back at once. The
 * decision is already saved: a failure here is finished by repeating the
 * decline, by a cancel or, for placements, by the scheduled job.
 */
export async function releaseDeclinedWire(
  db: SupabaseClient, cfg: BlnkConfig, wireId: string, requestId: string, ctx: PartnerContext,
): Promise<Response | null> {
  try {
    if (await fundingState(db, wireId)) {
      const undone = await undoWire(db, cfg, wireId, "declined", { closer: closerOf(ctx) });
      if (undone.outcome === "undone") return null;
      throw new Error(undone.outcome);
    }
    const { data: wire, error } = await db.schema("core").from("wire_transfer")
      .select(`id, amount, status, originator, blnk_transaction_id, ${RELEASE_COLS}`).eq("id", wireId).single();
    if (error) throw new Error(error.message);
    if (wire.status !== "submitted" || !wire.blnk_transaction_id) return null;
    // A cancel already under way gives the money back too.
    const as = wire.closing_as === "canceled" ? "canceled" : "rejected";
    const refused = await closeWire(db, cfg, wire, as, requestId, ctx, await releaseOutcome(db, cfg, wire));
    if (refused) throw new Error(`not closed: ${refused.status}`);
    return null;
  } catch (err) {
    console.error(`[${requestId}] declined wire ${wireId} not released: ${err instanceof Error ? err.message : String(err)}`);
    return serviceUnavailableResponse(requestId, "The decline is saved, but its money is still held. Send the decline again after a minute.");
  }
}
