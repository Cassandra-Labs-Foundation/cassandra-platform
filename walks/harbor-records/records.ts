// Independent demo records only. No scored Harbor facts or identity adapters.
import {
  addOwner, api, assert, assertEq, business, cast, core, dollars, eventCodes,
  person, prepareWire, rowById, settledBalance, uid,
} from "../../core/verifier/scenarios/support.ts";
import { audit, demoOnly, officerId, pending, reopen } from "../harbor-request/evidence.ts";

type Seats = Awaited<ReturnType<typeof cast>>;
type Order = { wire: string; alert: string; amount: number; ordered: number; raised: number };
const funding = dollars(50_000);

async function checking(c: Seats, subject: string, run: string) {
  for (const share of [60, 40]) {
    const owner = await person(c.client, `E2E G16 owner ${share} ${run}`);
    await addOwner(c.client, subject, owner, share);
  }
  const profile = await api("POST", "/records/cdd-profiles", {
    id: "cdd_" + subject, entity_id: subject, risk_tier: "low", per_wire_limit_cents: funding,
    expected_activity: { funding_round_cents: funding, monthly_payroll_cents: dollars(3000), vendors: "domestic" },
    reasons: "E2E domestic operating business receiving a single round for records review",
  }, { key: c.analyst });
  assertEq(profile.status, 201, "file expected activity");
  const application = await api("POST", "/accounts", { entity_id: subject, account_type: "checking" }, { key: c.client });
  assertEq(application.status, 201, "apply for checking");
  assertEq(application.body.status, "pending", "bank approval required");
  const id = application.body.id;
  assert(id && application.body.entity_id === subject, "this business application");
  const approval = await api("POST", `/account-openings/${id}/approve`, {
    reason: "E2E separate business checking for demo record retrieval",
  }, { key: c.bank });
  assertEq(approval.status, 200, "bank approves checking");
  const opened = await rowById("account_opening", id);
  assert(opened?.approved_by && !opened.identity_hold && opened.entity_id === subject, "bank decision for this business");
  assertEq(opened.opening_deposit_cents, null, "no seeded funds");
  await settledBalance(c.client, id, 0, "empty account");
  console.log({ run, subject, account: id });
  const credit = await api("POST", "/inbound-wires", {
    account_id: id, reference: "E2E-G16-" + run, amount_cents: funding, originator: { name: "Oak Ventures LP", country: "US" },
  }, { key: c.bank });
  assertEq(credit.status, 201, "bank records domestic receipt");
  assertEq(credit.body.status, "credited", "bank receipt credited");
  await settledBalance(c.client, id, funding, "funded by bank receipt only");
  return id as string;
}

async function order(c: Seats, account: string, amount: number, run: string): Promise<Order> {
  const payee = { name: "Northwind Data LLC", country: "US", routing_number: "021000021", account_number: "5512340000" };
  const submission = await prepareWire(c.client, account, amount, payee, `E2E data licence ${run} ${amount}`);
  const wire = submission.body?.id;
  console.log({ account, wire, amount, status: submission.body?.status });
  assert([201, 202].includes(submission.status) && wire, "prepared order ID required");
  const saved = await rowById("wire_transfer", wire);
  assert(saved?.originator?.account_id === account && saved.amount === amount, "withdraw only this test order");
  if (saved.status === "in_review") {
    const path = `/payments/wire/${wire}/limit-exception`;
    const reason = "E2E close unexpected review without payment";
    const note = await api("POST", path, { recommendation: "decline", reason }, { key: c.analyst });
    assertEq(note.status, 201, "recommend decline");
    const refusal = await api("POST", path + "/decision", { outcome: "decline", reason }, { key: c.bank });
    assertEq(refusal.status, 200, "bank declines");
    throw new Error("Unexpected limit review instead of submitted wire");
  }
  assertEq(saved.status, "submitted", "only a pending demo order may be withdrawn");
  const cancel = await api("POST", `/payments/wire/${wire}/cancel`, {}, { key: c.client });
  assertEq(cancel.body.status, "canceled", "partner withdraws order");
  const event = await core().from("event").select("id,provenance").eq("resource_id", "wire_transfer:" + wire)
    .eq("code", "bsa_alert.created").single();
  assert(!event.error && event.data?.provenance === "demo", "one demo alert event caused by this order");
  const link = await core().from("bsa_alert").select("id,alert_type,created_at,status,provenance")
    .eq("event_id", event.data!.id).single();
  assert(!link.error && link.data?.provenance === "demo" && link.data.status === "open" &&
    link.data.alert_type === "ctr_threshold", "one open threshold alert linked by the event");
  const alert = link.data!.id;
  console.log({ wire, alert });
  const triage = await api("POST", `/bsa/alerts/${alert}/triage`, {
    outcome: "resolved", note: "E2E test order canceled before approval. No payment sent.",
  }, { key: c.compliance });
  assertEq(triage.status, 200, "investigator resolves test alert");
  assertEq((await rowById("bsa_alert", alert))?.status, "closed", "recorded alert closure");
  assertEq((await rowById("wire_transfer", wire))?.status, "canceled", "saved cancellation");
  assertEq(await rowById("bookkeeping_entry", "bke_" + wire + "_completed"), null, "no posted payment");
  assert(!(await eventCodes("wire_transfer:" + wire)).includes("wire_transfer.completed"), "no payment event");
  await settledBalance(c.client, account, funding, "original funded balance");
  return { wire, alert, amount, ordered: Date.parse(saved.created_at), raised: Date.parse(link.data!.created_at) };
}

