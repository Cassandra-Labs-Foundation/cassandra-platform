// Wire flows: a partner sends outbound Fedwire transfers for its members, and
// operations supplies the second pair of eyes (EPS-06). Ported from
// core/supabase/tests/e2e/compliance_e2e.sh sections 5, 6, 7 (wire half), 15,
// 17, 20, 21, 22 (wire half) and 33, plus the user-observable behaviour of the
// wires.ts unit stubs (see ledger/wires.md).
//
// Corrections against the bash script:
//   * a wire over $10k raises CG-LGTXN-01 (electronic large transaction), not
//     CG-CTR-01 — CTR-01 is the CASH control (transfers.ts runGate).
//   * accounts need an entity_id; every fixture is a fresh person + account.
//   * the partner acts as a real partner token, never the ops bootstrap key.
import { actor, type Any, api, assert, assertEq, core, flow, personaName } from "./helpers.ts";

const OPENING = 5_000_000; // $50,000
const US_BENEFICIARY = { name: "Acme Corp", country: "US", routing_number: "021000021" };

/** the api_token id helpers.actor() derives from the plaintext it returns */
function tokenIdOf(plaintext: string, actorType: string): string {
  return `tok_test_${actorType}_${plaintext.slice("cass_test_".length, "cass_test_".length + 12)}`;
}

const body = (r: { body: Any }) => JSON.stringify(r.body).slice(0, 300);

/** a fresh member with a funded checking account, created by the partner */
async function onboard(partner: string, openingCents = OPENING): Promise<string> {
  const e = await api("POST", "/entities", {
    type: "person", name: personaName(), date_of_birth: "1985-06-02",
    address: "200 Market St, Springfield, IL 62701",
  }, { key: partner });
  assertEq(e.status, 201, `create entity (${body(e)})`);
  const a = await api("POST", "/accounts", {
    entity_id: e.body.id, account_type: "checking", opening_deposit_cents: openingCents,
  }, { key: partner });
  assertEq(a.status, 201, `open account (${body(a)})`);
  const got = await api("GET", `/accounts/${a.body.id}`, undefined, { key: partner });
  assertEq(got.body.balance, openingCents, "opening deposit landed");
  return String(a.body.id);
}

async function balanceOf(partner: string, accountId: string): Promise<number> {
  const r = await api("GET", `/accounts/${accountId}`, undefined, { key: partner });
  assertEq(r.status, 200, `account read (${body(r)})`);
  return r.body.balance;
}

/**
 * The balance a member sees once the ledger has applied a wire. Committing (or
 * reversing) an inflight hold is applied by Blnk asynchronously — measured at
 * ~1-3s on the demo core — while a book transfer skips the queue. So a wire's
 * effect on GET /accounts is eventually consistent: poll, bounded, and fail
 * with the last value seen if the money never moves.
 */
async function settledBalance(partner: string, accountId: string, expected: number, msg: string): Promise<void> {
  let seen = await balanceOf(partner, accountId);
  for (let i = 0; i < 20 && seen !== expected; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    seen = await balanceOf(partner, accountId);
  }
  assertEq(seen, expected, msg);
}

function prepare(partner: string, source: string, amount: number, beneficiary: Any = US_BENEFICIARY, base = "/payments/wire") {
  return api("POST", `${base}/prepare`, {
    source_account_id: source, amount_cents: amount, beneficiary, purpose: "flow: wire",
  }, { key: partner });
}

const controls = (r: { body: Any }): string[] =>
  (r.body.control_results ?? []).map((c: { control_id: string }) => c.control_id);

async function wireRow(id: string) {
  const r = await core().from("wire_transfer")
    .select("id, status, amount, originator, return_reason, dual_control_status, created_by, blnk_transaction_id, partner_id")
    .eq("id", id).maybeSingle();
  assert(!r.error, `wire_transfer read: ${r.error?.message}`);
  return r.data as Any;
}

async function rowById(table: string, id: string) {
  const r = await core().from(table).select("*").eq("id", id).maybeSingle();
  assert(!r.error, `${table} read: ${r.error?.message}`);
  return r.data as Any;
}

async function wiresFrom(accountId: string) {
  const r = await core().from("wire_transfer").select("id, status").contains("originator", { account_id: accountId });
  assert(!r.error, `wire_transfer read: ${r.error?.message}`);
  return r.data ?? [];
}

/** prepare → ops approves → partner confirms; returns the completed wire id */
async function sendWire(partner: string, approver: string, source: string, amount: number): Promise<string> {
  const p = await prepare(partner, source, amount);
  assertEq(p.status, 201, `prepare (${body(p)})`);
  const ap = await api("POST", `/payments/wire/${p.body.id}/approve`, {}, { key: approver });
  assertEq(ap.status, 200, `second approval (${body(ap)})`);
  const c = await api("POST", `/payments/wire/${p.body.id}/confirm`, {}, { key: partner });
  assertEq(c.status, 200, `confirm (${body(c)})`);
  assertEq(c.body.status, "completed", "wire completed");
  return String(p.body.id);
}

// ------------------------------------------------------------------ §5 + EPS-06

