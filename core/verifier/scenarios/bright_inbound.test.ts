// Provisional supplement to step 10. Run beside s1, outside its scorecard.
// The legacy business is independent of the Bright application and its holds.
import { flow } from "../flows/helpers.ts";
import { brightProject } from "./bright_clients.ts";
import {
  addOwner, type Any, api, assert, assertEq, business, cast, core, dollars, person, rowById, settledBalance, uid,
} from "./support.ts";

function denied(result: { status: number }, why: string) {
  assert([403, 404].includes(result.status), `${why}: HTTP ${result.status}`);
}

function dated(value: unknown): number {
  assert(typeof value === "string" && value.includes("T") && Number.isFinite(Date.parse(value)), "need dated evidence");
  return Date.parse(String(value));
}

function screen(row: Any) {
  assertEq(row.ofac_result, "clear", "sender screened clear");
  const ref = row.screening_reference;
  assert(typeof ref === "string" && ref.trim() && !/simulat|mock|stub|attest|placeholder|unavailable|pending|unknown/i.test(ref),
    "real screening reference required");
  assert(!row.simulated && !row.attested_by && !row.screening?.simulated && !row.screening?.attested_by,
    "no synthetic screening or self-attestation");
  return dated(row.reviewed_at);
}

flow("Bright funding: RiverBank receives Oak and Pine once and holds an excess receipt", async () => {
  brightProject();
  const c = await cast();
  const run = uid();
  const company = await business(c.client, `E2E independent funding demo ${run}`);
  const first = await person(c.client, `E2E first owner ${run}`);
  const second = await person(c.client, `E2E second owner ${run}`);
  await addOwner(c.client, company, first, 60);
  await addOwner(c.client, company, second, 40);
  const cdd = `cdd_${company}`;
  const activity = {
    funding_round_cents: dollars(750_000), monthly_payroll_cents: dollars(45_000), vendors: "domestic",
  };
  const filed = await api("POST", "/records/cdd-profiles", {
    id: cdd, entity_id: company, risk_tier: "low", expected_activity: activity,
    per_wire_limit_cents: dollars(50_000), reasons: "E2E domestic operating business receiving one funding round",
  }, { key: c.analyst });
  assertEq(filed.status, 201, "file expected round");
  const application = await api("POST", "/accounts", {
    entity_id: company, account_type: "checking",
  }, { key: c.client });
  assertEq(application.status, 201, "submit independent business checking");
  assertEq(application.body.status, "pending", "bank approval required");
  const account = application.body.id;
  assert(account && application.body.entity_id === company, "correct application");
  const approved = await api("POST", `/account-openings/${account}/approve`, {
    reason: "E2E independent legacy business checking for demo receipts",
  }, { key: c.bank });
  assertEq(approved.status, 200, "independent bank approval required before the wire walk");
  const opening = await rowById("account_opening", account);
  assert(opening?.approved_by && dated(opening.approved_at) && !opening.identity_hold, "bank decision without identity hold");
  assertEq(opening.opening_deposit_cents, null, "no seeded funds");
  const destination = await rowById("account", account);
  assertEq(destination?.entity_id, company, "legal owner");
  assertEq(destination.account_type, "checking", "product");
  assertEq(destination.status, "open", "open destination");
  const profile = await api("GET", `/records/cdd-profiles?entity_id=${company}`, undefined, { key: c.bank });
  assertEq(profile.status, 200, "bank retrieves expected activity");
  assertEq(profile.body.data[0]?.id, cdd, "correct customer profile");
  for (const [field, value] of Object.entries(activity)) {
    assertEq(profile.body.data[0].expected_activity?.[field], value, field);
  }

  const route = "/inbound-wires";
  const balance = (amount: number) => settledBalance(c.client, account, dollars(amount), "customer available balance");
  const count = async (n: number) => {
    const result = await core().from("inbound_wire").select("id").eq("account_id", account);
    assert(!result.error, "read bank receipt register");
    assertEq(result.data?.length, n, "one saved receipt per distinct instruction");
  };
  const events = async (id: string) => {
    const r = await core().from("event").select("id, code, payload, provenance, created_at")
      .eq("resource_id", `inbound_wire:${id}`);
    assert(!r.error, "read receipt history");
    return (r.data ?? []) as Any[];
  };
  const postings = (history: Any[]) => history.filter((e) => e.code === "inbound_wire.credited");
  const alerts = (history: Any[]) => history.filter((e) => e.code === "bsa_alert.created");
  const credit = async (id: string, amount: number) => {
    const saved = await rowById("inbound_wire", id);
    assertEq(saved?.status, "credited", "posted receipt");
    assertEq(saved.amount_cents, dollars(amount), "unchanged principal");
    assertEq(saved.activity_result, "within_expectation", "within round");
    assert(screen(saved) <= dated(saved.credited_at), "screened before posting");
    assert(saved.transaction_id && !saved.alert_id, "one ledger reference and no alert");
    const history = await events(id);
    assertEq(alerts(history).length, 0, "no funding alert");
    const evidence = postings(history);
    assertEq(evidence.length, 1, "one dated credit event");
    dated(evidence[0].created_at);
    assertEq(evidence[0].provenance, "demo", "demo posting only");
    assertEq(evidence[0].payload?.amount_cents, dollars(amount), "auditable credit amount");
    assertEq(evidence[0].payload?.transaction_id ?? evidence[0].payload?.blnk_transaction_id,
      saved.transaction_id, "ledger reference on separate event");
    return saved.transaction_id;
  };
  await balance(0);
  const receive = async (name: string, amount: number, before: number, priorCount: number) => {
    const body = {
      account_id: account, reference: `E2E-${run}-${amount}`, amount_cents: dollars(amount),
      originator: { name, country: "US" },
    };
    const send = (key: string, idem = uid()) => api("POST", route, body, { key, idem });
    denied(await send(c.client), "customer cannot self-credit");
    denied(await send(c.analyst), "TFE analyst cannot record bank receipt");
    denied(await send(c.compliance), "investigator cannot record bank receipt");
    await count(priorCount);
    await balance(before);
    const idem = uid();
    const response = await send(c.bank, idem);
    assertEq(response.status, 201, "bank records receipt");
    const id = response.body.id;
    assert(id, "bank receipt id");
    const held = amount > 750_000;
    const after = held ? before : before + amount;
    await balance(after);
    const retry = await send(c.bank, idem);
    assert([200, 201].includes(retry.status) && retry.body.id === id, "same request returns original receipt");
    const duplicate = await send(c.bank);
    assert(duplicate.status === 409 || ([200, 201].includes(duplicate.status) && duplicate.body.id === id),
      "fresh request key cannot duplicate reference");
    const conflict = await api("POST", route, { ...body, amount_cents: body.amount_cents + 1 }, { key: c.bank });
    assertEq(conflict.status, 409, "reference with altered amount refused");
    await count(priorCount + 1);
    await balance(after);
    const row = await rowById("inbound_wire", id);
    assertEq(row?.reference, body.reference, "wire reference");
    assertEq(row.account_id, account, "credit destination");
    assertEq(row.amount_cents, body.amount_cents, "received amount");
    assertEq(row.originator?.name, name, "actual sender");
    assertEq(row.originator?.country, "US", "sender country");
    assertEq(row.provenance, "demo", "demo receipt only");
    assertEq(row.cdd_profile_id, cdd, "compared against recipient profile");
    screen(row);
    return row;
  };

  const oak = await receive("Oak Ventures LP", 500_000, 0, 0);
  const oakTx = await credit(oak.id, 500_000);
  const pine = await receive("Pine Angels LLC", 250_000, 500_000, 1);
  const pineTx = await credit(pine.id, 250_000);
  assert(oakTx !== pineTx && oak.id !== pine.id, "distinct receipts and postings");
  const excess = await receive("Pine Angels LLC", 750_001, 750_000, 2);
  assertEq(excess.status, "in_review", "above-round funds held");
  assertEq(excess.activity_result, "above_expectation", "excess identified");
  assert(excess.alert_id && !excess.transaction_id && !excess.credited_at, "linked alert without credit");
  const history = await events(excess.id);
  assertEq(postings(history).length, 0, "no credit event for held funds");
  const linked = alerts(history);
  assertEq(linked.length, 1, "single funding alert event on excess receipt");
  dated(linked[0].created_at);
  assertEq(linked[0].provenance, "demo", "demo alert event only");
  const alert = await rowById("bsa_alert", excess.alert_id);
  assertEq(alert?.event_id, linked[0].id, "alert links to this receipt");
  assertEq(alert.status, "open", "waiting for review");
  assertEq(alert.provenance, "demo", "demo alert only");
  const sendBack = (key: string) => api("POST", `${route}/${excess.id}/return`, {
    reason: "E2E excess amount exceeds declared round",
  }, { key });
  denied(await sendBack(c.client), "customer cannot return the held receipt");
  denied(await sendBack(c.analyst), "analyst cannot return the held receipt");
  assertEq((await rowById("inbound_wire", excess.id))?.status, "in_review", "hold retained");
  await balance(750_000);
  assertEq((await sendBack(c.bank)).status, 200, "bank records demo return");
  const closed = await api("POST", `/bsa/alerts/${alert.id}/triage`, {
    outcome: "resolved", note: "E2E bank returned above-round receipt",
  }, { key: c.compliance });
  assertEq(closed.status, 200, "investigator records outcome");
  assertEq((await rowById("bsa_alert", alert.id))?.status, "closed", "review filed");
  const returned = await rowById("inbound_wire", excess.id);
  assertEq(returned?.status, "returned", "receipt returned");
  assert(!returned.transaction_id && !returned.credited_at, "returned funds never credited");
  assertEq(postings(await events(excess.id)).length, 0, "no posting even after return");
  assertEq(await credit(oak.id, 500_000), oakTx, "original Oak posting preserved");
  assertEq(await credit(pine.id, 250_000), pineTx, "original Pine posting preserved");
  await count(3);
  await balance(750_000);
});
