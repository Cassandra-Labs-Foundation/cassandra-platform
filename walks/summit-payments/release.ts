// Provisional. What proves that DR-77 was held, sent once and paid for by five
// placements. Used by the scored scenario 3 (core/verifier/scenarios/s3_sweep.test.ts).
// Nothing here files a contact or a call. A person does that before the run.
import {
  type Any, api, assert, assertEq, Blocked, core, dollars, rowById, settledBalance, show,
} from "../../core/verifier/scenarios/support.ts";
import type { makeSummit } from "../summit-placements/check.ts";
import { dated, refused } from "../summit-placements/access.ts";
import { delta } from "./access.ts";

type Summit = Awaited<ReturnType<typeof makeSummit>>;
type Keys = { dan: string; lily: string };
export interface Hold { id: string; bank: string; transaction: string }
const reserve = dollars(240_000), invoice = dollars(1_200_000), total = dollars(6_000_000);
const denied = [401, 403, 404];

/** The rows of one table for this run, or a failure. Never an empty stand-in. */
async function rows(table: string, column: string, value: string): Promise<Any[]> {
  const r = await core().from(table).select("*").eq(column, value);
  assert(!r.error && r.data, `${table} read: ${r.error?.message}`);
  return r.data!;
}

// ------------------------------------------------------------------ the ledger

/** Reads the demo ledger itself. Null when this run has no key or no permission to reach it. */
export async function ledger() {
  const url = (Deno.env.get("BLNK_API_URL") ?? "").replace(/\/$/, ""), key = Deno.env.get("BLNK_API_KEY") ?? "";
  if (!url || !key) return null;
  if ((await Deno.permissions.query({ name: "net", host: new URL(url).host })).state !== "granted") return null;
  const ask = async (path: string, query?: unknown): Promise<Any> => {
    const r = await fetch(url + path, {
      method: query ? "POST" : "GET", headers: { "X-blnk-key": key, "Content-Type": "application/json" },
      body: query ? JSON.stringify(query) : undefined, signal: AbortSignal.timeout(15_000),
    });
    const answer = await r.json();
    assert(r.ok, `ledger ${path.split("/")[1]}: HTTP ${r.status}`);
    return answer;
  };
  const entry = (id: string) => ask("/transactions/" + encodeURIComponent(id));
  /** Every entry made under a hold, whatever its status. A search is a read. */
  const under = async (hold: string): Promise<Any[]> =>
    ((await ask("/search/transactions", {
      q: "*", query_by: "reference", filter_by: `parent_transaction:=${hold}`, per_page: 20,
    })).hits ?? []).map((h: Any) => h.document);
  return {
    entry, under,
    balance: (id: string) => ask("/balances/" + encodeURIComponent(id)),
    /** The one entry that paid a whole hold out. The index lags, so look again once it appears. */
    async paid(hold: string, cents: number, what: string): Promise<Any> {
      let found: Any[] = [];
      for (let i = 0, seen = 0; i < 25 && seen < 2; i++) {
        found = await under(hold);
        seen = found.length ? seen + 1 : 0;
        await new Promise((r) => setTimeout(r, seen ? 3000 : 1000));
      }
      assertEq(found.length, 1, what + ": one entry under the hold");
      const [parent, tx] = await Promise.all([entry(hold), entry(found[0].transaction_id)]);
      assertEq(tx.status, "APPLIED", what + ": paid, not given back");
      assertEq(tx.parent_transaction, hold, what + ": from this hold");
      assertEq(Number(tx.precise_amount), cents, what + ": the exact amount");
      assert(tx.currency === "USD" && tx.source === parent.source && tx.destination === parent.destination, what + ": same two balances");
      return tx;
    },
  };
}
export type Ledger = NonNullable<Awaited<ReturnType<typeof ledger>>>;

// ----------------------------------------------------------------- before release

// The registry (x-events in core/core-api.yaml) has these six codes for a wire
// stopped by a limit, or for a control someone set aside.
// wire_transfer.reservation.held is money set aside and is not one of them.
export const HELD_OR_OVERRIDDEN = [
  "wire_transfer.held", "wire_transfer.limit_exception.reviewed", "wire_transfer.limit_exception.decided",
  "control.override.invoked", "override.recorded", "override.senior_decision.recorded",
];
const ORDINARY = ["wire_transfer.submitted", "wire_transfer.reservation.held", "bsa_alert.created"];