flow("wires: $11k wire → held under dual control → CG-LGTXN-01 flagged → second approver → completed", async (t) => {
  const partner = await actor("partner");
  const ops = await actor("pynthia_ops");
  let source = "";
  let wireId = "";
  const AMOUNT = 1_100_000;

  await t.step("onboard a member with a $50k checking account", async () => {
    source = await onboard(partner);
  });

  await t.step("prepare an $11,000 wire: HELD (submitted), CG-LGTXN-01 on the response", async () => {
    const r = await prepare(partner, source, AMOUNT);
    assertEq(r.status, 201, `prepare (${body(r)})`);
    assertEq(r.body.status, "submitted", "prepare holds rather than sends");
    assert(r.body.blnk_transaction_id, "an inflight hold exists in the ledger");
    assert(controls(r).includes("CG-LGTXN-01"), `CG-LGTXN-01 on response (got ${controls(r)})`);
    assert(!controls(r).includes("CG-CTR-01"), "CG-CTR-01 is the cash control — a wire is not currency");
    wireId = String(r.body.id);
  });

  await t.step("evidence: CG-LGTXN-01 control_result + ctr_threshold bsa_alert naming the wire", async () => {
    const cr = await core().from("control_result").select("control_id, decision, subject_ref")
      .eq("event", wireId).eq("control_id", "CG-LGTXN-01");
    assert(!cr.error, `control_result read: ${cr.error?.message}`);
    assertEq((cr.data ?? []).length, 1, "CG-LGTXN-01 persisted for the wire");
    assertEq(cr.data![0].subject_ref, source, "subject is the sending account");
    const al = await core().from("bsa_alert").select("id")
      .eq("alert_type", "ctr_threshold").like("details", `%${wireId}%`);
    assert(!al.error, `bsa_alert read: ${al.error?.message}`);
    assert((al.data ?? []).length > 0, "ctr_threshold bsa_alert raised naming the wire");
  });

  await t.step("the row records its originator and that dual control is REQUIRED", async () => {
    const w = await wireRow(wireId);
    assertEq(w.status, "submitted", "row status");
    assertEq(w.originator?.account_id, source, "originator account captured");
    assertEq(w.dual_control_status, "required", "EPS-06 dual control required");
    assertEq(w.created_by, tokenIdOf(partner, "partner"), "preparer captured at origination");
    const appr = await rowById("payment_approval", `appr_wire_transfer_${wireId}`);
    assert(appr, "maker-checker record opened at prepare");
    assertEq(appr.created_by, tokenIdOf(partner, "partner"), "approval record names the preparer");
    const ev = await rowById("event", `evt_${wireId}_submitted`);
    assertEq(ev?.code, "wire_transfer.submitted", "wire_transfer.submitted event emitted");
  });

  await t.step("the partner reads its wire back: awaiting the second approver", async () => {
    const r = await api("GET", `/wire-transfers/${wireId}`, undefined, { key: partner });
    assertEq(r.status, 200, `read wire (${body(r)})`);
    assertEq(r.body.status, "submitted", "status on read");
    assertEq(r.body.dual_control_status, "required", "dual control visible to the reader");
    assertEq(r.body.amount_cents, AMOUNT, "amount on read");
  });

  await t.step("confirm before approval is refused: dual_control_required, no money moves", async () => {
    const r = await api("POST", `/payments/wire/${wireId}/confirm`, {}, { key: partner });
    assertEq(r.status, 409, `early confirm (${body(r)})`);
    assertEq(r.body.type, "dual_control_required", "typed refusal");
    assert(String(r.body.detail).includes("/approve"), "the refusal says how to resolve it");
    assertEq((await wireRow(wireId)).status, "submitted", "wire still held");
    await settledBalance(partner, source, OPENING, "no money moved");
  });

  await t.step("the preparer cannot approve their own wire (two calls is not two people)", async () => {
    const r = await api("POST", `/payments/wire/${wireId}/approve`, {}, { key: partner });
    assertEq(r.status, 409, `self-approval (${body(r)})`);
    assertEq(r.body.type, "dual_control_violation", "typed refusal");
    assertEq((await wireRow(wireId)).dual_control_status, "required", "still unapproved");
  });

  await t.step("operations approves as the second pair of eyes", async () => {
    const r = await api("POST", `/payments/wire/${wireId}/approve`, {}, { key: ops });
    assertEq(r.status, 200, `approve (${body(r)})`);
    assertEq(r.body.outcome, "approve", "approval outcome");
    const appr = await rowById("payment_approval", `appr_wire_transfer_${wireId}`);
    assertEq(appr.approved_by, tokenIdOf(ops, "pynthia_ops"), "approver recorded");
    assertEq((await wireRow(wireId)).dual_control_status, "approved", "rail row approved");
  });

  await t.step("confirm commits the hold: completed, money left, evidence pair written", async () => {
    const r = await api("POST", `/payments/wire/${wireId}/confirm`, {}, { key: partner });
    assertEq(r.status, 200, `confirm (${body(r)})`);
    assertEq(r.body.status, "completed", "wire completed");
    await settledBalance(partner, source, OPENING - AMOUNT, "sender debited the full amount");
    const bke = await rowById("bookkeeping_entry", `bke_${wireId}_completed`);
    assertEq(bke?.amount, AMOUNT, "bookkeeping entry for the moved amount");
    const ev = await rowById("event", `evt_${wireId}_completed`);
    assertEq(ev?.code, "wire_transfer.completed", "wire_transfer.completed event");
    assertEq(ev?.resource_id, wireId, "event names the wire");
    assertEq(ev?.payload?.amount_cents, AMOUNT, "event payload carries the moved amount");
  });

  await t.step("re-confirming replays instead of double-committing", async () => {
    const r = await api("POST", `/payments/wire/${wireId}/confirm`, {}, { key: partner });
    assertEq(r.status, 200, `re-confirm (${body(r)})`);
    assertEq(r.headers.get("Idempotent-Replayed"), "true", "replay header");
    await settledBalance(partner, source, OPENING - AMOUNT, "no second debit");
  });
});

// ------------------------------------------------------------------------- §6

flow("wires: a wire the member cannot fund is refused by CG-NSF-01 before any hold", async (t) => {
  const partner = await actor("partner");
  let broke = "";
  let wireId = "";

  await t.step("onboard a member with $100", async () => {
    broke = await onboard(partner, 10_000);
  });

  await t.step("prepare a $5,000 wire: 422 insufficient_funds naming the wire", async () => {
    const r = await prepare(partner, broke, 500_000);
    assertEq(r.status, 422, `NSF wire (${body(r)})`);
    assertEq(r.body.type, "insufficient_funds", "typed refusal");
    assertEq(r.body.resource_type, "wire_transfer", "resource_type");
    assert(r.body.resource_id, "the refusal names the wire row");
    wireId = String(r.body.resource_id);
  });

  await t.step("evidence: CG-NSF-01 reject persisted; the row is rejected with no ledger hold", async () => {
    const cr = await core().from("control_result").select("decision, subject_ref")
      .eq("event", wireId).eq("control_id", "CG-NSF-01");
    assert(!cr.error, `control_result read: ${cr.error?.message}`);
    assertEq(cr.data?.[0]?.decision, "reject", "CG-NSF-01 reject persisted");
    assertEq(cr.data?.[0]?.subject_ref, broke, "subject is the sending account");
    const w = await wireRow(wireId);
    assertEq(w?.status, "rejected", "row marked rejected");
    assertEq(w?.blnk_transaction_id, null, "the gate ran before Blnk: no inflight hold");
    await settledBalance(partner, broke, 10_000, "balance untouched");
  });

  await t.step("funds already HELD by a pending wire are not available: a second wire is refused NSF", async () => {
    const m = await onboard(partner, 100_000); // $1,000
    const first = await prepare(partner, m, 90_000);
    assertEq(first.status, 201, `first $900 wire (${body(first)})`);
    const second = await prepare(partner, m, 90_000);
    // Regression guard (bug found by this flow, fixed 2026-10-03): runGate checks Blnk `balance`, ignoring inflight_debit_balance, so a second hold passes CG-NSF-01 and Blnk refuses it (502, no NSF evidence)
    assertEq(second.status, 422, `second $900 wire against $100 available (${body(second)})`);
    assertEq(second.body.type, "insufficient_funds", "typed NSF refusal");
    const cr = await core().from("control_result").select("decision")
      .eq("event", String(second.body.resource_id)).eq("control_id", "CG-NSF-01");
    assertEq(cr.data?.[0]?.decision, "reject", "CG-NSF-01 reject persisted for the second wire");
  });
});

