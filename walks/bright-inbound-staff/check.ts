// Independent staff supplement. Run from the repo root with the isolated staff launcher.
import { ENABLED, flow } from "../../core/verifier/flows/helpers.ts";
import { brightProject } from "../../core/verifier/scenarios/bright_clients.ts";
import {
  addOwner, api, assert, assertEq, business, cast, dollars, person, rowById, settledBalance, uid,
} from "../../core/verifier/scenarios/support.ts";

assert(ENABLED, "missing demo credentials");
flow("Bright inbound staff: reconcile posted, held and returned funds in both seats", async () => {
  brightProject();
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol === "http:" &&
    !url.username && !url.password, "use the isolated local console");
  const env: Record<string, string> = { CONSOLE_URL: url.origin };
  for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
    const value = Deno.env.get(key);
    if (value) env[key] = value;
  }
  const c = await cast();
  const bank = { key: c.bank };
  const run = uid();
  const name = "E2E independent staff funding " + run;
  const entity_id = await business(c.client, name);
  for (const pct of [60, 40]) {
    await addOwner(c.client, entity_id, await person(c.client, name + " owner " + pct), pct);
  }
  const profile = await api("POST", "/records/cdd-profiles", {
    id: "cdd_" + entity_id, entity_id, risk_tier: "low", per_wire_limit_cents: dollars(50_000),
    reasons: "E2E staff reconciliation of a domestic funding round",
    expected_activity: { funding_round_cents: dollars(750_000), monthly_payroll_cents: dollars(45_000), vendors: "domestic" },
  }, { key: c.analyst });
  assertEq(profile.status, 201, "file expected round");
  const application = await api("POST", "/accounts", { entity_id, account_type: "checking" }, { key: c.client });
  assertEq(application.status, 201, "apply for checking");
  assertEq(application.body.status, "pending", "bank approval required");
  const account = application.body.id;
  const approval = await api("POST", "/account-openings/" + account + "/approve", {
    reason: "E2E independent checking for staff funding reconciliation",
  }, bank);
  assertEq(approval.status, 200, "bank approves checking");
  assertEq((await rowById("account", account))?.entity_id, entity_id, "correct business");
  const receipts: { id: string; sender: string; cents: number; reviewed: string; status: string }[] = [];
  async function reopen(available: number) {
    await settledBalance(c.client, account, dollars(available), "customer available balance");
    const facts = { name, account, receipts, balance: dollars(available) };
    const browser = new Deno.Command("node", {
      args: ["walks/bright-inbound-staff/check.cjs", JSON.stringify(facts)],
      clearEnv: true, env, stdout: "inherit", stderr: "inherit",
    });
    assert((await browser.output()).success, "staff could not reconcile " + receipts.length + " incoming receipts");
  }
  async function receive(sender: string, amount: number, held = false) {
    const cents = dollars(amount);
    const reference = "E2E-" + run + "-" + amount;
    const result = await api("POST", "/inbound-wires", {
      account_id: account, reference, amount_cents: cents, originator: { name: sender, country: "US" },
    }, bank);
    assertEq(result.status, 201, "bank receives " + sender);
    const id = result.body.id;
    const row = await rowById("inbound_wire", id);
    assertEq(row?.account_id, account, "receipt belongs to destination");
    assertEq(row.reference, reference, "original instruction");
    assertEq(row.provenance, "demo", "demo receipt");
    assertEq(row.amount_cents, cents, "original amount");
    assertEq(row.originator?.name, sender, "original sender");
    assertEq(row.ofac_result, "clear", "clear sender result");
    assert(row.screening_reference && Number.isFinite(Date.parse(row.reviewed_at)), "dated screening");
    assertEq(row.cdd_profile_id, "cdd_" + entity_id, "recipient profile");
    assertEq(row.activity_result, held ? "above_expectation" : "within_expectation", "activity comparison");
    assertEq(row.status, held ? "in_review" : "credited", "bank disposition");
    if (held) {
      assert(row.alert_id && !row.transaction_id && !row.credited_at, "alert without credit");
      assertEq((await rowById("bsa_alert", row.alert_id))?.status, "open", "review outstanding");
    } else {
      assert(row.transaction_id && !row.alert_id && Date.parse(row.reviewed_at) <= Date.parse(row.credited_at),
        "posted after screening without an alert");
    }
    receipts.push({ id, sender, cents, reviewed: row.reviewed_at, status: row.status });
    return row;
  }

  await reopen(0);
  const oak = await receive("Oak Ventures LP", 500_000);
  await reopen(500_000);
  const pine = await receive("Pine Angels LLC", 250_000);
  assert(oak.transaction_id !== pine.transaction_id, "distinct credits");
  await reopen(750_000);
  const excess = await receive("Pine Angels LLC", 750_001, true);
  try {
    await reopen(750_000);
  } finally {
    // Close only this run's test hold, including when a screen check fails.
    const returned = await api("POST", "/inbound-wires/" + excess.id + "/return", {
      reason: "E2E excess amount exceeds declared round",
    }, bank);
    assertEq(returned.status, 200, "bank returns held receipt");
    const closed = await api("POST", "/bsa/alerts/" + excess.alert_id + "/triage", {
      outcome: "resolved", note: "E2E bank returned above-round receipt",
    }, { key: c.compliance });
    assertEq(closed.status, 200, "investigator resolves alert");
  }
  assertEq((await rowById("bsa_alert", excess.alert_id))?.status, "closed", "review filed");
  const final = await rowById("inbound_wire", excess.id);
  assertEq(final?.status, "returned", "excess returned");
  assert(!final.transaction_id && !final.credited_at, "returned without credit");
  for (const original of [oak, pine]) {
    const saved = await rowById("inbound_wire", original.id);
    assertEq(saved?.status, "credited", "original credit retained");
    assertEq(saved.transaction_id, original.transaction_id, "original posting retained");
  }
  receipts[2].status = "returned";
  await reopen(750_000);
});
