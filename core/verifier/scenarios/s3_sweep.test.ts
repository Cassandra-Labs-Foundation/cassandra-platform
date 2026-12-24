// Scenario 3: sweep to program banks (Summit Bio).
//
// Source: the 11-29 scenarios docx, scenario 3. Framework v0.6 and the
// "Scenarios & Eval" card keep sweep OUT of the pilot ("show it as a later
// step"), so every sweep gap here is expected and none blocks the pilot. The
// file exists so the later build has its acceptance test already written; the
// payment checks (steps 6-7) are pilot features and are measured now.
//
// The core has no sweep operation, live or proposed. The routes below
// (/sweep/...) are PLACEHOLDER names chosen by this test: per the repo rule they
// must be declared in core/core-api.yaml before anything implements them, and
// the names may change there. The coverage report marks each call to a route
// that is not in the spec. Example values: 25 program banks, $240,000 per bank,
// Program Bank 7 excluded, $6,000,000 starting balance.
import {
  api, assert, assertEq, business, cast, dollars, prepareWire, releaseHeld, rowById, scenario, show, uid, verify,
} from "./support.ts";

const DELTA = { name: "Delta Research LLC", country: "US", routing_number: "021000021", account_number: "9900112233" };

scenario("s3", "scenario 3 (post-pilot): Summit Bio sweeps above $240,000 across 24 program banks and pays from it", async (s) => {
  const c = await cast();
  const run = uid();
  let summit = "", account = "", enrollment = "", wire = "";

  await s.step("0", "fixture: Summit Bio with $6,000,000 in its operating account", [], async (x) => {
    await x.check("Summit Bio is verified and its account opened", {}, async () => {
      summit = await business(c.client, `Summit Bio Inc. ${run}`);
      await verify(c.client, summit, "middesk");
      const a = await api("POST", "/accounts", {
        entity_id: summit, account_type: "checking", opening_deposit_cents: dollars(6_000_000),
      }, { key: c.client });
      assertEq(a.status, 201, `account (${show(a)})`);
      account = String(a.body.id);
      assertEq(a.body.status, "pending", "bank approval required before funding");
      const decision = await api("POST", `/account-openings/${account}/approve`,
        { reason: "Business verification complete, operating account approved" }, { key: c.bank });
      assertEq(decision.status, 200, `bank approval (${show(decision)})`);
      assertEq(decision.body.status, "open", "operating account available");
    });
  });

  await s.step("1", "the sweep cannot start before Dan signs the disclosure", ["MKT-2", "MKT-3"], async (x) => {
    await x.check("enrolment without the signed disclosure is refused", { gap: "G13" }, async () => {
      const r = await api("POST", "/sweep/enrollments", { account_id: account, target_balance_cents: dollars(240_000) }, { key: c.client });
      assertEq(r.status, 409, `sweep enrolment (${show(r)})`);
    });
    await x.check("enrolment with the signed disclosure is accepted", { gap: "G13" }, async () => {
      const r = await api("POST", "/sweep/enrollments", {
        account_id: account, target_balance_cents: dollars(240_000), disclosure_signed_by: "Dan Wu",
      }, { key: c.client });
      assertEq(r.status, 201, `enrolment (${show(r)})`);
      enrollment = String(r.body.id ?? r.body.data?.id);
    });
  });

  await s.step("2", "Program Bank 7 is excluded because Summit Bio already banks there", ["MKT-3"], async (x) => {
    await x.check("a program bank can be excluded for this client", { gap: "G13" }, async () => {
      const r = await api("POST", `/sweep/enrollments/${enrollment}/exclusions`,
        { program_bank: "program_bank_7", reason: "client's own deposits there" }, { key: c.client });
      assertEq(r.status, 201, `exclusion (${show(r)})`);
    });
  });

  await s.step("3", "end of day: $5,760,000 out, $240,000 at each of 24 banks, none at Bank 7, none above $240,000", ["REC-2"], async (x) => {
    await x.check("the end-of-day sweep places $240,000 at each of 24 banks, none at Bank 7", { gap: "G13" }, async () => {
      const r = await api("POST", "/sweep/runs", { as_of: new Date().toISOString().slice(0, 10) }, { key: c.analyst });
      assertEq(r.status, 201, `sweep run (${show(r)})`);
      const placements = (r.body.placements ?? []) as { program_bank: string; amount_cents: number }[];
      assertEq(placements.length, 24, "24 program banks");
      assert(placements.every((p) => p.amount_cents <= dollars(240_000)), "no bank above $240,000");
      assert(!placements.some((p) => p.program_bank === "program_bank_7"), "Bank 7 excluded");
    });
  });

  await s.step("4", "Dan sees one total of $6,000,000: $240,000 operating and $5,760,000 in sweep, by bank", ["MKT-3"], async (x) => {
    await x.check("the account read shows the sweep balance by bank", { gap: "G13" }, async () => {
      const r = await api("GET", `/accounts/${account}`, undefined, { key: c.client });
      assertEq(r.body.sweep_balance, dollars(5_760_000), "sweep balance");
    });
  });

  await s.step("5", "the daily three-way reconciliation opens an owned exception for each difference", ["REC-2", "REC-3"], async (x) => {
    await x.check("a sweep reconciliation runs and opens owned exceptions", { gap: "G13" }, async () => {
      const r = await api("POST", "/sweep/reconciliations", {}, { key: c.analyst });
      assertEq(r.status, 201, `reconciliation (${show(r)})`);
    });
  });

  await s.step("6", "a $1.2M wire to Delta counts the sweep as available and waits for a second approver", ["PAY-2", "PAY-3"], async (x) => {
    x.require(account, "Summit Bio's account");
    const r = await prepareWire(c.client, account, dollars(1_200_000), DELTA, "Research contract, invoice DR-77");
    wire = String(r.body.id ?? "");
    await x.check("the wire is accepted and waits, not refused", {}, async () => {
      assertEq(r.status, 201, `prepare (${show(r)})`);
      assert(["submitted", "in_review"].includes(r.body.status), `status ${r.body.status}`);
    });
    await x.check("it goes straight to the second approver (Summit Bio's own limit covers it)", { gap: "G1" }, async () => {
      assertEq(r.body.status, "submitted", "held by the fixed $25,000 daily limit");
    });
    await x.check("the sweep balance counts as available for it", { gap: "G13" }, async () => {
      const acct = await api("GET", `/accounts/${account}`, undefined, { key: c.client });
      assert(acct.body.sweep_balance !== undefined, "no sweep balance to count");
    });
  });

  await s.step("7", "Lily approves; $240,000 returns from each of five program banks", ["PAY-2"], async (x) => {
    x.require(wire, "the $1.2M wire");
    if ((await rowById("wire_transfer", wire))?.status === "in_review") {
      await x.check("held wire released through the limit exception", {
        standIn: "the fixed $25,000 limit held it (G1); released so the approval can be measured",
      }, async () => {
        await releaseHeld(c, wire);
      });
    }
    await x.check("a second person approves and the preparer sends", { standIn: "a TFE analyst token plays Lily (G4)" }, async () => {
      const ap = await api("POST", `/payments/wire/${wire}/approve`, {}, { key: c.analyst });
      assertEq(ap.status, 200, `approval (${show(ap)})`);
      const cf = await api("POST", `/payments/wire/${wire}/confirm`, {}, { key: c.client });
      assertEq(cf.status, 200, `sent (${show(cf)})`);
    });
    await x.check("$240,000 returns from each of five program banks", { gap: "G13" }, async () => {
      const r = await api("GET", `/accounts/${account}`, undefined, { key: c.client });
      assertEq(r.body.sweep_balance, dollars(4_560_000), "sweep returns");
    });
  });

  await s.step("8", "month end: interest at the bank's approved rate, shown per program bank on the statement", ["MKT-3"], async (x) => {
    let r: Awaited<ReturnType<typeof api>> | null = null;
    await x.check("the monthly statement is produced", {}, async () => {
      r = await api("POST", "/deposits/statements", {
        account_ref: account, period: "2026-12",
        opening_balance_cents: dollars(6_000_000), closing_balance_cents: dollars(4_800_000),
      }, { key: c.analyst });
      assertEq(r.status, 201, `statement (${show(r)})`);
    });
    await x.check("the statement shows interest per program bank", { gap: "G13" }, async () => {
      assert(Array.isArray(r?.body?.data?.program_banks), "no program-bank lines");
    });
  });
  for (const [k, v] of Object.entries({ run, summit, account, wire })) s.fact(k, v);
});