// --------------------------------------------------------------- §7 wire half

flow("wires: the $25k daily velocity cap spans rails (wire-only held for review, wire + book refused)", async (t) => {
  const partner = await actor("partner");
  let xr = "";
  let mix = "";
  let dest = "";

  await t.step("onboard three members", async () => {
    xr = await onboard(partner);
    mix = await onboard(partner);
    dest = await onboard(partner);
  });

  await t.step("four $6k wires pass; the fifth ($30k day) is held for review by CG-VEL-01", async () => {
    for (let i = 1; i <= 4; i++) {
      const r = await prepare(partner, xr, 600_000);
      assertEq(r.status, 201, `wire ${i} (${body(r)})`);
    }
    const r = await prepare(partner, xr, 600_000);
    assertEq(r.status, 201, `fifth wire is accepted for review, not refused (${body(r)})`);
    assertEq(r.body.status, "in_review", "held for a limit exception");
    assertEq(r.body.blnk_transaction_id, null, "nothing held in the ledger while it waits");
    const heldId = String(r.body.id);
    const cr = await core().from("control_result").select("decision, subject_ref")
      .eq("event", heldId).eq("control_id", "CG-VEL-01");
    assertEq(cr.data?.[0]?.decision, "hold", "CG-VEL-01 hold persisted for the wire");
    assertEq(cr.data?.[0]?.subject_ref, xr, "subject is the sending account");
    const ev = await core().from("event").select("code").eq("id", `evt_${heldId}_held`);
    assertEq(ev.data?.[0]?.code, "wire_transfer.held", "the hold is an event on the wire");
    const cf = await api("POST", `/payments/wire/${heldId}/confirm`, {}, { key: partner });
    assertEq(cf.status, 409, `a held wire cannot be sent (${body(cf)})`);
  });

  await t.step("a $20k wire, then a $6k BOOK transfer: the book transfer sees the wire volume", async () => {
    const w = await prepare(partner, mix, 2_000_000);
    assertEq(w.status, 201, `$20k wire (${body(w)})`);
    const r = await api("POST", "/transfers", {
      source_account_id: mix, destination_account_id: dest, amount_cents: 600_000,
      description: "flow: mixed-rail book transfer",
    }, { key: partner });
    assertEq(r.status, 422, `book transfer after the wire (${body(r)})`);
    assertEq(r.body.type, "velocity_limit_exceeded", "mixed-rail block is typed velocity_limit_exceeded");
    const cr = await core().from("control_result").select("decision")
      .eq("event", String(r.body.resource_id)).eq("control_id", "CG-VEL-01");
    assertEq(cr.data?.[0]?.decision, "block", "CG-VEL-01 block persisted for the book transfer");
    await settledBalance(partner, dest, OPENING, "nothing reached the destination");
  });
});

// ------------------------------------------------------ PAY-3 limit exception

flow("wires: a held wire's limit exception — analyst recommends, bank decides, then two approvers", async (t) => {
  const partner = await actor("partner");
  const analyst = await actor("pynthia_ops");
  const bank = await actor("cu_admin");
  let src = "";
  let held = "";
  let declined = "";

  await t.step("onboard a member with $50,000", async () => {
    src = await onboard(partner);
  });

  await t.step("a $30,000 wire is held in review", async () => {
    const r = await prepare(partner, src, 3_000_000);
    assertEq(r.status, 201, body(r));
    assertEq(r.body.status, "in_review", "held");
    held = String(r.body.id);
  });

  await t.step("the client cannot recommend or decide its own exception", async () => {
    const rec = await api("POST", `/payments/wire/${held}/limit-exception`,
      { recommendation: "release", reason: "client asks" }, { key: partner });
    assert(rec.status >= 400 && rec.status < 500, `partner recommended (${body(rec)})`);
    const dec = await api("POST", `/payments/wire/${held}/limit-exception/decision`,
      { outcome: "approve", reason: "client asks" }, { key: partner });
    assert(dec.status >= 400 && dec.status < 500, `partner decided (${body(dec)})`);
  });

  await t.step("the bank cannot decide before the analyst has reviewed", async () => {
    const r = await api("POST", `/payments/wire/${held}/limit-exception/decision`,
      { outcome: "approve", reason: "too early" }, { key: bank });
    assertEq(r.status, 409, body(r));
    assertEq(r.body.type, "review_required", "typed");
  });

  await t.step("the analyst recommends release with a reason; once only", async () => {
    const r = await api("POST", `/payments/wire/${held}/limit-exception`,
      { recommendation: "release", reason: "matches the invoice and payment history" }, { key: analyst });
    assertEq(r.status, 201, body(r));
    assertEq(r.body.recommendation, "release", "recorded");
    assertEq(r.body.limit_cents, 2_500_000, "the limit it exceeds is kept");
    const again = await api("POST", `/payments/wire/${held}/limit-exception`,
      { recommendation: "decline", reason: "second thoughts" }, { key: analyst });
    assertEq(again.status, 409, body(again));
  });

  await t.step("the bank approves: the wire is submitted, funds held, second approver required", async () => {
    const r = await api("POST", `/payments/wire/${held}/limit-exception/decision`,
      { outcome: "approve", reason: "exception approved" }, { key: bank });
    assertEq(r.status, 200, body(r));
    assertEq(r.body.status, "submitted", "released into the ordinary path");
    assert(r.body.blnk_transaction_id, "funds now held in the ledger");
    const ex = r.body.limit_exception as Any;
    assertEq(ex.outcome, "approve", "decision kept");
    assert(ex.decided_by && ex.recommended_by && ex.decided_by !== ex.recommended_by, "two different people");
    const cr = await core().from("control_result").select("control_id, decision").eq("event", held);
    assert((cr.data ?? []).some((x: Any) => x.control_id === "CG-LGTXN-01"),
      "the re-run gate still raised the large-movement alert");
    const again = await api("POST", `/payments/wire/${held}/limit-exception/decision`,
      { outcome: "approve", reason: "twice" }, { key: bank });
    assertEq(again.status, 409, `decided once (${body(again)})`);
  });

  await t.step("the second approver approves and the preparer confirms: $30,000 leaves", async () => {
    const cf0 = await api("POST", `/payments/wire/${held}/confirm`, {}, { key: partner });
    assertEq(cf0.status, 409, `not before the second approver (${body(cf0)})`);
    const ap = await api("POST", `/payments/wire/${held}/approve`, {}, { key: analyst });
    assertEq(ap.status, 200, body(ap));
    const cf = await api("POST", `/payments/wire/${held}/confirm`, {}, { key: partner });
    assertEq(cf.status, 200, body(cf));
    assertEq(cf.body.status, "completed", "sent");
    await settledBalance(partner, src, OPENING - 3_000_000, "the wire left the account");
  });

  await t.step("a second held wire that the bank declines is rejected and moves nothing", async () => {
    const r = await prepare(partner, src, 1_000_000);
    assertEq(r.status, 201, body(r));
    assertEq(r.body.status, "in_review", "the day is already over the limit");
    declined = String(r.body.id);
    const rec = await api("POST", `/payments/wire/${declined}/limit-exception`,
      { recommendation: "decline", reason: "no supporting invoice" }, { key: analyst });
    assertEq(rec.status, 201, body(rec));
    const dec = await api("POST", `/payments/wire/${declined}/limit-exception/decision`,
      { outcome: "decline", reason: "declined" }, { key: bank });
    assertEq(dec.status, 200, body(dec));
    assertEq(dec.body.status, "rejected", "declined wire is rejected");
    await settledBalance(partner, src, OPENING - 3_000_000, "nothing more left");
  });
});

