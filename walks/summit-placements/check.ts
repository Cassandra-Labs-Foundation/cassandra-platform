import { flow } from "../../core/verifier/flows/helpers.ts";
import {
  type Any, api, assert, assertEq, core, dollars, rowById, settledBalance, uid,
} from "../../core/verifier/scenarios/support.ts";
import { access, dated, demo, refused, staff } from "./access.ts";

const total = dollars(6_000_000);
const target = dollars(240_000);
const sweep = dollars(5_760_000);
const network = Array.from({ length: 25 }, (_, i) => "program_bank_" + (i + 1));
const omit = "program_bank_7";
const reason = "Summit Bio already has deposits at Program Bank 7";
const day = () => new Date().toISOString().slice(0, 10);
const invalid = [400, 403, 404, 409, 422];

// All positive writes use the demo API. Database access here is evidence-only.
export async function makeSummit() {
  const s = await access();
  const { c, run, account, profile } = s;
  try {
    const body = {
      account_id: account, reference: "E2E-Summit-Series-A-" + run, amount_cents: total,
      originator: { name: "E2E Summit Series A investor", country: "US" },
    };
    const receive = (key: string) => api("POST", "/inbound-wires", body, { key });
    for (const key of [c.client, c.analyst, s.dan.key, s.lily.key]) refused(await receive(key), "bank-only receipt");
    await settledBalance(c.client, account, 0, "unauthorized receipts post nothing");
    const r = await receive(c.bank);
    assertEq(r.status, 201, "bank records Series A funds");
    assertEq(r.body.status, "credited", "bank posted the demo receipt");
    const receipt: string = r.body.id;
    assert(receipt, "incoming receipt identifier");
    const saved = await rowById("inbound_wire", receipt);
    assert(saved?.status === "credited" && saved.provenance === "demo" && saved.account_id === account &&
      saved.reference === body.reference && saved.originator?.name === body.originator.name, "same customer and funding source");
    assert(saved.cdd_profile_id === profile.id && saved.activity_result === "within_expectation" &&
      saved.amount_cents === total && saved.transaction_id && !saved.alert_id && dated(saved.credited_at), "posted principal");
    const receipts = await core().from("inbound_wire").select("id").eq("account_id", account);
    assert(!receipts.error && receipts.data?.length === 1 && receipts.data[0].id === receipt, "single receipt");
    const event = await core().from("event").select("payload,provenance,created_at")
      .eq("resource_id", "inbound_wire:" + receipt).eq("code", "inbound_wire.credited").single();
    const payload = event.data?.payload;
    assert(!event.error && event.data?.provenance === "demo" && dated(event.data.created_at) &&
      payload?.amount_cents === total && (payload.transaction_id ?? payload.blnk_transaction_id) === saved.transaction_id,
      "funding has a separate dated posting record");
    await settledBalance(c.client, account, total, "entire round reached the operating account");
    return { ...s, receipt, asOf: day() };
  } catch (error) {
    await s.close();
    throw error;
  }
}
type Summit = Awaited<ReturnType<typeof makeSummit>>;
const viewPath = (s: Summit) => "/accounts/" + s.account + "/sweep";
const enrollmentPath = "/sweep/enrollments";
const runPath = "/sweep/runs";
const runInput = (s: Summit) => ({ account_id: s.account, as_of: s.asOf });
const run = (s: Summit, key: string, extra: Any = {}, idem = uid()) =>
  api("POST", runPath, { ...runInput(s), ...extra }, { key, idem });

async function view(s: Summit, key = s.dan.key) {
  const r = await api("GET", viewPath(s), undefined, { key });
  assertEq(r.status, 200, "reopen Summit sweep");
  assertEq(r.body.account_id, s.account, "own account");
  assertEq(r.body.total_balance_cents, total, "one unchanged customer total");
  return r.body;
}
async function untouched(s: Summit) {
  const info = await view(s);
  assertEq(info.operating_balance_cents, total, "entire principal still operating");
  assertEq(info.sweep_balance_cents, 0, "no sweep yet");
  assert(!info.run_id && Array.isArray(info.placements) && !info.placements.length, "no placements");
  await settledBalance(s.c.client, s.account, total, "no early debit");
  return info;
}
function terms(body: Any) {
  const d = body.disclosure;
  assert(d?.version && typeof d.text === "string" && Array.isArray(d.program_banks), "versioned disclosure");
  assertEq(d.program_banks.length, network.length, "all 25 banks disclosed");
  for (const bank of network) {
    assert(d.program_banks.some((r: Any) => r.program_bank === bank && r.amount_limit_cents === target),
      "correct network and example cap at " + bank);
  }
  const text = d.text.replace(/\s+/g, " ");
  assert(/FDIC/i.test(text) && /each bank|per bank|same bank/i.test(text) && /deposit/i.test(text) &&
    /aggregat|combined|count|together/i.test(text), "discuss overlapping deposits at each bank");
  assert(/return|comes back|come back/i.test(text) && /same.day|business day|cutoff/i.test(text), "example return terms");
  assert(/TFE is not a bank/i.test(text) && /does not (provide|offer) (FDIC )?insurance/i.test(text), "TFE limitations");
  assert(/post.pilot|demo|illustrative/i.test(text), "example terms clearly scoped");
  return d.version as string;
}
const instruction = (s: Summit, version: string) => ({
  account_id: s.account, target_balance_cents: target, disclosure_version: version,
});
const enroll = (key: string, body: Any) => api("POST", enrollmentPath, body, { key });

