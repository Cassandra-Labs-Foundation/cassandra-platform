// Explicit focused Deno test. The browser uses its own staff logins, never the setup credentials.
import { ENABLED, flow } from "../../core/verifier/flows/helpers.ts";
import { brightProject } from "../../core/verifier/scenarios/bright_clients.ts";
import {
  addOwner, type Any, api, assert, assertEq, business, cast, dollars, eventCodes, person, rowById, settledBalance, uid,
} from "../../core/verifier/scenarios/support.ts";

type Request = {
  id: string;
  amount: number;
  purpose: string;
  advice: string;
  reason: string;
  approve: boolean;
};

assert(ENABLED, "missing demo credentials");
flow("Bright invoice: analysts and bank reviewers reopen one filed order and its recommendation", async () => {
  brightProject();
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol === "http:" &&
    !url.username && !url.password, "use the isolated local console");
  const c = await cast();
  const client = { key: c.client };
  const bank = { key: c.bank };
  const analyst = { key: c.analyst };
  const run = uid();
  const name = "E2E invoice review " + run;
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
    account_id: account, reference: "E2E-invoice-" + run, amount_cents: funded,
    originator: { name: "Oak Ventures LP", country: "US" },
  }, bank);
  assertEq(receipt.status, 201, "bank receipt");
  assertEq(receipt.body.status, "credited", "bank posted the demo credit");
  await balance(funded);
  console.log({ run, account, entity_id });

  const wires: Request[] = [];
  const beneficiary = { name: "Maple Parts Co.", country: "US", routing_number: "021000021", account_number: "4401229911" };
  async function prepare(amount: number, purpose: string, review: Omit<Request, "id" | "amount" | "purpose">) {
    const r = await api("POST", "/payments/wire/prepare", {
      source_account_id: account, amount_cents: amount, beneficiary, purpose,
    }, client);
    assertEq(r.status, 201, "prepare " + purpose);
    const id = r.body.id;
    assert(id, "wire identifier");
    wires.push({ id, amount, purpose, ...review });
    console.log({ id, amount, status: r.body.status });
    assertEq(r.body.status, "in_review", "instruction held");
  }

  async function noPayment(id: string) {
    const events = await eventCodes("wire_transfer:" + id);
    assert(!events.includes("wire_transfer.completed"), "no completion");
    assertEq(await rowById("bookkeeping_entry", "bke_" + id + "_completed"), null, "no posting");
    const approval = await rowById("payment_approval", "appr_wire_transfer_" + id);
    assert(!approval?.approved_at && !approval?.approved_by, "no payment approval");
  }

  async function verify(w: Request, invoice: Invoice) {
    const r = await api("GET", "/wire-transfers/" + w.id, undefined, client);
    assertEq(r.status, 200, "reopen wire");
    assertEq(r.body.account_id, account, "company account");
    assertEq(r.body.amount_cents, w.amount, "principal");
    assertEq(r.body.status, w.approve ? "submitted" : "rejected", "saved wire status");
    if (w.approve) assertEq(r.body.dual_control_status, "required", "still needs customer approval");
    await noPayment(w.id);
    const ex = r.body.limit_exception;
    const review = await rowById("event", "evt_" + w.id + "_limit_exception_reviewed");
    assertEq(review?.payload?.reason, w.advice, "exact filed reason on this wire");
    assertEq(review.payload.document_id ?? null, w.approve ? invoice.id : null, "exact exhibit on this wire only");
    assertEq(ex.document_id ?? null, w.approve ? invoice.id : null, "owner sees only an actual citation");
    const held = await rowById("event", "evt_" + w.id + "_held");
    assertEq(held?.payload.reason, "per_wire_limit", "recorded hold type");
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

  type Invoice = {
    id: string;
    type: string;
    subject_ref: string;
    wire_id: string;
    attached: string;
    content_text: string;
    created_at: string;
  };

  function exactCopy(saved: Any, invoice: Invoice) {
    for (const [field, value] of Object.entries(invoice)) {
      if (field === "created_at") assertEq(Date.parse(saved?.[field]), Date.parse(value), "original receipt time");
      else assertEq(saved?.[field], value, "invoice " + field);
    }
  }

  async function reopen(...originals: Invoice[]) {
    for (const invoice of originals) exactCopy(await rowById("onboarding_document", invoice.id), invoice);
    for (const seat of [client, analyst, bank]) {
      const file = await api("GET", "/documents?subject_ref=" + entity_id, undefined, seat);
      assertEq(file.status, 200, "reopen company file");
      const copies = file.body.data.filter((d: Any) => d.type === "invoice");
      assertEq(copies.length, originals.length, "only the filed originals in the company file");
      for (const invoice of originals) {
        exactCopy(copies.find((d: Any) => d.wire_id === invoice.wire_id), invoice);
      }
    }
  }

  const errors: unknown[] = [];
  try {
    await prepare(dollars(120_000), "Production order, invoice MP-1002", {
      advice: "Order MP-1002 matches the attached invoice. No paid history on this demo file. " + run,
      reason: "Grant this one order subject to beneficiary checks and customer approval. " + run,
      approve: true,
    });
    await prepare(dollars(60_000), "E2E separate request without invoice", {
      advice: "No supporting order for the second request. " + run,
      reason: "Decline the unsupported request. " + run,
      approve: false,
    });
    const [order, other] = wires;
    assert(order.id !== other.id, "distinct holds");
    const input = {
      type: "invoice", subject_ref: entity_id, wire_id: order.id, attached: "invoice-" + run + ".txt",
      content_text: "Test " + run + ". Maple Parts Co. bills " + name + " $120,000 for production order MP-1002.",
    };
    // Try the wrong owner first. A duplicate constraint cannot mask a failed ownership check.
    const unrelated = await business(c.client, "E2E unrelated invoice file " + run);
    const wrongOwner = await api("POST", "/documents", { ...input, subject_ref: unrelated }, client);
    const refused = (status: number, label: string) =>
      assert([400, 403, 404, 409, 422].includes(status), label + " got " + status);
    refused(wrongOwner.status, "wrong business");
    const foreign = await api("GET", "/documents?subject_ref=" + unrelated, undefined, client);
    assertEq(foreign.status, 200, "inspect unrelated file");
    assertEq(foreign.body.data.length, 0, "no leaked exhibit");

    const made = await api("POST", "/documents", input, client);
    assertEq(made.status, 201, "file the original MP-1002 against its held instruction");
    const { id, created_at } = made.body;
    assert(id && Number.isFinite(Date.parse(created_at)), "invoice reference and filing time");
    const invoice = { ...input, id, created_at };
    exactCopy(made.body, invoice);
    await reopen(invoice);

    const route = (w: Request) => "/payments/wire/" + w.id + "/limit-exception";
    const advice = { recommendation: "release", reason: "E2E invalid linkage", document_id: id };
    refused((await api("POST", route(other), advice, analyst)).status, "invoice for another held wire");
    refused((await api("POST", route(order), { ...advice, document_id: crypto.randomUUID() }, analyst)).status,
      "missing invoice");
    for (const w of wires) {
      assertEq(await rowById("event", "evt_" + w.id + "_limit_exception_reviewed"), null, "no invalid advice");
      assertEq((await rowById("wire_transfer", w.id))?.status, "in_review", "hold stays in effect");
      await noPayment(w.id);
    }
    await reopen(invoice);

    await prepare(dollars(90_000), "Production order MP-1003", {
      advice: "The invoice bills $89,000 against a $90,000 request. Decline the discrepancy. " + run,
      reason: "Decline until Maple confirms the revised principal. " + run,
      approve: false,
    });
    const third = wires[2];
    assert(third.id !== order.id && third.id !== other.id, "distinct invoiced decline");
    const disputedInput = {
      type: "invoice", subject_ref: entity_id, wire_id: third.id, attached: "disputed-" + run + ".txt",
      content_text: "Test " + run + ". Maple Parts Co. bills " + name + " $89,000 for production order MP-1003.",
    };
    const filed = await api("POST", "/documents", disputedInput, client);
    assertEq(filed.status, 201, "file the separate MP-1003 against the third hold");
    assert(filed.body.id && filed.body.id !== invoice.id && Number.isFinite(Date.parse(filed.body.created_at)),
      "distinct original and receipt time");
    const disputed = { ...disputedInput, id: filed.body.id, created_at: filed.body.created_at };
    exactCopy(filed.body, disputed);
    await reopen(invoice, disputed);

    const env: Record<string, string> = { CONSOLE_URL: url.origin };
    for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
      const value = Deno.env.get(key);
      if (value) env[key] = value;
    }
    const browser = new Deno.Command("node", {
      args: ["walks/bright-wire-invoice/check.cjs", JSON.stringify({ name, account, wires, invoice, disputed })],
      clearEnv: true, env, stdout: "inherit", stderr: "inherit",
    });
    assert((await browser.output()).success, "signed-in staff walk failed");
    for (const w of wires) await verify(w, invoice);
    await reopen(invoice, disputed);
    console.log("Verified uncited invoice decline", third.id);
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