// ------------------------------------------------------------------------ §15

flow("wires: three $4k wires in a day → outbound structuring CG-STR-02 on the third", async (t) => {
  const partner = await actor("partner");
  let ob = "";
  let thirdId = "";

  await t.step("onboard a member", async () => {
    ob = await onboard(partner);
  });

  await t.step("two $4k wires: under the line, no structuring control", async () => {
    for (let i = 1; i <= 2; i++) {
      const r = await prepare(partner, ob, 400_000);
      assertEq(r.status, 201, `wire ${i} (${body(r)})`);
      assert(!controls(r).includes("CG-STR-02"), `wire ${i} ($${4 * i}k day) must not fire CG-STR-02`);
    }
  });

  await t.step("the third takes the day to $12k: settles (alert-only), CG-STR-02 fires, CG-LGTXN-01 silent", async () => {
    const r = await prepare(partner, ob, 400_000);
    assertEq(r.status, 201, `third wire (${body(r)})`);
    assert(controls(r).includes("CG-STR-02"), `CG-STR-02 on response (got ${controls(r)})`);
    assert(!controls(r).includes("CG-LGTXN-01"), "no single wire is over $10k");
    thirdId = String(r.body.id);
  });

  await t.step("evidence: CG-STR-02 control_result + OUTBOUND structuring alert naming the account", async () => {
    const cr = await core().from("control_result").select("decision")
      .eq("event", thirdId).eq("control_id", "CG-STR-02");
    assertEq((cr.data ?? []).length, 1, "CG-STR-02 persisted for the third wire");
    const al = await core().from("bsa_alert").select("id, details")
      .eq("alert_type", "structuring").like("details", "%OUTBOUND%").like("details", `%${ob}%`);
    assert(!al.error, `bsa_alert read: ${al.error?.message}`);
    assert((al.data ?? []).length > 0, "structuring bsa_alert names the sending account");
    assert(al.data!.some((a: Any) => String(a.details).includes(thirdId)), "alert names the triggering wire");
  });
});

// ------------------------------------------------------------- §17 + §33 tail

flow("wires: domestic only — SWIFT/BIC or a non-US country is refused before a row exists", async (t) => {
  const partner = await actor("partner");
  let dom = "";

  await t.step("onboard a member", async () => {
    dom = await onboard(partner);
  });

  await t.step("SWIFT, BIC and a DE beneficiary are each refused 422 international_wire_not_supported", async () => {
    for (const beneficiary of [
      { name: "Acme GmbH", swift_code: "DEUTDEFF" },
      { name: "Acme GmbH", bic: "DEUTDEFF" },
      { name: "Acme GmbH", country: "DE" },
    ]) {
      const r = await prepare(partner, dom, 100_000, beneficiary);
      assertEq(r.status, 422, `${JSON.stringify(beneficiary)} (${body(r)})`);
      assertEq(r.body.type, "international_wire_not_supported", "typed refusal");
    }
  });

  await t.step("the same refusal holds through the sandbox simulator (same writer)", async () => {
    for (const beneficiary of [
      { name: "Banco Foreign", swift_code: "BCFRESMMXXX" },
      { name: "Foreign Co", country: "MX" },
    ]) {
      const r = await prepare(partner, dom, 100_000, beneficiary, "/sandbox/simulate/wire");
      assertEq(r.status, 422, `simulated ${JSON.stringify(beneficiary)} (${body(r)})`);
      assertEq(r.body.type, "international_wire_not_supported", "typed refusal");
    }
  });

  await t.step("malformed prepares are refused with the field named, and confirm on an unknown wire is 404", async () => {
    const ok = { source_account_id: dom, amount_cents: 100_000, beneficiary: US_BENEFICIARY, purpose: "flow: bad" };
    const noKey = await api("POST", "/payments/wire/prepare", ok, { key: partner, idem: null });
    assertEq(noKey.status, 400, `no Idempotency-Key (${body(noKey)})`);
    assertEq(noKey.body.type, "idempotency_key_required", "typed refusal");
    const bad: [string, Record<string, unknown>][] = [
      ["source_account_id", { ...ok, source_account_id: undefined }],
      ["amount_cents", { ...ok, amount_cents: 0 }],
      ["amount_cents", { ...ok, amount_cents: -5 }],
      ["amount_cents", { ...ok, amount_cents: 10.5 }],
      ["beneficiary", { ...ok, beneficiary: "Acme Corp" }],
      ["beneficiary", { ...ok, beneficiary: [US_BENEFICIARY] }],
      // Every wire's payee is screened, so every wire names one the check can compare.
      ["beneficiary.name", { ...ok, beneficiary: { country: "US", routing_number: "021000021" } }],
      ["beneficiary.name", { ...ok, beneficiary: { ...US_BENEFICIARY, name: "   " } }],
      ["beneficiary.name", { ...ok, beneficiary: { ...US_BENEFICIARY, name: "\u0418\u0432\u0430\u043d\u043e\u0432" } }],
    ];
    for (const [field, b] of bad) {
      const r = await api("POST", "/payments/wire/prepare", b, { key: partner });
      assertEq(r.status, 400, `${JSON.stringify(b).slice(0, 120)} (${body(r)})`);
      assert((r.body.errors ?? []).some((e: { field: string }) => e.field === field), `error names ${field} (${body(r)})`);
    }
    const missing = await api("POST", `/payments/wire/${crypto.randomUUID()}/confirm`, {}, { key: partner });
    assertEq(missing.status, 404, `confirm unknown wire (${body(missing)})`);
  });

  await t.step("refused wires strand nothing: no row, balance untouched", async () => {
    assertEq((await wiresFrom(dom)).length, 0, "no wire_transfer row for any refused wire");
    await settledBalance(partner, dom, OPENING, "no funds held or moved");
  });

  await t.step("an explicit US beneficiary (any case) is accepted", async () => {
    for (const country of ["US", "us"]) {
      const r = await prepare(partner, dom, 100_000, { ...US_BENEFICIARY, country });
      assertEq(r.status, 201, `country ${country} (${body(r)})`);
      assertEq(r.body.status, "submitted", "held for approval");
    }
  });
});

