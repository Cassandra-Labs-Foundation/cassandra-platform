// Provisional. See walk.md. Dan asks for DR-77, the core sets aside operating
// cash and named placements for it, Lily sees that exact order, and cancelling
// gives everything back. Nothing is approved, sent or settled here.
import { flow } from "../../core/verifier/flows/helpers.ts";
import {
  type Any, api, assert, assertEq, core, dollars, eventCodes, prepareWire, rowById,
} from "../../core/verifier/scenarios/support.ts";
import { dated, demo, refused } from "../summit-placements/access.ts";
import { exclude, makeSummit, placeOnce, read, signed } from "../summit-placements/check.ts";
import { delta, orders, paymentAccess } from "./access.ts";

type Summit = Awaited<ReturnType<typeof makeSummit>>;
type Keys = { dan: string; lily: string };
const total = dollars(6_000_000), target = dollars(240_000), invoice = dollars(1_200_000);
const purpose = "E2E research contract, invoice DR-77";
const denied = [401, 403, 404];

/** What a reservation says, without the parts that only describe a bank. */
export interface Funding {
  status: string; operating_cents: number; placements: { program_bank: string; amount_cents: number }[];
}
function sources(body: Any, runId: string, state: string): Funding {
  const r = body.reservation;
  assert(r && Array.isArray(r.placements), "the order names where its money comes from");
  assertEq(r.status, state, "reservation status");
  assertEq(r.run_id, runId, "drawn from this posted sweep");
  assert(state === "held" ? dated(r.reserved_at) && r.released_at == null : dated(r.released_at) >= dated(r.reserved_at),
    "dated reservation and release");
  const placements = r.placements.map((p: Any) => ({ program_bank: String(p.program_bank), amount_cents: p.amount_cents }))
    .sort((a: Any, b: Any) => a.program_bank.localeCompare(b.program_bank));
  return { status: r.status, operating_cents: r.operating_cents, placements };
}

/**
 * The money set aside for one order, from five separate reads and the saved
 * rows. "held" while it waits, "released" once it is cancelled. The source
 * returns whole $240,000 placements, so a partial draw on a bank fails.
 */
export async function reservation(
  s: Summit, runId: string, wire: string, keys: Keys, state: "held" | "released" = "held",
): Promise<Funding> {
  const held = state === "held";
  const get = async (path: string, key: string) => {
    const r = await api("GET", path, undefined, { key });
    assertEq(r.status, 200, "reopen " + path);
    return r.body;
  };
  const order = "/wire-transfers/" + wire, sweep = "/accounts/" + s.account + "/sweep";
  const [lily, dan, bank, customer, officer, rows, posted] = await Promise.all([
    get(order, keys.lily), get(order, keys.dan), get(order, s.c.bank), get(sweep, s.dan.key), get(sweep, s.c.bank),
    core().from("wire_reservation").select("*").eq("wire_id", wire),
    core().from("sweep_ledger_entry").select("transaction_id").eq("run_id", runId),
    read(s, runId), // The posted sweep itself: 24 positions and 25 ledger lines, untouched.
  ]);
  const plan = sources(lily, runId, state);
  for (const other of [dan, bank]) {
    assertEq(JSON.stringify(sources(other, runId, state)), JSON.stringify(plan), "everyone sees the same sources");
  }
  assert(plan.operating_cents === 0 || plan.operating_cents === target, "operating gives its $240,000 or none of it");
  const banks = new Map(plan.placements.map((p) => [p.program_bank, p.amount_cents]));
  assert(banks.size === plan.placements.length && banks.size > 0, "each bank named once");
  assert([...banks.values()].every((cents) => cents === target), "whole $240,000 placements");
  assertEq(plan.operating_cents + target * banks.size, invoice, "sources add up to exactly $1,200,000");

  // Set aside, not moved: the customer still owns all of it, at the same banks.
  const reserved = held ? invoice : 0;
  for (const view of [customer, officer]) {
    assertEq(view.total_balance_cents, total, "customer's total unchanged");
    assertEq(view.operating_balance_cents, target, "operating unchanged");
    assertEq(view.sweep_balance_cents, total - target, "sweep unchanged");
    assertEq(view.reserved_cents, reserved, "reserved for wires");
    assertEq(view.available_cents, total - reserved, "available excludes the reservation once");
    assertEq(view.placements.length, 24, "all 24 positions still there");
    for (const p of view.placements) {
      assertEq(p.amount_cents, target, "position unchanged at " + p.program_bank);
      assertEq(p.reserved_cents, held ? banks.get(p.program_bank) ?? 0 : 0, "reserved at " + p.program_bank);
    }
    assert([...banks.keys()].every((name) => view.placements.some((p: Any) => p.program_bank === name)), "sources are real positions");
  }
  assert(!rows.error && rows.data && !posted.error && posted.data, "independent saved reservation");
  const lines = rows.data!, old = new Set(posted.data!.map((p) => p.transaction_id));
  assertEq(lines.length, banks.size + (plan.operating_cents ? 1 : 0), "one saved line per source");
  assertEq(lines.reduce((sum, l) => sum + l.amount_cents, 0), invoice, "saved lines add up to the wire");
  for (const l of lines) {
    assertEq(l.amount_cents, l.program_bank === null ? plan.operating_cents : banks.get(l.program_bank), "saved source");
    assert(l.run_id === runId && l.provenance === "demo" && l.transaction_id && !old.has(l.transaction_id),
      "its own ledger hold, not the placement's posting");
    assert(dated(l.reserved_at) && (held ? l.released_at === null : dated(l.released_at) >= dated(l.reserved_at)),
      "saved reservation times");
  }
  assertEq(new Set(lines.map((l) => l.program_bank)).size, lines.length, "no source saved twice");
  return plan;
}

