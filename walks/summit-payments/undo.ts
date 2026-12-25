// Provisional. See walk.md, step 9. The account is frozen while DR-77 waits,
// or after its release has started. The bank stops the wire: nobody is paid,
// and all of the money is Summit's to use again once the freeze ends.
//
// The second flow approves and starts a real release in the demo ledger. It
// needs a call a person really made to Delta (SUMMIT_CALLBACK_REFERENCE), like
// the scored scenario 3, and never invents one.
import { flow } from "../../core/verifier/flows/helpers.ts";
import {
  actor, type Any, api, assert, assertEq, Blocked, core, dollars, eventCodes, rowById, show,
} from "../../core/verifier/scenarios/support.ts";
import { dated, demo, refused } from "../summit-placements/access.ts";
import { exclude, makeSummit, placeOnce, signed } from "../summit-placements/check.ts";
import { paymentAccess } from "./access.ts";
import { closeOrders, prepare } from "./check.ts";
import { callDelta } from "./release.ts";

type Summit = Awaited<ReturnType<typeof makeSummit>>;
type Keys = { dan: string; lily: string };
const total = dollars(6_000_000), target = dollars(240_000), invoice = dollars(1_200_000);
const denied = [401, 403, 404];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A fraud hold on Summit's account only, placed and lifted by the bank's counsel. */
async function freezer(s: Summit) {
  const counsel = await actor("cu_admin", ["bsa_counsel"]);
  return {
    async place() {
      const r = await api("POST", "/resolution/freezes", {
        account_ref: s.account, authority: "fraud_hold", order_reference: "E2E-Summit-undo-" + s.run,
      }, { key: counsel });
      assertEq(r.status, 201, "bank places a fraud hold on Summit's account");
    },
    async lift() {
      const { data, error } = await core().from("account_freeze").select("id").eq("account_ref", s.account).is("released_at", null);
      assert(!error && data, "read freezes on Summit's account only");
      for (const { id } of data!) {
        const r = await api("POST", "/resolution/freezes/" + encodeURIComponent(id) + "/release",
          { release_reference: "E2E Summit undo release " + s.run }, { key: counsel });
        assertEq(r.status, 200, "release Summit's freeze");
      }
    },
  };
}

async function saved(wire: string) {
  const [row, funding, lines] = await Promise.all([
    rowById("wire_transfer", wire), core().from("wire_funding").select("*").eq("wire_id", wire).single(),
    core().from("wire_reservation").select("*").eq("wire_id", wire),
  ]);
  assert(!funding.error && !lines.error && lines.data, "saved funding of DR-77");
  return { row, funding: funding.data as Any, lines: lines.data as Any[] };
}

const cancel = (wire: string, key: string, body: Any) => api("POST", "/payments/wire/" + wire + "/cancel", body, { key });

/** Closed by the bank, with its reason, and nobody was paid. `back` is what had left the sources before that. */
async function stopped(s: Summit, wire: string, reason: string, back: number, outcome: string) {
  const { row, funding, lines } = await saved(wire);
  assertEq(row.status, "canceled", "wire closed as canceled");
  assertEq(row.return_reason, reason, "the bank's reason is on the wire");
  assertEq((await rowById("api_token", row.closing_by))?.actor_type, "cu_admin", "and which bank reviewer closed it");
  assertEq(funding.state, "undone", "nothing left set aside");
  assertEq(funding.undo_reason, outcome, "why the money went back");
  assertEq(funding.refund_cents ?? 0, back, "what had come back went to operating");
  assert(lines.every((l) => l.settlement_id && dated(l.released_at)), "every source ended");
  assertEq(lines.filter((l) => l.outcome === "returned").reduce((sum, l) => sum + l.amount_cents, 0), back, "returned sources");
  const [view, order, partner, codes, paid] = await Promise.all([
    api("GET", "/accounts/" + s.account + "/sweep", undefined, { key: s.c.bank }),
    api("GET", "/wire-transfers/" + wire, undefined, { key: s.c.bank }),
    api("GET", "/wire-transfers/" + wire, undefined, { key: s.c.client }),
    eventCodes("wire_transfer:" + wire), rowById("bookkeeping_entry", "bke_" + wire + "_completed"),
  ]);
  assertEq(view.body.total_balance_cents, total, "Summit still owns $6,000,000");
  assertEq(view.body.operating_balance_cents, target + back, "operating holds its target and what came back");
  assertEq(view.body.sweep_balance_cents, total - target - back, "the rest never left its program bank");
  assert(view.body.reserved_cents === 0 && view.body.available_cents === total, "nothing reserved, all of it available");
  assertEq(order.body.reservation?.status, "released", "the bank reads the sources as released");
  assertEq(order.body.reservation.outcome, outcome, "and why");
  assertEq(order.body.return_reason, reason, "the bank reads its own reason");
  assertEq(partner.body.closed_by_party, "bank", "the partner reads that the bank stopped it");
  assert(!JSON.stringify(partner.body).includes(reason), "but not what the bank wrote");
  assertEq(paid, null, "nothing paid");
  assert(codes.includes("wire_transfer.canceled") && !codes.includes("wire_transfer.completed"), "canceled, never sent");
  assertEq(codes.filter((c) => c === "wire_transfer.reservation.released").length, 1, "released once");
}