// ------------------------------------------------------------- §20 + §22 wire

flow("wires: completed wire → return requested → ACCEPTED → returned, funds credited back", async (t) => {
  const partner = await actor("partner");
  const ops = await actor("pynthia_ops");
  let wr = "";
  let wid = "";
  const AMOUNT = 200_000;

  await t.step("onboard a member and send a $2,000 wire to completion", async () => {
    wr = await onboard(partner);
    wid = await sendWire(partner, ops, wr, AMOUNT);
    await settledBalance(partner, wr, OPENING - AMOUNT, "debited on completion");
  });

  await t.step("a completed wire with no pending claim cannot be resolved", async () => {
    const r = await api("POST", `/payments/wire/${wid}/return/resolve`, { outcome: "accepted" }, { key: partner });
    assertEq(r.status, 409, `resolve before request (${body(r)})`);
    assertEq(r.body.type, "invalid_state", "typed refusal");
  });

  await t.step("a return request needs a reason", async () => {
    const r = await api("POST", `/payments/wire/${wid}/return`, {}, { key: partner });
    assertEq(r.status, 400, `reasonless return (${body(r)})`);
    assertEq((await wireRow(wid)).status, "completed", "state unchanged");
  });

  await t.step("request the return: return_requested, reason recorded; re-request replays", async () => {
    const r = await api("POST", `/payments/wire/${wid}/return`, { reason: "beneficiary fraud claim" }, { key: partner });
    assertEq(r.status, 200, `return request (${body(r)})`);
    assertEq(r.body.status, "return_requested", "status");
    const again = await api("POST", `/payments/wire/${wid}/return`, { reason: "beneficiary fraud claim" }, { key: partner });
    assertEq(again.status, 200, `re-request (${body(again)})`);
    assertEq(again.headers.get("Idempotent-Replayed"), "true", "replay header");
    const w = await wireRow(wid);
    assertEq(w.status, "return_requested", "DB status");
    assertEq(w.return_reason, "beneficiary fraud claim", "reason recorded");
  });

  await t.step("an unknown outcome is refused", async () => {
    const r = await api("POST", `/payments/wire/${wid}/return/resolve`, { outcome: "maybe" }, { key: partner });
    assertEq(r.status, 400, `bad outcome (${body(r)})`);
    assertEq((await wireRow(wid)).status, "return_requested", "state unchanged");
  });

  await t.step("ACCEPT: returned, reason retained, money credited back by a compensating entry", async () => {
    const r = await api("POST", `/payments/wire/${wid}/return/resolve`, { outcome: "accepted" }, { key: partner });
    assertEq(r.status, 200, `accept (${body(r)})`);
    assertEq(r.body.status, "returned", "status");
    const w = await wireRow(wid);
    assertEq(w.status, "returned", "DB status");
    assertEq(w.return_reason, "beneficiary fraud claim", "reason retained");
    await settledBalance(partner, wr, OPENING, "member made whole");
  });

  await t.step("evidence (§22): completion AND reversal each left a bookkeeping + event pair", async () => {
    const done = await rowById("bookkeeping_entry", `bke_${wid}_completed`);
    assertEq(done?.amount, AMOUNT, "completion bookkeeping entry");
    assertEq((await rowById("event", `evt_${wid}_completed`))?.code, "wire_transfer.completed", "completion event");
    const back = await rowById("bookkeeping_entry", `bke_${wid}_returned`);
    assertEq(back?.amount, AMOUNT, "reversal bookkeeping entry");
    const ev = await rowById("event", `evt_${wid}_returned`);
    assertEq(ev?.code, "wire_transfer.returned", "reversal event");
    assertEq(ev?.payload?.reason, "beneficiary fraud claim", "reversal event carries the reason");
  });

  await t.step("resolving an already-returned wire replays — no second credit", async () => {
    const r = await api("POST", `/payments/wire/${wid}/return/resolve`, { outcome: "accepted" }, { key: partner });
    assertEq(r.status, 200, `re-resolve (${body(r)})`);
    assertEq(r.headers.get("Idempotent-Replayed"), "true", "replay header");
    await settledBalance(partner, wr, OPENING, "no double credit");
  });
});

// ------------------------------------------------------------------------ §21

flow("wires: return request REJECTED → wire stays completed with the reason trail", async (t) => {
  const partner = await actor("partner");
  const ops = await actor("pynthia_ops");
  let src = "";
  let wid = "";
  const AMOUNT = 150_000;

  await t.step("onboard a member, complete a $1,500 wire, request its return", async () => {
    src = await onboard(partner);
    wid = await sendWire(partner, ops, src, AMOUNT);
    const r = await api("POST", `/payments/wire/${wid}/return`, { reason: "suspected duplicate" }, { key: partner });
    assertEq(r.status, 200, `return request (${body(r)})`);
  });

  await t.step("REJECT the claim: completed again, trail records both reasons, no money moves", async () => {
    const r = await api("POST", `/payments/wire/${wid}/return/resolve`,
      { outcome: "rejected", reason: "funds already withdrawn" }, { key: partner });
    assertEq(r.status, 200, `reject claim (${body(r)})`);
    assertEq(r.body.status, "completed", "status restored");
    const w = await wireRow(wid);
    assertEq(w.status, "completed", "DB status");
    assert(String(w.return_reason).includes("suspected duplicate"), `trail keeps the request reason (${w.return_reason})`);
    assert(String(w.return_reason).includes("rejected: funds already withdrawn"), `trail records the rejection (${w.return_reason})`);
    assertEq(await rowById("bookkeeping_entry", `bke_${wid}_returned`), null, "no reversal entry");
    await settledBalance(partner, src, OPENING - AMOUNT, "money stays sent");
  });
});

// ------------------------------------------- added: cancel, partial, rejection