/** The saved order and what Lily sees of it. Unapproved throughout. */
async function waiting(s: Summit, id: string, keys: Keys) {
  const [row, lily, approval, paid, codes] = await Promise.all([
    rowById("wire_transfer", id), api("GET", "/wire-transfers/" + id, undefined, { key: keys.lily }),
    rowById("payment_approval", "appr_wire_transfer_" + id), rowById("bookkeeping_entry", "bke_" + id + "_completed"),
    eventCodes("wire_transfer:" + id),
  ]);
  assertEq(lily.status, 200, "Lily opens the order herself");
  const v = lily.body;
  for (const [saved, cents, account] of [[row, row?.amount, row?.originator?.account_id], [v, v.amount_cents, v.account_id]]) {
    assertEq(account, s.account, "Summit's operating account");
    assertEq(cents, invoice, "DR-77 amount");
    assertEq(saved.purpose, purpose, "DR-77 purpose");
    for (const [field, value] of Object.entries(delta)) assertEq(saved.beneficiary?.[field], value, "payee " + field);
    assertEq(saved.status, "submitted", "waiting, not sent");
    assertEq(saved.dual_control_status, "required", "second person required");
  }
  assertEq(v.id, id, "same order");
  assertEq(v.per_wire_limit_cents, invoice, "Summit's own limit");
  assert(!v.limit_exception && row.limit_cents === invoice, "inside that limit, so no exception");
  assertEq(v.callback_required, true, "a real callback to Delta is still missing");
  assertEq(row.beneficiary_screening?.result, "clear", "Delta screened");
  assertEq(row.prepared_by_person, s.dan.person, "Dan prepared it");
  assert(approval?.prepared_by_person === s.dan.person && !approval.approved_by_person && !approval.approved_at &&
    !approval.rejected_at, "no decision recorded");
  assertEq(paid, null, "nothing paid");
  assert(codes.includes("wire_transfer.submitted") && !codes.includes("wire_transfer.completed"), "submitted only");
}