/** Submitted directly: no limit hold, no exception, no override, and nothing this check does not know. */
export async function submittedDirectly(wire: string) {
  const events = await rows("event", "resource_id", "wire_transfer:" + wire);
  const codes = events.map((e) => e.code as string);
  const stopped = codes.filter((code) => HELD_OR_OVERRIDDEN.includes(code));
  assertEq(stopped.join(", "), "", "limit hold or override on the wire");
  const unknown = codes.filter((code) => !ORDINARY.includes(code));
  assertEq(unknown.join(", "), "", "event this check does not know");
  for (const code of ORDINARY.slice(0, 2)) assertEq(codes.filter((c) => c === code).length, 1, "one " + code);
  for (const alert of events.filter((e) => e.code === "bsa_alert.created")) {
    assertEq(alert.payload?.alert_type, "ctr_threshold", "only the ordinary large-payment alert");
  }
  assertEq(await rowById("event", "evt_" + wire + "_held"), null, "no held event under any resource");
  // An override is filed under its own record and only names the wire.
  for (const ref of [wire, "wire_transfer:" + wire]) {
    assertEq((await rows("control_override", "subject_ref", ref)).length, 0, "no control overridden for this wire");
  }
}

/**
 * Five saved holds, one per placement of this run, adding up to exactly
 * $1,200,000, and no single hold for the wire itself until it is sent. Where
 * the ledger can be read, each hold must be there, whole and still waiting.
 */
export async function savedHolds(s: Summit, runId: string, wire: string, books: Ledger | null): Promise<Hold[]> {
  const [row, funding, lines, placements] = await Promise.all([
    rowById("wire_transfer", wire), rows("wire_funding", "wire_id", wire), rows("wire_reservation", "wire_id", wire),
    rows("sweep_placement", "run_id", runId),
  ]);
  assertEq(row?.blnk_transaction_id, null, "no single hold before release");
  assertEq(funding.length, 1, "one saved funding plan");
  const f = funding[0];
  assert(f.state === "held" && f.run_id === runId && f.account_id === s.account && f.provenance === "demo" &&
    !f.payout_hold_id && !f.released_at, "set aside for this order from this sweep, nothing sent");
  assertEq(f.amount_cents, invoice, "the whole wire is funded");
  assert(f.placed_cents === invoice && f.operating_cents === 0 && f.remainder_cents === 0, "all of it from placements");
  assertEq(lines.length, invoice / reserve, "one hold per source");
  assertEq(lines.reduce((sum, l) => sum + l.amount_cents, 0), invoice, "holds add up to exactly $1,200,000");
  for (const l of lines) {
    const from = placements.find((p) => p.id === l.placement_id);
    assert(from && from.program_bank === l.program_bank && from.amount_cents === l.amount_cents, "a placement of this run");
    assert(l.run_id === runId && l.transaction_id && !l.outcome && !l.settlement_id && !l.released_at, "saved and still held");
  }
  for (const field of ["transaction_id", "placement_id", "program_bank"]) {
    assertEq(new Set(lines.map((l) => l[field])).size, lines.length, "each hold has its own " + field);
  }
  if (books) {
    const found = await Promise.all(lines.map((l) => books.entry(l.transaction_id)));
    for (const [i, tx] of found.entries()) {
      assert(tx.transaction_id === lines[i].transaction_id && tx.status === "INFLIGHT" && !tx.parent_transaction,
        "a hold in the ledger at " + lines[i].program_bank);
      assertEq(Number(tx.precise_amount), lines[i].amount_cents, "held amount in the ledger");
      assert(tx.currency === "USD" && tx.meta_data?.wire_id === wire, "held for this wire");
      // A hold keeps its status after it ends. Only an entry under it shows the end.
      assertEq((await books.under(tx.transaction_id)).length, 0, "nothing paid from it or given back");
    }
    assertEq(new Set(found.map((tx) => tx.source)).size, found.length, "a different balance behind each hold");
    assertEq(new Set(found.map((tx) => tx.destination)).size, 1, "all held for one wire balance");
  }
  return lines.map((l) => ({ id: l.id, bank: l.program_bank, transaction: l.transaction_id }));
}

// ---------------------------------------------------------------------- release

/**
 * Attach the call a person really made to Delta. Without one the core refuses
 * Lily, and this stops. A contact filed here would replace theirs, since the
 * newest one for a payee counts.
 */