flow("wires: cancel releases a hold; partial confirm settles for less; an approver can refuse", async (t) => {
  const partner = await actor("partner");
  const ops = await actor("pynthia_ops");
  let src = "";

  await t.step("onboard a member", async () => {
    src = await onboard(partner);
  });

  await t.step("a held wire cannot be returned — cancel is the verb; cancel moves no money", async () => {
    const p = await prepare(partner, src, 300_000);
    assertEq(p.status, 201, `prepare (${body(p)})`);
    const id = String(p.body.id);
    const ret = await api("POST", `/payments/wire/${id}/return`, { reason: "changed mind" }, { key: partner });
    assertEq(ret.status, 409, `return on held wire (${body(ret)})`);
    assertEq(ret.body.type, "invalid_state", "typed refusal");
    const moved = await core().from("wire_transfer").update({ originator: { account_id: `acct_moved_${id}` } }).eq("id", id);
    assertEq(moved.error?.message, "wire_account_is_final", "even the service role cannot move a wire to another account");
    const c = await api("POST", `/payments/wire/${id}/cancel`, {}, { key: partner });
    assertEq(c.status, 200, `cancel (${body(c)})`);
    assertEq(c.body.status, "canceled", "status");
    assertEq((await wireRow(id)).status, "canceled", "DB status");
    assertEq(await rowById("bookkeeping_entry", `bke_${id}_completed`), null, "no movement artifacts");
    assertEq(await rowById("event", `evt_${id}_completed`), null, "no completion event");
    await settledBalance(partner, src, OPENING, "balance untouched");
    const again = await api("POST", `/payments/wire/${id}/cancel`, {}, { key: partner });
    assertEq(again.headers.get("Idempotent-Replayed"), "true", "re-cancel replays");
    const conf = await api("POST", `/payments/wire/${id}/confirm`, {}, { key: partner });
    assertEq(conf.status, 409, `confirm after cancel (${body(conf)})`);
  });

  await t.step("partial confirm: over-the-hold refused; $2,000 of a $5,000 hold settles for $2,000", async () => {
    const p = await prepare(partner, src, 500_000);
    assertEq(p.status, 201, `prepare (${body(p)})`);
    const id = String(p.body.id);
    assertEq((await api("POST", `/payments/wire/${id}/approve`, {}, { key: ops })).status, 200, "approved");
    const over = await api("POST", `/payments/wire/${id}/confirm`, { amount_cents: 600_000 }, { key: partner });
    assertEq(over.status, 400, `over-hold confirm (${body(over)})`);
    assertEq((await wireRow(id)).status, "submitted", "still held after the refusal");
    const c = await api("POST", `/payments/wire/${id}/confirm`, { amount_cents: 200_000 }, { key: partner });
    assertEq(c.status, 200, `partial confirm (${body(c)})`);
    assertEq(c.body.status, "completed", "a partial confirm is terminal");
    const bke = await rowById("bookkeeping_entry", `bke_${id}_completed`);
    assertEq(bke?.amount, 200_000, "bookkeeping records what actually moved");
    const ev = await rowById("event", `evt_${id}_completed`);
    assertEq(ev?.payload?.amount_cents, 200_000, "event: moved amount");
    assertEq(ev?.payload?.held_cents, 500_000, "event: held amount");
    await settledBalance(partner, src, OPENING - 200_000, "only the confirmed amount left");
  });

  await t.step("the second approver REJECTS: the wire can never be confirmed", async () => {
    const p = await prepare(partner, src, 100_000);
    assertEq(p.status, 201, `prepare (${body(p)})`);
    const id = String(p.body.id);
    const ap = await api("POST", `/payments/wire/${id}/approve`, { outcome: "reject", note: "flow: unknown beneficiary" }, { key: ops });
    assertEq(ap.status, 200, `approver rejects (${body(ap)})`);
    assertEq(ap.body.outcome, "reject", "decision");
    const appr = await rowById("payment_approval", `appr_wire_transfer_${id}`);
    assertEq(appr.rejected_by, tokenIdOf(ops, "pynthia_ops"), "rejecter recorded");
    assertEq((await wireRow(id)).dual_control_status, "rejected", "rail row rejected");
    const c = await api("POST", `/payments/wire/${id}/confirm`, {}, { key: partner });
    assertEq(c.status, 409, `confirm after rejection (${body(c)})`);
    assertEq(c.body.type, "dual_control_rejected", "typed refusal");
    await settledBalance(partner, src, OPENING - 200_000, "no money moved");
  });
});

// ------------------------------------------------------------------------ §33

flow("wires: sandbox simulator — network accepts one wire, rejects another", async (t) => {
  const partner = await actor("partner");
  const ops = await actor("pynthia_ops");
  const SIM = "/sandbox/simulate/wire";
  let src = "";
  let acc = "";
  let rej = "";

  await t.step("onboard a member", async () => {
    src = await onboard(partner);
  });

  await t.step("simulated prepare holds; after the second approval the network accepts", async () => {
    const p = await prepare(partner, src, 250_000, { name: "Acme Corp", country: "US" }, SIM);
    assertEq(p.status, 201, `simulated prepare (${body(p)})`);
    assertEq(p.body.status, "submitted", "prepare holds rather than sends");
    acc = String(p.body.id);
    // EPS-06 applies through the simulator too — same writer
    const early = await api("POST", `${SIM}/${acc}/confirm`, {}, { key: partner });
    assertEq(early.status, 409, `simulated confirm before approval (${body(early)})`);
    assertEq((await api("POST", `/payments/wire/${acc}/approve`, {}, { key: ops })).status, 200, "approved");
    const c = await api("POST", `${SIM}/${acc}/confirm`, {}, { key: partner });
    assertEq(c.status, 200, `simulated confirm (${body(c)})`);
    assertEq(c.body.status, "completed", "accepted wire completes");
    await settledBalance(partner, src, OPENING - 250_000, "accepted wire debited");
  });

  await t.step("the network rejects a held wire: reason required, then rejected and the hold released", async () => {
    const p = await prepare(partner, src, 150_000, { name: "Closed Bank", country: "US" }, SIM);
    assertEq(p.status, 201, `simulated prepare 2 (${body(p)})`);
    rej = String(p.body.id);
    const noReason = await api("POST", `${SIM}/${rej}/reject`, {}, { key: partner });
    assertEq(noReason.status, 400, `reasonless rejection (${body(noReason)})`);
    assertEq((await wireRow(rej)).status, "submitted", "still held");
    const r = await api("POST", `${SIM}/${rej}/reject`, { reason: "beneficiary account closed" }, { key: partner });
    assertEq(r.status, 200, `simulated rejection (${body(r)})`);
    assertEq(r.body.status, "rejected", "status");
    const w = await wireRow(rej);
    assertEq(w.status, "rejected", "DB status");
    assertEq(w.return_reason, "beneficiary account closed", "rejection reason retained");
    await settledBalance(partner, src, OPENING - 250_000, "no money moved for the rejected wire");
  });

  await t.step("evidence: zero-amount bookkeeping + wire_transfer.rejected event naming the wire", async () => {
    const bke = await rowById("bookkeeping_entry", `bke_${rej}_rejected`);
    assertEq(bke?.amount, 0, "rejection books no money");
    const ev = await core().from("event").select("code, payload")
      .eq("code", "wire_transfer.rejected").eq("resource_id", rej);
    assertEq((ev.data ?? []).length, 1, "downstream learns the wire is dead");
    assertEq((ev.data![0] as Any).payload?.reason, "beneficiary account closed", "event carries the reason");
    assertEq((ev.data![0] as Any).payload?.released_cents, 150_000, "event carries the released hold");
  });

  await t.step("re-rejecting replays; a COMPLETED wire cannot be rejected — it must be returned", async () => {
    const again = await api("POST", `${SIM}/${rej}/reject`, { reason: "dup notice" }, { key: partner });
    assertEq(again.status, 200, `re-reject (${body(again)})`);
    assertEq(again.headers.get("Idempotent-Replayed"), "true", "replay header");
    const late = await api("POST", `${SIM}/${acc}/reject`, { reason: "too late" }, { key: partner });
    assertEq(late.status, 409, `reject a completed wire (${body(late)})`);
    assertEq(late.body.type, "invalid_state", "typed refusal");
    assert(String(late.body.detail).includes("returned"), "the refusal points at the return path");
    assertEq((await wireRow(acc)).status, "completed", "completed wire untouched");
  });
});