/** One funded, swept Summit with DR-77 prepared, a freeze that is always lifted and no order left open. */
async function withOrder(what: string, act: (s: Summit, keys: Keys, wire: string, freeze: Awaited<ReturnType<typeof freezer>>) => Promise<void>) {
  const started = Date.now();
  const s = await makeSummit();
  let freeze: Awaited<ReturnType<typeof freezer>> | undefined;
  try {
    await exclude(s, await signed(s));
    const [placed, granted, hold] = await Promise.allSettled([placeOnce(s), paymentAccess(s), freezer(s)]);
    if (hold.status === "rejected") throw hold.reason;
    freeze = hold.value;
    if (placed.status === "rejected") throw placed.reason;
    if (granted.status === "rejected") throw granted.reason;
    await act(s, granted.value, await prepare(s, granted.value), freeze);
  } finally {
    try {
      await freeze?.lift();
    } finally {
      try {
        await closeOrders(s);
      } finally {
        await s.close();
        console.log(what, "seconds", Math.round((Date.now() - started) / 1000));
      }
    }
  }
}

if (Deno.mainModule === import.meta.url) {
  demo();
  flow("Summit: the bank stops DR-77 while the account is frozen, and says why", () =>
    withOrder("Summit frozen wire", async (s, keys, wire, freeze) => {
      const reason = "E2E fraud hold, bank stops DR-77 " + s.run;
      await freeze.place();
      refused(await cancel(wire, keys.dan, {}), "frozen account: Dan's payment session", denied);
      const r = await cancel(wire, s.c.bank, { reason });
      assertEq(r.status, 200, `the bank stops it during the freeze (${show(r)})`);
      assertEq(r.body.status, "canceled", "stopped, not sent");
      await stopped(s, wire, reason, 0, "canceled");
      const again = await cancel(wire, s.c.bank, { reason: "E2E a second reason" });
      assertEq(again.status, 200, "repeating it is safe");
      await stopped(s, wire, reason, 0, "canceled");
    }));

  flow("Summit: a freeze interrupts DR-77's release, and the bank undoes it without paying anyone", () =>
    withOrder("Summit interrupted release", async (s, keys, wire, freeze) => {
      await callDelta(s, wire, keys);
      const yes = await api("POST", `/payments/wire/${wire}/approve`, { outcome: "approve" }, { key: keys.lily });
      assertEq(yes.status, 200, `Lily approves (${show(yes)})`);

      // Dan sends. The freeze lands as soon as one program bank has returned its money.
      const sending = api("POST", `/payments/wire/${wire}/confirm`, {}, { key: keys.dan });
      for (let i = 0; i < 200 && !(await saved(wire)).lines.some((l) => l.outcome === "returned"); i++) await wait(100);
      await freeze.place();
      const sent = await sending;
      const { row, funding, lines } = await saved(wire);
      if (row.status === "completed" || funding.payout_hold_id) {
        throw new Blocked("the wire was paid before the freeze landed, so there was no interrupted release to undo. Run it again with a new call");
      }
      assert(sent.status >= 400, "Dan's request did not finish");
      assertEq(funding.state, "releasing", "stopped part way");
      const back = lines.filter((l) => l.outcome === "returned").length * target;
      assert(back > 0 && back <= invoice, "some of the money had come back");

      const reason = "E2E release interrupted by a fraud hold " + s.run;
      refused(await api("POST", `/payments/wire/${wire}/confirm`, {}, { key: keys.dan }), "Dan cannot finish it while frozen", denied);
      const stuck = (key: string) => api("GET", "/wire-transfers/" + wire, undefined, { key }).then((x) => x.body.staff_actions);
      assertEq((await stuck(s.c.analyst))?.situation, "release_interrupted", "staff read that the release is stuck");
      assertEq((await stuck(s.c.client)) ?? null, null, "the partner does not");
      for (const key of [s.c.client, s.c.analyst]) {
        const r = await cancel(wire, key, { reason });
        assertEq(r.status, 409, "only the bank can undo a release");
      }
      // The first minute belongs to the request that was sending it.
      let r = await cancel(wire, s.c.bank, { reason });
      for (let i = 0; i < 9 && r.status === 409; i++) {
        await wait(10_000);
        r = await cancel(wire, s.c.bank, { reason });
      }
      assertEq(r.status, 200, `the bank undoes it during the freeze (${show(r)})`);
      assertEq(r.body.status, "canceled", "closed, not sent");
      const ended = await saved(wire);
      await stopped(s, wire, reason, ended.funding.refund_cents, "interrupted");
      assert(ended.funding.refund_cents >= back && ended.funding.refund_transaction_id && !ended.funding.payout_hold_id,
        "one posting to operating, and never a payment");

      assertEq((await cancel(wire, s.c.bank, { reason })).status, 200, "repeating it is safe");
      await freeze.lift();
      const late = await api("POST", `/payments/wire/${wire}/confirm`, {}, { key: keys.dan });
      assert(late.status >= 400, "Dan cannot send it afterwards");
      await stopped(s, wire, reason, ended.funding.refund_cents, "interrupted");
    }));
}