export async function prepare(s: Summit, keys: Keys): Promise<string> {
  const ask = (key: string) => prepareWire(key, s.account, invoice, delta, purpose);
  // Lily's payment session, both sweep sessions, TFE's app, TFE and the bank.
  for (const r of await Promise.all([keys.lily, s.dan.key, s.lily.key, s.c.client, s.c.analyst, s.c.bank].map(ask))) {
    refused(r, "only Dan's payment session prepares", denied);
  }
  assertEq((await orders(s.account)).length, 0, "no order from anyone else");
  const r = await ask(keys.dan);
  assertEq(r.status, 201, "Dan prepares DR-77 although operating holds only $240,000");
  assert(r.body.id && r.body.status === "submitted", "waiting for a second person");
  return r.body.id;
}

/** Nobody can do the other's part, and even Lily waits for a real callback. */
async function nobodyReleases(s: Summit, id: string, keys: Keys) {
  const act = (verb: string, key: string) =>
    api("POST", "/payments/wire/" + id + "/" + verb, verb === "approve" ? { outcome: "approve" } : {}, { key });
  const [own, lily, send, ...others] = await Promise.all([
    act("approve", keys.dan), act("approve", keys.lily), act("confirm", keys.dan),
    ...[s.dan.key, s.lily.key, s.c.client, s.c.analyst, s.c.bank].map((key) => act("approve", key)),
    ...[keys.lily, s.dan.key, s.lily.key].map((key) => act("cancel", key)),
  ]);
  assert([403, 404, 409].includes(own.status) && own.body.type !== "callback_required", "Dan cannot approve his own order");
  for (const r of others) refused(r, "only Lily's payment session decides and only Dan's withdraws", denied);
  for (const [r, what] of [[lily, "Lily cannot approve yet"], [send, "Dan cannot send it"]] as const) {
    assertEq(r.status, 409, what);
    assertEq(r.body.type, "callback_required", what + ": operations have filed no real callback");
  }
}

/**
 * One cent more than is left once DR-77 is set aside. The limit holds it for
 * the bank first. Lifting the limit must not lift the check on the money.
 */
async function secondRequest(s: Summit, first: string, keys: Keys) {
  const r = await prepareWire(keys.dan, s.account, total - invoice + 1, delta, "E2E second request over what is left " + s.run);
  let answer = r;
  if (r.status === 201) {
    assertEq(r.body.status, "in_review", "over Summit's limit, so nothing is reserved yet");
    const path = "/payments/wire/" + r.body.id + "/limit-exception";
    const advice = await api("POST", path, { recommendation: "release", reason: "E2E only the money check should remain" },
      { key: s.c.analyst });
    assertEq(advice.status, 201, "TFE recommends on the second request");
    answer = await api("POST", path + "/decision", { outcome: "approve", reason: "E2E only the money check should remain" },
      { key: s.c.bank });
  }
  assertEq(answer.status, 422, "refused: the reserved money cannot be spent twice");
  assertEq(answer.body.type, "insufficient_funds", "refused for the money, not for another reason");
  const others = (await orders(s.account)).filter((w) => w.id !== first);
  assert(others.length === 1 && others[0].status === "rejected", "second request closed");
  const rows = await core().from("wire_reservation").select("wire_id").eq("wire_id", others[0].id).is("released_at", null);
  assert(!rows.error && rows.data?.length === 0, "nothing set aside for it");
}

/** Leave no order open on this run's account. A clean run finds nothing to do. */
export async function closeOrders(s: Summit) {
  for (const w of await orders(s.account)) {
    const path = "/payments/wire/" + w.id;
    if (w.status === "submitted") {
      const r = await api("POST", path + "/cancel", {}, { key: s.c.client });
      // Once its release has started only the bank can stop it.
      if (r.status !== 200) await api("POST", path + "/cancel", { reason: "E2E cleanup" }, { key: s.c.bank });
    }
    if (w.status === "in_review") {
      const reason = "E2E cleanup";
      await api("POST", path + "/limit-exception", { recommendation: "decline", reason }, { key: s.c.analyst });
      await api("POST", path + "/limit-exception/decision", { outcome: "decline", reason }, { key: s.c.bank });
    }
  }
  const open = (await orders(s.account)).filter((w) => !["canceled", "rejected"].includes(w.status));
  assertEq(open.length, 0, "no order left open. Close by hand: " + open.map((w) => w.id).join(", "));
}