flow("wires: concurrent acceptance returns only the amount settled from a partial hold", async (t) => {
  const partner = await actor("partner");
  const ops = await actor("pynthia_ops");
  const source = await onboard(partner);
  let id = "";
  await t.step("settle $800 of a $2,500 wire and request a return", async () => {
    const p = await prepare(partner, source, 250_000);
    assertEq(p.status, 201, "prepare");
    id = String(p.body.id);
    assertEq((await api("POST", `/payments/wire/${id}/approve`, {}, { key: ops })).status, 200, "approval");
    const c = await api("POST", `/payments/wire/${id}/confirm`, { amount_cents: 80_000 }, { key: partner });
    assertEq(c.status, 200, "partial confirm");
    await settledBalance(partner, source, OPENING - 80_000, "only settlement debited");
    const claim = await api("POST", `/payments/wire/${id}/return`, { reason: "partial settlement claim" }, { key: partner });
    assertEq(claim.status, 200, "claim filed");
  });
  await t.step("competing acceptances, including the uppercase UUID, can only return $800 once", async () => {
    const accept = (wire: string) =>
      api("POST", `/payments/wire/${wire}/return/resolve`, { outcome: "accepted" }, { key: partner });
    const results = await Promise.all([accept(id), accept(id.toUpperCase())]);
    assert(results.some(r => r.status === 200), "an acceptance must succeed");
    for (const r of results) {
      if (r.status === 409) assertEq(r.body.type, "idempotency_request_in_progress", "competing claim");
      else assertEq(r.body.status, "returned", "accepted");
    }
    const replay = await accept(id);
    assertEq(replay.headers.get("Idempotent-Replayed"), "true", "accepted replay");
    await settledBalance(partner, source, OPENING, "original deposit restored exactly");
    for (const state of ["completed", "returned"]) {
      assertEq((await rowById("bookkeeping_entry", `bke_${id}_${state}`))?.amount, 80_000, state);
      assertEq((await rowById("event", `evt_${id}_${state}`))?.payload?.amount_cents, 80_000, state);
    }
  });
});

/** assertEq for lists, which it compares by identity. */
const same = (actual: unknown, expected: unknown, msg: string) => assertEq(JSON.stringify(actual), JSON.stringify(expected), msg);

