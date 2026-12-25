// Provisional G1 companion. A partner prepares its own demo instructions.
// Never use this as a Bright customer session, beneficiary approval or payment.
import { flow } from "../flows/helpers.ts";
import { brightProject } from "./bright_clients.ts";
import {
  addOwner, api, assert, assertEq, business, cast, dollars, eventCodes, person, rowById, settledBalance, uid,
} from "./support.ts";

const maple = { name: "Maple Parts Co.", country: "US", routing_number: "021000021", account_number: "4401229911" };
type Account = { id: string; funded: number; limit: number };
type Wire = { id: string; account: Account; amount: number };

flow("Bright limits: two checking accounts share one daily cap and the bank cannot send by exception", async () => {
  brightProject();
  const c = await cast();
  const run = uid();
  const profiles = "/records/cdd-profiles";
  const wires: Wire[] = [];
  const accounts: Account[] = [];
  const denied = (status: number, message: string) => assert([403, 404].includes(status), message + " HTTP " + status);

  async function file(limit: number) {
    const tag = `E2E independent demo wire limits ${run} ${limit}`;
    const entity_id = await business(c.client, tag);
    for (const pct of [60, 40]) {
      await addOwner(c.client, entity_id, await person(c.client, tag + " owner " + pct), pct);
    }
    const profile = {
      id: "cdd_" + entity_id, entity_id, per_wire_limit_cents: limit, risk_tier: "low",
      reasons: "E2E domestic parts buyer receiving a single round",
      expected_activity: { funding_round_cents: dollars(750_000), monthly_payroll_cents: dollars(45_000), vendors: "domestic" },
    };
    assertEq((await api("POST", profiles, profile, { key: c.analyst })).status, 201, "staff files the profile");
    return profile;
  }

  async function open(profile: Awaited<ReturnType<typeof file>>, funded: number, name: string) {
    const { entity_id, per_wire_limit_cents: limit } = profile;
    const r = await api("POST", "/accounts", { entity_id, account_type: "checking" }, { key: c.client });
    assertEq(r.status, 201, "apply for business checking");
    assertEq(r.body.status, "pending", "bank approval required");
    const id = r.body.id;
    const decision = await api("POST", `/account-openings/${id}/approve`, {
      reason: "E2E separate business for demo limit checks",
    }, { key: c.bank });
    assertEq(decision.status, 200, "bank approves checking");
    const saved = await rowById("account_opening", id);
    assert(saved?.approved_by && saved.approved_at && !saved.identity_hold, "bank decision without a hold");
    assertEq(saved.entity_id, entity_id, "correct business");
    assertEq(saved.opening_deposit_cents, null, "no opening deposit");
    await settledBalance(c.client, id, 0, "starts empty");
    const receipt = await api("POST", "/inbound-wires", {
      account_id: id, reference: "E2E-limits-" + uid(), amount_cents: funded, originator: { name, country: "US" },
    }, { key: c.bank });
    assertEq(receipt.status, 201, "bank receipt");
    assertEq(receipt.body.status, "credited", "bank credit applied");
    await settledBalance(c.client, id, funded, "funded by bank receipt only");
    const account = { id, limit, funded };
    accounts.push(account);
    console.log({ run, account: id, funded, limit });
    return account;
  }

  async function read(w: Wire) {
    const r = await api("GET", "/wire-transfers/" + w.id, undefined, { key: c.client });
    assertEq(r.status, 200, "partner reopens wire");
    assertEq(r.body.account_id, w.account.id, "source account");
    assertEq(r.body.amount_cents, w.amount, "wire amount");
    return r.body;
  }

  async function noPayment(w: Wire) {
    const events = await eventCodes("wire_transfer:" + w.id);
    assert(!events.includes("wire_transfer.completed"), "no completion event");
    assertEq(await rowById("bookkeeping_entry", "bke_" + w.id + "_completed"), null, "no posting");
    const approval = await rowById("payment_approval", "appr_wire_transfer_" + w.id);
    assert(!approval?.approved_at && !approval?.approved_by, "no payment approval");
    await settledBalance(c.client, w.account.id, w.account.funded, "posted balance unchanged");
  }

  async function submitted(w: Wire) {
    const visible = await read(w);
    assertEq(visible.status, "submitted", "waiting for client approval");
    assertEq(visible.dual_control_status, "required", "still needs a second approver");
    const saved = await rowById("wire_transfer", w.id);
    assertEq(saved?.limit_cents, w.account.limit, "threshold on submitted wire");
    assert(saved.blnk_transaction_id, "reservation exists");
    const approval = await rowById("payment_approval", "appr_wire_transfer_" + w.id);
    assert(approval?.created_by && approval.created_by === saved.created_by, "preparer on pending approval");
    await noPayment(w);
    return visible;
  }

  async function prepare(account: Account, amount: number, purpose: string,
    hold?: "per_wire_limit" | "daily_outbound_limit", attemptOverride = false) {
    const body = { source_account_id: account.id, amount_cents: amount, beneficiary: maple, purpose };
    const send = (extra = {}) => api("POST", "/payments/wire/prepare", { ...body, ...extra }, { key: c.client });
    let r = await send(attemptOverride ? { per_wire_limit_cents: dollars(500_000) } : {});
    if (attemptOverride && r.status === 400) r = await send(); // Strict validation can reject an unknown field.
    assertEq(r.status, 201, "prepare " + purpose);
    const w: Wire = { id: r.body.id, amount, account };
    assert(w.id, "wire identifier");
    wires.push(w);
    console.log({ wire: w.id, amount, status: r.body.status, reason: r.body.review?.reason });
    assertEq(r.body.status, hold ? "in_review" : "submitted", purpose + " under the recorded limit policy");
    const events = await eventCodes("wire_transfer:" + w.id);
    if (!hold) {
      const visible = await submitted(w);
      assert(!visible.limit_exception, "no exception needed");
      assert(events.includes("wire_transfer.submitted") && !events.some((e) => /held|limit_exception/.test(e)),
        "ordinary submission without any review or exception");
    } else {
      assertEq(r.body.review?.reason, hold, "identify the binding limit");
      assertEq(r.body.blnk_transaction_id, null, "no reservation during review");
      const visible = await read(w);
      assertEq(visible.status, "in_review", "hold visible to customer");
      assertEq(visible.limit_exception?.limit_cents, account.limit, "customer sees own limit");
      assert(!events.includes("wire_transfer.submitted"), "not released");
      const evidence = await rowById("event", "evt_" + w.id + "_held");
      assertEq(evidence?.code, "wire_transfer.held", "held wire evidence");
      assertEq(evidence.payload.reason, hold, "filed hold reason");
      assertEq(evidence.payload.limit_cents, account.limit, "filed threshold");
      assertEq(evidence.payload.amount_cents, amount, "filed principal");
      await noPayment(w);
    }
    return w;
  }

  const recommend = (w: Wire, key: string, recommendation: string, reason: string) =>
    api("POST", `/payments/wire/${w.id}/limit-exception`, { recommendation, reason }, { key });
  const decide = (w: Wire, key: string, outcome: string, reason: string) =>
    api("POST", `/payments/wire/${w.id}/limit-exception/decision`, { outcome, reason }, { key });

  async function decline(w: Wire) {
    assertEq((await recommend(w, c.analyst, "decline", "E2E limit exceeded without exception support")).status,
      201, "analyst advises declining");
    const r = await decide(w, c.bank, "decline", "E2E no exception warranted");
    assertEq(r.status, 200, "bank declines");
    assertEq((await read(w)).status, "rejected", "rejection retained");
    await noPayment(w);
  }

  async function exception(w: Wire) {
    const advice = "E2E review of MP-1002 production order for demo limit decision";
    const reason = "E2E one exception for MP-1002 subject to separate customer approval";
    denied((await recommend(w, c.client, "release", advice)).status, "applicant cannot recommend");
    assertEq((await decide(w, c.bank, "approve", reason)).status, 409, "bank must wait for analyst");
    const rec = await recommend(w, c.analyst, "release", advice);
    assertEq(rec.status, 201, "TFE recommends");
    assertEq(rec.body.limit_cents, w.account.limit, "analyst reviews exact threshold");
    denied((await decide(w, c.client, "approve", reason)).status, "applicant cannot decide");
    assert([403, 404, 409].includes((await decide(w, c.analyst, "approve", reason)).status),
      "analyst cannot decide own recommendation");
    assertEq((await read(w)).status, "in_review", "still held after recommendation");
    await noPayment(w);
    const bank = await decide(w, c.bank, "approve", reason);
    assertEq(bank.status, 200, "bank approves limit exception only");
    const ex = (await submitted(w)).limit_exception;
    assertEq(ex?.outcome, "approve", "saved outcome");
    assertEq(ex.recommendation, "release", "saved recommendation");
    assertEq(ex.recommendation_reason, advice, "saved analyst reason");
    assertEq(ex.decision_reason ?? null, null, "the partner never sees the bank's reason");
    const staff = await api("GET", "/wire-transfers/" + w.id, undefined, { key: c.bank });
    assertEq(staff.status, 200, "bank reopens wire");
    assertEq(staff.body.limit_exception?.decision_reason, reason, "saved bank reason");
    assertEq(ex.amount_cents, w.amount, "saved amount");
    assertEq(ex.limit_cents, w.account.limit, "original threshold");
    assert(ex.recommended_by && ex.decided_by && ex.decided_by !== ex.recommended_by, "separate credentials");
    assert(Date.parse(ex.recommended_at) <= Date.parse(ex.decided_at), "dated review precedes decision");
    const event = await rowById("event", "evt_" + w.id + "_limit_exception_decided");
    assertEq(event?.payload?.reason, reason, "filed bank decision");
    for (const field of ["recommended_by", "decided_by", "amount_cents", "limit_cents"]) {
      assertEq(event.payload[field], ex[field], "decision evidence " + field);
    }
  }

  try {
    const main = await file(dollars(50_000));
    const first = await open(main, dollars(500_000), "Oak Ventures LP");
    const change = await api("POST", profiles, { ...main, per_wire_limit_cents: dollars(500_000) }, { key: c.client });
    denied(change.status, "applicant cannot raise the limit");
    assertEq((await rowById("cdd_profile", main.id))?.per_wire_limit_cents, first.limit, "unchanged profile");
    await prepare(first, dollars(38_000), "Prototype parts, invoice MP-1001");
    const second = await open(main, dollars(250_000), "Pine Angels LLC");
    assert(first.id !== second.id, "two different accounts");
    await prepare(second, dollars(12_000), "E2E reach the business daily limit exactly");
    await decline(await prepare(second, 1, "E2E one cent over for this business", "daily_outbound_limit"));
    const other = await open(await file(dollars(30_000)), dollars(250_000), "Pine Angels LLC");
    await prepare(other, dollars(30_000), "E2E independent business exact limit");
    await decline(await prepare(other, dollars(38_000), "E2E different business limit", "per_wire_limit", true));
    await exception(await prepare(first, dollars(120_000), "Production order, invoice MP-1002", "per_wire_limit"));
  } finally {
    // Close only this run's instructions, including an unexpected fixed-limit hold on a red run.
    for (const w of wires) {
      const saved = await rowById("wire_transfer", w.id);
      if (saved?.status === "submitted") {
        const cancel = await api("POST", `/payments/wire/${w.id}/cancel`, {}, { key: c.client });
        assertEq(cancel.body.status, "canceled", "cancel demo reservation");
      } else if (saved?.status === "in_review") {
        const review = await rowById("event", "evt_" + w.id + "_limit_exception_reviewed");
        if (!review) await decline(w);
        else assertEq((await decide(w, c.bank, "decline", "E2E cleanup")).status, 200, "close pending review");
      }
    }
  }
  for (const w of wires) {
    assert(["canceled", "rejected"].includes((await read(w)).status), "no open payment");
    await noPayment(w);
  }
  for (const account of accounts) await settledBalance(c.client, account.id, account.funded, "final reconciliation");
});