export async function unsigned(s: Summit) {
  const before = await untouched(s);
  assert(!before.enrollment, "no earlier enrollment");
  const version = terms(before);
  const request = instruction(s, version);
  const signedRequest = { ...request, accept_disclosure: true };
  for (const key of [s.c.client, s.c.analyst, s.c.bank, s.lily.key]) {
    refused(await enroll(key, signedRequest), "only Dan may sign");
  }
  refused(await enroll(s.dan.key, request), "cannot enroll without signature", [400, 409, 422]);
  refused(await enroll(s.dan.key, { ...signedRequest, disclosure_version: version + "-wrong" }), "wrong terms", invalid);
  refused(await enroll(s.dan.key, { ...signedRequest, signed_by: s.lily.person }), "cannot assert another signer", invalid);
  refused(await run(s, s.c.bank), "bank cannot run before signature", [403, 404, 409]);
  assert(!(await untouched(s)).enrollment, "no activation without signature");
}

function signature(s: Summit, body: Any, id: string, version: string) {
  const e = body.enrollment;
  assert(e?.id === id && e.target_balance_cents === target && e.signed_by === s.dan.person && dated(e.signed_at) &&
    e.disclosure_version === version, "same authentic signer, terms and operating target");
  return e;
}

export async function signed(s: Summit): Promise<string> {
  const version = terms(await untouched(s));
  const result = await enroll(s.dan.key, { ...instruction(s, version), accept_disclosure: true });
  assertEq(result.status, 201, "Dan signs");
  const id = result.body.id;
  assert(id, "enrollment identifier");
  const saved = signature(s, await untouched(s), id, version);
  assertEq(saved.exclusions.length, 0, "no exclusions until Dan acts");
  return id;
}
function excluded(s: Summit, body: Any, id: string, version: string) {
  const e = signature(s, body, id, version);
  assertEq(e.exclusions.length, 1, "one durable exclusion");
  const x = e.exclusions[0];
  assert(x.program_bank === omit && x.reason === reason && x.excluded_by === s.dan.person &&
    dated(x.excluded_at) >= dated(e.signed_at), "Dan excluded Bank 7 after signing");
  return x;
}
export async function exclude(s: Summit, enrollmentId: string) {
  const before = await untouched(s);
  const version = terms(before);
  const path = enrollmentPath + "/" + encodeURIComponent(enrollmentId) + "/exclusions";
  const excludeBank = (key: string, program_bank = omit) => api("POST", path, { program_bank, reason }, { key });
  for (const key of [s.c.client, s.c.bank, s.c.analyst, s.c.compliance, s.lily.key]) {
    refused(await excludeBank(key), "no proxy exclusions");
  }
  refused(await excludeBank(s.dan.key, "program_bank_26"), "outside the network", invalid);
  assertEq((await untouched(s)).enrollment.exclusions.length, 0, "no unauthorized exclusions");
  const r = await excludeBank(s.dan.key);
  assertEq(r.status, 201, "record Summit's exclusion");
  excluded(s, await untouched(s), enrollmentId, version);
}
async function bankOnly(s: Summit) {
  for (const key of [s.c.client, s.c.analyst, s.c.compliance, s.dan.key, s.lily.key]) {
    refused(await run(s, key), "only the bank initiates the run");
  }
  refused(await run(s, s.c.bank, { placements: [{ program_bank: omit, amount_cents: sweep }] }),
    "no user-supplied placement instructions", invalid);
  const state = await untouched(s);
  excluded(s, state, state.enrollment.id, terms(state));
  assertEq(day(), s.asOf, "run on one demo business date");
}
export async function placeOnce(s: Summit): Promise<string> {
  await bankOnly(s);
  const original = (await view(s)).enrollment;
  const result = await run(s, s.c.bank);
  assertEq(result.status, 201, "bank posts end-of-day placement");
  const id = result.body.id;
  assert(id, "posted run identifier");
  await settledBalance(s.c.client, s.account, target, "operating balance after debit");
  const posted = await read(s, id);
  assert(posted.enrollment.id === original.id && posted.enrollment.signed_at === original.signed_at &&
    posted.enrollment.disclosure_version === original.disclosure_version &&
    posted.enrollment.exclusions[0].excluded_at === original.exclusions[0].excluded_at, "original signature and exclusion retained");
  return id;
}
export const place = placeOnce;
function allocations(rows: Any[]) {
  assert(Array.isArray(rows) && rows.length === 24, "24 posted placements");
  for (const bank of network.filter(name => name !== omit)) {
    assert(rows.some(p => p.program_bank === bank && p.amount_cents === target), "exact amount at " + bank);
  }
  assertEq(rows.reduce((sum, p) => sum + p.amount_cents, 0), sweep, "sum of placements");
}
export async function read(s: Summit, runId: string) {
  await settledBalance(s.c.client, s.account, target, "ledger operating balance");
  const customer = await view(s);
  const version = terms(customer);
  const enrollment = customer.enrollment.id;
  const exclusion = excluded(s, customer, enrollment, version);
  for (const body of [customer, await view(s, s.c.bank), await view(s)]) {
    assertEq(body.run_id, runId, "same run after reopening");
    assertEq(body.operating_balance_cents, target, "operating");
    assertEq(body.sweep_balance_cents, sweep, "swept");
    assertEq(body.operating_balance_cents + body.sweep_balance_cents, body.total_balance_cents, "conserved principal");
    allocations(body.placements);
    excluded(s, body, enrollment, version);
  }
  const postings = await core().from("sweep_run").select("*").eq("account_id", s.account).eq("as_of", s.asOf);
  assert(!postings.error && postings.data?.length === 1, "single persisted run for account and date");
  const r = postings.data![0];
  const receipt = await rowById("inbound_wire", s.receipt);
  assert(r.id === runId && r.enrollment_id === enrollment && r.status === "posted" && r.provenance === "demo" &&
    r.amount_cents === sweep && r.posted_by && r.transaction_id && r.transaction_id !== receipt.transaction_id &&
    dated(r.posted_at) >= dated(exclusion.excluded_at), "bank debit follows recorded exclusion");
  const credits = await core().from("sweep_placement").select("*").eq("run_id", runId);
  assert(!credits.error && credits.data, "independent posted credits");
  allocations(credits.data!);
  assertEq(credits.data!.reduce((sum, p) => sum + p.amount_cents, 0), r.amount_cents, "credits balance debit");
  const ledger = await core().from("sweep_ledger_entry").select("*").eq("run_id", runId);
  assert(!ledger.error && ledger.data, "reopen actual ledger postings");
  const lines = ledger.data!;
  const debits = lines.filter(e => e.direction === "debit");
  const deposits = lines.filter(e => e.direction === "credit");
  assert(lines.length === 25 && debits.length === 1 && debits[0].account_id === s.account &&
    debits[0].amount_cents === sweep && debits[0].transaction_id === r.transaction_id,
    "one matching ledger debit and 24 credits");
  allocations(deposits);
  assert(lines.every(e => e.provenance === "demo" && e.transaction_id && dated(e.posted_at)), "posted ledger references");
  return customer;
}

if (Deno.mainModule === import.meta.url) {
  demo();
  flow("Summit: Dan excludes Bank 7 and the bank posts 24 balanced demo placements", async () => {
    const s = await makeSummit();
    try {
      await unsigned(s);
      const enrollment = await signed(s);
      await exclude(s, enrollment);
      let id: string;
      if (Deno.env.get("SUMMIT_STAFF") === "1") {
        await bankOnly(s);
        const facts = { name: s.name, summit: s.summit, account: s.account, receipt: s.receipt,
          version: terms(await view(s)), asOf: s.asOf };
        const report = await staff("staff.cjs", facts);
        assert(report.account === s.account && report.run_id, "signed-in bank action");
        id = report.run_id;
      } else {
        id = await place(s);
      }
      const result = await read(s, id);
      assertEq(result.enrollment.id, enrollment, "original instruction");
    } finally { await s.close(); }
  });
}