/** One reading of a wire's hold in the ledger: what was paid from it, what was given back, and every other entry under it. */
async function holdLines(wireId: string, held: number) {
  const url = (Deno.env.get("BLNK_API_URL") ?? "").replace(/\/$/, ""), key = Deno.env.get("BLNK_API_KEY") ?? "";
  assert(url && key, "this flow reads the ledger: BLNK_API_URL + BLNK_API_KEY must be set");
  const search = async (query: Record<string, unknown>): Promise<Any[]> => {
    const r = await fetch(`${url}/search/transactions`, {
      method: "POST", headers: { "X-blnk-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ query_by: "reference", per_page: 20, ...query }), signal: AbortSignal.timeout(15_000),
    });
    const found = await r.json();
    // The deployed ledger answers a search with 201.
    assert(r.ok, `ledger search: HTTP ${r.status} (${JSON.stringify(found).slice(0, 200)})`);
    return (found.hits ?? []).map((h: Any) => h.document);
  };
  const reference = `wire_transfer:${wireId}`;
  let lines: Any[] = [];
  // The index lags a posting by a few seconds. Wait until the whole hold is
  // accounted for, then look once more so a second payment cannot hide.
  for (let i = 0, whole = 0; i < 25 && whole < 2; i++) {
    const hold = (await search({ q: reference })).find((t) => t.reference === reference);
    lines = hold ? await search({ q: "*", filter_by: `parent_transaction:=${hold.transaction_id}` }) : [];
    whole = lines.reduce((sum, t) => sum + Number(t.precise_amount), 0) >= held ? whole + 1 : 0;
    await new Promise((r) => setTimeout(r, whole ? 3000 : 1000));
  }
  const cents = (status: string) => lines.filter((t) => t.status === status).map((t) => Number(t.precise_amount));
  return {
    paid: cents("APPLIED"), back: cents("VOID"), ids: lines.map((t) => String(t.transaction_id)),
    other: lines.map((t) => String(t.status)).filter((status) => status !== "APPLIED" && status !== "VOID"),
  };
}

/** The ledger, the wire's row and its completion event must tell the same story. */
async function oneStory(wireId: string, held: number, sent: number, label: string) {
  const lines = await holdLines(wireId, held);
  same(lines.paid, sent ? [sent] : [], `${label}: the ledger paid once, and only that amount`);
  same(lines.back, sent === held ? [] : [held - sent], `${label}: the rest of the hold went back`);
  same(lines.other, [], `${label}: nothing else under the hold`);
  const row = await core().from("wire_transfer").select("status, release_amount_cents, closing_as").eq("id", wireId).single();
  assertEq(row.error, null, `${label}: row`);
  assertEq(row.data!.status, sent ? "completed" : "canceled", `${label}: status`);
  assertEq(row.data!.release_amount_cents, sent || null, `${label}: amount on the row`);
  const event = await rowById("event", `evt_${wireId}_completed`), entry = await rowById("bookkeeping_entry", `bke_${wireId}_completed`);
  assertEq(event?.payload?.amount_cents ?? null, sent || null, `${label}: amount in the event`);
  assertEq(entry?.amount ?? null, sent || null, `${label}: amount in the books`);
  return lines;
}

const HELD = 5_000, PART = 1_000;

/** Approved $50 wires, and the two ways their partner ends them. */
async function settling() {
  const partner = await actor("partner");
  const ops = await actor("pynthia_ops");
  const ready = async (source: string) => {
    const p = await prepare(partner, source, HELD);
    assertEq(p.status, 201, `prepare (${body(p)})`);
    const id = String(p.body.id);
    assertEq((await api("POST", `/payments/wire/${id}/approve`, {}, { key: ops })).status, 200, "approval");
    return id;
  };
  const confirm = (id: string, cents = PART) =>
    api("POST", `/payments/wire/${id}/confirm`, { amount_cents: cents }, { key: partner });
  const cancel = (id: string) => api("POST", `/payments/wire/${id}/cancel`, {}, { key: partner });
  return { partner, ready, confirm, cancel };
}

flow("wires: simultaneous partial confirms pay once", async (t) => {
  const { partner, ready, confirm } = await settling();

  await t.step("three $10 confirms of a $50 hold, five times", async () => {
    const source = await onboard(partner);
    for (let round = 1; round <= 5; round++) {
      const id = await ready(source);
      const answers = await Promise.all([confirm(id), confirm(id), confirm(id)]);
      assert(answers.some((r) => r.status === 200), `round ${round}: one is sent (${answers.map(body)})`);
      for (const r of answers) {
        if (r.status === 200) assertEq(r.body.status, "completed", `round ${round}: sent`);
        else same([r.status, r.body.type], [409, "release_in_progress"], `round ${round}: the others wait`);
      }
      const lines = await oneStory(id, HELD, PART, `round ${round}`);
      // The ledger names these entries itself, so count them instead.
      assertEq(new Set(lines.ids).size, 2, `round ${round}: one payment and one return, two separate entries`);
      const again = await confirm(id);
      same([again.status, again.headers.get("Idempotent-Replayed")], [200, "true"], `round ${round}: a repeat replays`);
      const other = await confirm(id, PART * 2);
      same([other.status, other.body.type], [409, "release_amount_is_final"], `round ${round}: another amount is refused`);
    }
    await settledBalance(partner, source, OPENING - 5 * PART, "five payments left, not more");
  });
});

/** What a confirm leaves behind when it stops right after its claim: the claim, and nothing in the ledger yet. */
async function claimed(partner: string, id: string): Promise<string> {
  const r = await core().from("wire_transfer")
    .update({ release_by: tokenIdOf(partner, "partner"), release_amount_cents: PART, release_at: new Date().toISOString() })
    .eq("id", id).select("blnk_transaction_id").single();
  assert(!r.error, `claim: ${r.error?.message}`);
  return String(r.data!.blnk_transaction_id);
}

/** Pay part of a hold in the ledger itself, as a confirm whose answer was lost did. */
async function payPart(hold: string) {
  const url = (Deno.env.get("BLNK_API_URL") ?? "").replace(/\/$/, "");
  const r = await fetch(`${url}/transactions/inflight/${hold}`, {
    method: "PUT", headers: { "X-blnk-key": Deno.env.get("BLNK_API_KEY") ?? "", "Content-Type": "application/json" },
    body: JSON.stringify({ status: "commit", precise_amount: PART, skip_queue: true }), signal: AbortSignal.timeout(15_000),
  });
  same([r.status, (await r.json()).status], [200, "APPLIED"], "the ledger paid the part");
}

const CLAIM_WINDOW_MS = 10 * 60_000 + 10_000;

// Waits out the real ten minutes, so it is registered only when asked for.
if (Deno.env.get("WIRE_RETRY_WINDOW") === "1") {
  flow("wires: a partial confirm repeated after its window never pays twice", async (t) => {
    const { partner, ready, confirm, cancel } = await settling();
    const source = await onboard(partner);
    const [unsent, sent] = [await ready(source), await ready(source)];

    await t.step("one confirm stopped before the ledger, one after it: repeats wait", async () => {
      await claimed(partner, unsent);
      const early = await confirm(unsent);
      same([early.status, early.body.type], [409, "release_in_progress"], "too early to say");
      await payPart(await claimed(partner, sent));
      await new Promise((r) => setTimeout(r, CLAIM_WINDOW_MS));
    });
    await t.step("never sent: the repeat releases the hold and pays nothing, then the wire cancels", async () => {
      const r = await confirm(unsent);
      same([r.status, r.body.type], [409, "not_held"], `nothing was sent (${body(r)})`);
      const x = await cancel(unsent);
      same([x.status, x.body.status], [200, "canceled"], `cancel (${body(x)})`);
      const lines = await holdLines(unsent, HELD);
      same([lines.paid, lines.back, lines.other], [[], [HELD], []], "the whole hold went back");
      assertEq(await rowById("event", `evt_${unsent}_completed`), null, "no completion event");
    });
    await t.step("already sent: the repeat finishes the record", async () => {
      const r = await confirm(sent);
      same([r.status, r.body.status], [200, "completed"], `finished (${body(r)})`);
      await oneStory(sent, HELD, PART, "sent once");
      await settledBalance(partner, source, OPENING - PART, "one payment left");
    });
  });
}

flow("wires: a cancel racing a confirm never hides a payment", async (t) => {
  const { partner, ready, confirm, cancel } = await settling();

  await t.step("a $10 confirm racing a cancel, eight times", async () => {
    const source = await onboard(partner);
    let sent = 0;
    for (let round = 1; round <= 8; round++) {
      const id = await ready(source);
      // Alternate who starts first, so both can win.
      const later = <T>(run: () => Promise<T>) => new Promise((r) => setTimeout(r, round * 15)).then(run);
      const [c, x] = await Promise.all(round % 2 ? [confirm(id), later(() => cancel(id))] : [later(() => confirm(id)), cancel(id)]);
      const paid = c.status === 200;
      assert(paid !== (x.status === 200), `round ${round}: exactly one wins (${body(c)} | ${body(x)})`);
      if (paid) {
        sent++;
        assert(["release_in_progress", "already_released", "invalid_state"].includes(x.body.type), `round ${round}: cancel refused (${body(x)})`);
      } else {
        assert(["wire_closing", "not_held", "invalid_state"].includes(c.body.type), `round ${round}: confirm refused (${body(c)})`);
      }
      await oneStory(id, HELD, paid ? PART : 0, `round ${round}`);
      const status = paid ? "completed" : "canceled";
      for (const next of ["submitted", "completed", "canceled", "rejected"].filter((s) => s !== status)) {
        const moved = await core().from("wire_transfer").update({ status: next }).eq("id", id);
        assertEq(moved.error?.message, "invalid_state", `round ${round}: ${status} cannot become ${next}`);
      }
    }
    await settledBalance(partner, source, OPENING - sent * PART, "only the confirmed wires left");
  });
});