export async function callDelta(s: Summit, wire: string, keys: Keys): Promise<Any> {
  const early = await api("POST", `/payments/wire/${wire}/approve`, { outcome: "approve" }, { key: keys.lily });
  assertEq(early.status, 409, "Lily cannot approve a first wire to Delta without a call");
  assertEq(early.body.type, "callback_required", "stated reason");
  const reference = Deno.env.get("SUMMIT_CALLBACK_REFERENCE");
  if (!reference) {
    throw new Blocked("no real call to Delta Research: a person must verify its number, call it, file both with operations before the run, then set SUMMIT_CALLBACK_REFERENCE. Each run needs a new call");
  }
  const filed = await rows("beneficiary_callback", "reference", reference);
  assertEq(filed.length, 1, "one filed call under this reference");
  if (/simulat|synthetic|stand-?in|not a real/i.test(`${filed[0].evidence_text} ${filed[0].performed_by}`)) {
    throw new Blocked("the filed evidence says this was not a real call");
  }
  const attach = (key: string) => api("POST", `/payments/wire/${wire}/callback`, { reference }, { key });
  for (const key of [s.c.client, s.c.bank, keys.dan, keys.lily]) refused(await attach(key), "only operations attach the call", denied);
  const r = await attach(s.c.analyst);
  assertEq(r.status, 201, `attach the call (${show(r)})`);
  assertEq(r.body.id, filed[0].id, "the call a person filed");
  const [call, order] = await Promise.all([rowById("beneficiary_callback", filed[0].id), rowById("wire_transfer", wire)]);
  assert(call?.wire_id === wire && call.reference === reference && call.outcome === "confirmed" && call.performed_by, "confirmed for this wire");
  assert(call.routing_number === delta.routing_number && call.account_number === delta.account_number, "Delta's own bank details were confirmed");
  const contact = await rowById("beneficiary_contact", call.contact_id);
  assert(contact?.name === delta.name && contact.phone, "Delta's number on file");
  assert(dated(contact.verified_at) <= dated(call.performed_at) && dated(contact.verified_at) < dated(order.created_at),
    "the number was verified before the call and before the order");
  return call;
}

/** Lily decides, then Dan sends. Neither can do the other's part and nobody else can do either. */
export async function approveAndSend(s: Summit, wire: string, keys: Keys, holds: Hold[], books: Ledger | null) {
  const act = (verb: "approve" | "confirm", key: string) =>
    api("POST", `/payments/wire/${wire}/${verb}`, verb === "approve" ? { outcome: "approve" } : {}, { key });
  const call = await callDelta(s, wire, keys);
  // Money leaves only once, so be able to prove it before it does.
  if (!books) throw new Blocked("this run cannot read the ledger, so it does not send the wire: allow BLNK_API_URL's host");

  const early = await act("confirm", keys.dan);
  assertEq(early.status, 409, "Dan cannot send before Lily approves");
  assertEq(early.body.type, "dual_control_required", "stated reason");
  const own = await act("approve", keys.dan);
  assert([403, 404, 409].includes(own.status), "Dan cannot approve his own order");
  const others = [s.dan.key, s.lily.key, s.c.client, s.c.analyst, s.c.bank];
  for (const key of others) refused(await act("approve", key), "only Lily's payment session approves", denied);
  const undecided = await rowById("payment_approval", "appr_wire_transfer_" + wire);
  assert(undecided && !undecided.approved_at && !undecided.approved_by_person, "no refused attempt approved it");

  const yes = await act("approve", keys.lily);
  assertEq(yes.status, 200, `Lily approves (${show(yes)})`);
  const approval = await rowById("payment_approval", "appr_wire_transfer_" + wire);
  assertEq(approval?.prepared_by_person, s.dan.person, "Dan prepared");
  assertEq(approval.approved_by_person, s.lily.person, "Lily approved");
  assertEq(approval.decided_by_role, "approver", "as the business's approver");
  assert(dated(call.performed_at) <= dated(approval.approved_at), "Delta confirmed before approval");
  for (const key of [keys.lily, ...others]) refused(await act("confirm", key), "only Dan's payment session sends", denied);
  assertEq((await rowById("wire_transfer", wire))?.status, "submitted", "no refused attempt sent it");
  assertEq((await rows("wire_funding", "wire_id", wire))[0]?.state, "held", "approval alone moves nothing");

  const sent = await act("confirm", keys.dan);
  assertEq(sent.status, 200, `Dan sends (${show(sent)})`);
  assertEq(sent.body.status, "completed", "wire sent");
  return await payout(s, wire, holds, books, approval);
}