async function file(c: Seats, subject: string, purpose: string) {
  const started = Date.now();
  const response = await api("POST", "/exam-requests", {
    subject_ref: subject, requested_for: purpose, window_days: 90,
  }, { key: c.bankBsa });
  const filing = { subject, purpose, officer: officerId(c.bankBsa), started, ended: Date.now() };
  assertEq(response.status, 201, "bank files a pending request");
  pending(response.body, filing);
  console.log({ subject, request: response.body.id, requested_at: response.body.requested_at });
  return { filing, receipt: response.body };
}

type Section = "wire" | "alert";
function pathFor(section: Section, account: string, id: string) {
  const route = section === "wire" ? "/wire-transfers?account_id=" : "/bsa/alerts?subject_ref=";
  return route + encodeURIComponent(account) + "&request_ref=" + encodeURIComponent(id);
}

async function readPages(key: string, section: Section, account: string, request: string, orders: Order[]) {
  const path = pathFor(section, account, request);
  const remaining = new Map(orders.map((order) => [order[section], order]));
  assertEq(remaining.size, 2, "distinct records");
  let after = "";
  for (let page = 1; page <= orders.length; page++) {
    const r = await api("GET", path + "&limit=1" + after, undefined, { key });
    assertEq(r.status, 200, `open ${section} page ${page}`);
    assert(Array.isArray(r.body.data) && r.body.data.length === 1, "one record per page");
    assert(/\bno-store\b/i.test(r.headers.get("cache-control") ?? ""), "private exam data must not be cached");
    const row = r.body.data[0];
    const expected = remaining.get(row.id);
    if (!expected) throw new Error("Duplicate, unrelated or out-of-period " + section);
    remaining.delete(row.id);
    assertEq(row.status, section === "wire" ? "canceled" : "closed", "persisted outcome");
    if (section === "wire") {
      assertEq(row.account_id, account, "original account");
      assertEq(row.amount_cents, expected.amount, "original amount");
    } else {
      assertEq(row.wire_id, expected.wire, "exact causing order");
      assertEq(row.alert_type, "ctr_threshold", "threshold alert");
    }
    const meta = r.body.pagination;
    assertEq(meta.limit, 1, "honor page size");
    assertEq(meta.has_more, remaining.size > 0, "accurate continuation");
    if (remaining.size) {
      assert(typeof meta.next_after === "string" && meta.next_after, "usable cursor");
      after = "&after=" + encodeURIComponent(meta.next_after);
    } else assertEq(meta.next_after, null, "last page ends the section");
  }
  assertEq(remaining.size, 0, "every record reconciled");
}

export type Review = {
  subject: string; name: string; account: string; id: string; purpose: string;
  other: string; orders: Order[]; later: Order;
};

export async function review(inspect?: (facts: Review) => Promise<void>) {
  demoOnly();
  const c = await cast();
  const run = uid();
  const name = "E2E independent records review " + run;
  const subject = await business(c.client, name);
  const account = await checking(c, subject, run);
  const orders = [];
  for (const amount of [11_000, 12_000]) orders.push(await order(c, account, dollars(amount), run));
  const purpose = "E2E sponsor bank review " + run;
  const { receipt, filing } = await file(c, subject, purpose);
  const id = receipt.id;
  const other = await file(c, await business(c.client, "E2E separate business " + run), "E2E separate review " + run);
  const later = await order(c, account, dollars(13_000), run);
  const end = Date.parse(receipt.window_end);
  assert(orders.every((item) => [item.ordered, item.raised].every((t) => t >= Date.parse(receipt.window_start) && t <= end)),
    "two in-period orders and alerts");
  assert(later.ordered > end && later.raised > end, "closed, unrelated later records outside period");

  for (const section of ["alert", "wire"] as const) {
    for (const key of [c.bankBsa, c.compliance]) {
      await readPages(key, section, account, id, orders);
      const wrong = await api("GET", pathFor(section, account, other.receipt.id), undefined, { key });
      assertEq(wrong.status, 404, "different business request cannot open this account's records");
      assert(!orders.some((item) => JSON.stringify(wrong.body).includes(item[section])), "private records withheld");
    }
    for (const key of [c.client, c.analyst, c.bank]) {
      const r = await api("GET", pathFor(section, account, id), undefined, { key });
      assert([403, 404].includes(r.status) && !orders.some((item) => JSON.stringify(r.body).includes(item[section])),
        "only authorized exam duties may inspect " + section);
    }
  }
  const unbound = await api("GET", "/bsa/alerts?subject_ref=" + encodeURIComponent(account), undefined, { key: c.bankBsa });
  assert([400, 403, 404, 422].includes(unbound.status), "no alert list without a request");
  if (inspect) await inspect({ subject, account, name, id, purpose, orders, later, other: other.receipt.id });
  for (const key of [c.bankBsa, c.compliance]) await reopen(key, filing, receipt);
  for (const request of [{ receipt, filing }, other]) {
    pending(await audit(request.receipt.id, request.filing), request.filing, request.receipt);
  }
  await settledBalance(c.client, account, funding, "balance after review");
  console.log("Both seats reconciled both sections. Two pending requests. No payment or export.");
}