/**
 * The signed-in bank screen. One browser stays open for the whole run, and
 * signs in while the sweep posts, so the run stays short.
 */
function bankScreen(facts: Record<string, unknown>) {
  const env: Record<string, string> = {};
  for (const key of ["CONSOLE_URL", "PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
    const value = Deno.env.get(key);
    if (value) env[key] = value;
  }
  const child = new Deno.Command("node", {
    args: ["walks/summit-payments/staff.cjs"], clearEnv: true, env, stdin: "piped", stdout: "piped", stderr: "inherit",
  }).spawn();
  const input = child.stdin.getWriter();
  const output = child.stdout.pipeThrough(new TextDecoderStream()).getReader();
  const send = (line: unknown) => input.write(new TextEncoder().encode(JSON.stringify(line) + "\n"));
  const signIn = send(facts).catch(() => {}); // A dead child is reported by look().
  let text = "";
  return {
    async look(step: Record<string, unknown>) {
      await signIn;
      await send(step).catch(() => {});
      while (!text.includes("\n")) {
        const { value, done } = await output.read();
        assert(!done, "signed-in bank walk failed");
        text += value;
      }
      const [line, ...rest] = text.split("\n");
      text = rest.join("\n");
      const seen = JSON.parse(line);
      assert(seen.wire === step.wire && seen.phase === step.phase, "bank officer read this order");
    },
    async close() {
      await input.close().catch(() => {});
      await child.status;
    },
  };
}

if (Deno.mainModule === import.meta.url) {
  demo();
  flow("Summit: Dan reserves DR-77 from operating and named placements, Lily sees it, and cancelling returns it all", async () => {
    const started = Date.now();
    const s = await makeSummit();
    let screen: ReturnType<typeof bankScreen> | undefined;
    try {
      const base = { name: s.name, summit: s.summit, account: s.account, receipt: s.receipt, asOf: s.asOf };
      const withStaff = Deno.env.get("SUMMIT_STAFF") === "1";
      if (withStaff) screen = bankScreen(base);
      await exclude(s, await signed(s));
      // Independent jobs. Together they fit the two-minute limit. Wait for
      // both before cleaning up, even when one fails.
      const [placed, granted] = await Promise.allSettled([placeOnce(s), paymentAccess(s)]);
      if (placed.status === "rejected") throw placed.reason;
      if (granted.status === "rejected") throw granted.reason;
      const runId = placed.value, keys = granted.value;

      const wire = await prepare(s, keys);
      await waiting(s, wire, keys);
      const plan = await reservation(s, runId, wire, keys);
      console.log("DR-77 sources", JSON.stringify(plan));
      const seen = { wire, purpose, run_id: runId, operating_cents: plan.operating_cents,
        banks: plan.placements.map((p) => p.program_bank) };
      if (screen) {
        await screen.look({ ...seen, phase: "held" });
      } else {
        await nobodyReleases(s, wire, keys);
        await secondRequest(s, wire, keys);
        assertEq(JSON.stringify(await reservation(s, runId, wire, keys)), JSON.stringify(plan), "DR-77 still set aside as before");
      }

      const canceled = await api("POST", "/payments/wire/" + wire + "/cancel", {}, { key: keys.dan });
      assertEq(canceled.status, 200, "Dan withdraws DR-77");
      assertEq(canceled.body.status, "canceled", "withdrawn, not sent");
      const back = await reservation(s, runId, wire, keys, "released");
      assertEq(JSON.stringify({ ...back, status: plan.status }), JSON.stringify(plan), "exactly what was set aside came back");
      assertEq(await rowById("bookkeeping_entry", "bke_" + wire + "_completed"), null, "nothing paid");
      assert(!(await eventCodes("wire_transfer:" + wire)).includes("wire_transfer.completed"), "never sent");
      if (screen) await screen.look({ ...seen, phase: "released" });
    } finally {
      try {
        await closeOrders(s);
      } finally {
        try {
          await screen?.close();
        } finally {
          await s.close();
          console.log("Summit payments seconds", Math.round((Date.now() - started) / 1000));
        }
      }
    }
  });
}