/** One payment of exactly $1,200,000, told the same way by the order, its funding, the events, the books and the ledger. */
async function payout(s: Summit, wire: string, holds: Hold[], books: Ledger, approval: Any) {
  const [row, [funding], entry, events] = await Promise.all([
    rowById("wire_transfer", wire), rows("wire_funding", "wire_id", wire),
    rowById("bookkeeping_entry", "bke_" + wire + "_completed"), rows("event", "resource_id", "wire_transfer:" + wire),
  ]);
  assertEq(row?.status, "completed", "completed wire");
  assert(row.amount === invoice && row.release_amount_cents === invoice, "the whole amount");
  for (const [field, value] of Object.entries(delta)) assertEq(row.beneficiary?.[field], value, "paid to Delta's " + field);
  assertEq(row.release_person, s.dan.person, "Dan sent it");
  assert(funding.state === "sent" && funding.payout_hold_id && !funding.remainder_transaction_id, "funding used up, nothing left over");
  assert(!holds.some((h) => h.transaction === funding.payout_hold_id), "the payment is not one of the source holds");
  assertEq(entry?.amount, invoice, "amount in the books");
  const only = (code: string) => {
    const found = events.filter((e) => e.code === code);
    assertEq(found.length, 1, "one " + code);
    return found[0];
  };
  const done = only("wire_transfer.completed"), freed = only("wire_transfer.reservation.released");
  assert(done.payload.amount_cents === invoice && done.payload.held_cents === invoice &&
    done.payload.blnk_transaction_id === funding.payout_hold_id && done.payload.released_by_person === s.dan.person, "saved payment");
  assertEq(freed.payload.reason, "sent", "the holds ended because the wire was sent");
  only("wire_transfer.callback.recorded");
  assertEq(events.filter((e) => HELD_OR_OVERRIDDEN.includes(e.code)).length, 0, "released without a limit exception or override");
  assert(dated(approval.approved_at) <= dated(row.release_at) && dated(row.release_at) <= dated(funding.released_at), "approved, then sent");

  const paid = await books.paid(funding.payout_hold_id, invoice, "Delta's payment");
  assertEq((await books.balance(paid.destination)).indicator, "@FedWire", "paid out to the Fedwire settlement account");
  const sources = await Promise.all(holds.map((h) => books.entry(h.transaction)));
  assert(sources.every((tx) => tx.destination === paid.source), "paid from the balance the five holds fed");
  return { hold: funding.payout_hold_id as string, payment: paid.transaction_id as string, approved_at: approval.approved_at, sent_at: row.release_at };
}

/** Each hold from step 6 ended in one $240,000 return of its own, and nothing else was drawn from this sweep. */
export async function returned(s: Summit, runId: string, wire: string, holds: Hold[], books: Ledger) {
  const [row, lines, ledgerRows] = await Promise.all([
    rowById("wire_transfer", wire), rows("wire_reservation", "wire_id", wire), rows("sweep_ledger_entry", "run_id", runId),
  ]);
  const back = ledgerRows.filter((e) => e.direction === "debit" && e.program_bank !== null);
  assert(lines.length === 5 && back.length === 5 && ledgerRows.length === 30, "five returns beside the 25 original entries");
  for (const h of holds) {
    const l = lines.find((x) => x.id === h.id);
    assert(l?.outcome === "returned" && l.transaction_id === h.transaction && l.program_bank === h.bank && l.amount_cents === reserve,
      "the hold from step 6 became a return at " + h.bank);
    assert(dated(row.release_at) <= dated(l.released_at), "returned after Dan sent it");
    const e = back.find((x) => x.program_bank === h.bank);
    assert(e?.transaction_id === l.settlement_id && e.amount_cents === reserve && e.account_id === s.account && dated(e.posted_at),
      "posted against the original placement at " + h.bank);
  }
  const entries = await Promise.all(holds.map((h) => books.paid(h.transaction, reserve, "return from " + h.bank)));
  for (const [i, h] of holds.entries()) {
    assertEq(entries[i].transaction_id, lines.find((l) => l.id === h.id)?.settlement_id, "same return in the ledger at " + h.bank);
  }
  assertEq(new Set(entries.map((e) => e.transaction_id)).size, 5, "five separate returns");
  await settledBalance(s.c.client, s.account, reserve, "operating still holds $240,000");
  for (const key of [s.dan.key, s.c.bank]) {
    const view = await api("GET", `/accounts/${s.account}/sweep`, undefined, { key });
    assertEq(view.status, 200, "reopen the sweep");
    assert(view.body.reserved_cents === 0 && view.body.available_cents === total - invoice, "nothing still set aside");
  }
}

/**
 * The source wants the agreement to say which placements come back, "first in
 * last out or equivalent share". Five of $240,000 rule out an equal share.
 */
export function agreedOrder(view: Any, holds: Hold[], before: Set<string>) {
  assertEq(view.disclosure?.version, view.enrollment?.disclosure_version, "the terms Dan signed");
  const text = String(view.disclosure.text).replace(/\s+/g, " ");
  if (!/last[- ]in,? first[- ]out|first[- ]in,? last[- ]out|(newest|most recent(ly placed)?|last placed)( placements?)?( is| are)?( returned)? first/i.test(text)) {
    throw new Blocked("the five returns are proven, but the terms Dan signed do not say which placements come back first, so nothing shows these were the right five");
  }
  const number = (bank: string) => Number(bank.replace("program_bank_", ""));
  const last = [...before].sort((a, b) => number(b) - number(a)).slice(0, holds.length).sort();
  assertEq(holds.map((h) => h.bank).sort().join(), last.join(), "the last five placed came back, as signed");
}
