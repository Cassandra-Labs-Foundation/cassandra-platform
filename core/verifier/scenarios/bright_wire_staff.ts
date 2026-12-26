// Explicit focused Deno test. The browser uses its own staff logins, never the setup credentials.
import { ENABLED, flow } from "../flows/helpers.ts";
import { brightProject } from "./bright_clients.ts";
import {
  addOwner, api, assert, assertEq, business, cast, dollars, eventCodes, person, rowById, settledBalance, uid,
} from "./support.ts";

type Request = {
  id: string;
  amount: number;
  purpose: string;
  hold?: "per_wire_limit" | "daily_outbound_limit";
  advice?: string;
  reason?: string;
  approve?: boolean;
};

assert(ENABLED, "missing demo credentials");
flow("Bright wire staff: two seats reopen the precise limit, recommendation and bank decision", async () => {
  brightProject();
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol === "http:" &&
    !url.username && !url.password, "use the isolated local console");
  const c = await cast();
  const client = { key: c.client };
  const bank = { key: c.bank };
  const analyst = { key: c.analyst };
  const run = uid();
  const name = "E2E independent staff wires " + run;
  const entity_id = await business(c.client, name);
  for (const pct of [60, 40]) {
    await addOwner(c.client, entity_id, await person(c.client, name + " owner " + pct), pct);
  }
  const limit = dollars(50_000);
  const funded = dollars(500_000);
  const profile = await api("POST", "/records/cdd-profiles", {
    id: "cdd_" + entity_id, entity_id, risk_tier: "low", per_wire_limit_cents: limit,
    reasons: "E2E domestic parts buyer receiving a single round",
    expected_activity: { funding_round_cents: dollars(750_000), monthly_payroll_cents: dollars(45_000), vendors: "domestic" },
  }, analyst);
  assertEq(profile.status, 201, "staff files the per-wire limit");
  const request = await api("POST", "/accounts", { entity_id, account_type: "checking" }, client);
  assertEq(request.status, 201, "apply for checking");
  assertEq(request.body.status, "pending", "approval required");
  const account = request.body.id;
  const approval = await api("POST", `/account-openings/${account}/approve`, {
    reason: "E2E independent business for staff limit review",
  }, bank);
  assertEq(approval.status, 200, "bank approves checking");
  const opening = await rowById("account_opening", account);
  assert(opening?.approved_by && opening.approved_at && !opening.identity_hold, "saved bank decision");
  assertEq(opening.entity_id, entity_id, "correct business");
  assertEq(opening.opening_deposit_cents, null, "no seeded funds");
  const balance = (amount: number) => settledBalance(c.client, account, amount, "posted balance");
  await balance(0);
  const receipt = await api("POST", "/inbound-wires", {
    account_id: account, reference: "E2E-wire-staff-" + run, amount_cents: funded,
    originator: { name: "Oak Ventures LP", country: "US" },
  }, bank);
  assertEq(receipt.status, 201, "bank receipt");
  assertEq(receipt.body.status, "credited", "bank posted the demo credit");
  await balance(funded);
  console.log({ run, account, entity_id });

  const wires: Request[] = [];
  const beneficiary = { name: "Maple Parts Co.", country: "US", routing_number: "021000021", account_number: "4401229911" };
  async function prepare(amount: number, purpose: string, review: Partial<Omit<Request, "id" | "amount" | "purpose">> = {}) {
    const r = await api("POST", "/payments/wire/prepare", {
      source_account_id: account, amount_cents: amount, beneficiary, purpose,
    }, client);
    assertEq(r.status, 201, "prepare " + purpose);
    const id = r.body.id;
    assert(id, "wire identifier");
    wires.push({ id, amount, purpose, ...review });
    console.log({ id, amount, status: r.body.status, reason: r.body.review?.reason });
  }

  async function noPayment(id: string) {
    const events = await eventCodes("wire_transfer:" + id);
    assert(!events.includes("wire_transfer.completed"), "no completion");
    assertEq(await rowById("bookkeeping_entry", "bke_" + id + "_completed"), null, "no posting");
    const approval = await rowById("payment_approval", "appr_wire_transfer_" + id);
    assert(!approval?.approved_at && !approval?.approved_by, "no payment approval");
  }

  async function verify(w: Request) {
    const r = await api("GET", "/wire-transfers/" + w.id, undefined, client);
    assertEq(r.status, 200, "reopen wire");
    assertEq(r.body.account_id, account, "company account");
    assertEq(r.body.amount_cents, w.amount, "principal");
    const pending = !w.hold || w.approve;
    assertEq(r.body.status, pending ? "submitted" : "rejected", "saved wire status");
    if (pending) assertEq(r.body.dual_control_status, "required", "still needs customer approval");
    await noPayment(w.id);
    const ex = r.body.limit_exception;
    if (!w.hold) {
      assert(!ex, "no exception on ordinary request");
      return;
    }
    const held = await rowById("event", "evt_" + w.id + "_held");
    assertEq(held?.payload.reason, w.hold, "recorded hold type");
    assertEq(held?.payload.limit_cents, limit, "original threshold");
    assertEq(ex?.limit_cents, limit, "saved threshold");
    assertEq(ex.amount_cents, w.amount, "saved exception amount");
    assertEq(ex.recommendation, w.approve ? "release" : "decline", "analyst advice");
    assertEq(ex.outcome, w.approve ? "approve" : "decline", "bank outcome");
    assertEq(ex.recommendation_reason, w.advice, "original advice");
    assertEq(ex.decision_reason ?? null, null, "the company never sees the bank's reason");
    const staff = await api("GET", "/wire-transfers/" + w.id, undefined, analyst);
    assertEq(staff.status, 200, "staff reopen wire");
    assertEq(staff.body.limit_exception?.decision_reason, w.reason, "original bank reason");
    assert(ex.recommended_by && ex.decided_by && ex.recommended_by !== ex.decided_by, "independent credentials");
    assert(Date.parse(ex.recommended_at) <= Date.parse(ex.decided_at), "ordered staff evidence");
  }

  async function close(w: Request) {
    const path = "/payments/wire/" + w.id;
    const saved = await rowById("wire_transfer", w.id);
    if (saved?.status === "submitted") {
      const canceled = await api("POST", path + "/cancel", {}, client);
      assertEq(canceled.body.status, "canceled", "cancel demo reservation");
    } else if (saved?.status === "in_review") {
      const route = path + "/limit-exception";
      const reason = "E2E cleanup only after incomplete staff walk";
      if (!await rowById("event", "evt_" + w.id + "_limit_exception_reviewed")) {
        const advice = await api("POST", route, { recommendation: "decline", reason }, analyst);
        assertEq(advice.status, 201, "cleanup recommendation");
      }
      const decision = await api("POST", route + "/decision", { outcome: "decline", reason }, bank);
      assertEq(decision.status, 200, "cleanup decline");
    }
    const final = await rowById("wire_transfer", w.id);
    assert(["canceled", "rejected"].includes(final?.status), "no open wire " + w.id);
    await noPayment(w.id);
  }

  const errors: unknown[] = [];
  try {
    await prepare(dollars(38_000), "Prototype parts, invoice MP-1001");
    await prepare(dollars(12_000), "E2E reach the ceiling");
    await prepare(1, "E2E one cent beyond the ceiling", {
      hold: "daily_outbound_limit", advice: "No further volume requested in the plan",
      reason: "Keep the cumulative ceiling for this business",
    });
    await prepare(dollars(60_000), "E2E separate request without invoice", {
      hold: "per_wire_limit", advice: "No supporting reference on this request",
      reason: "Decline the request without a production order",
    });
    await prepare(dollars(120_000), "Production order, invoice MP-1002", {
      hold: "per_wire_limit", approve: true, advice: "Consider MP-1002 for one demo exception",
      reason: "Grant the MP-1002 exception subject to customer approval",
    });

    const env: Record<string, string> = { CONSOLE_URL: url.origin };
    for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
      const value = Deno.env.get(key);
      if (value) env[key] = value;
    }
    const browser = new Deno.Command("node", {
      args: ["core/verifier/scenarios/bright_wire_staff.cjs", JSON.stringify({ name, account, wires })],
      clearEnv: true, env, stdout: "inherit", stderr: "inherit",
    });
    assert((await browser.output()).success, "signed-in staff walk failed");
    for (const w of wires) await verify(w);
    await balance(funded);
  } catch (error) {
    errors.push(error);
  }
  // Even a red run can have several holds. Attempt every cleanup before reporting errors.
  for (const w of wires) {
    try {
      await close(w);
    } catch (error) {
      errors.push(error);
    }
  }
  try {
    await balance(funded);
    console.log("Reconciled the funded balance after cleanup");
  } catch (error) {
    errors.push(error);
  }
  if (errors.length) throw new AggregateError(errors, "staff wire walk or cleanup failed");
});
