import {
  type Any, api, assert, assertEq, business, cast, core, rowById, uid,
} from "../../core/verifier/scenarios/support.ts";
import { audit, demoOnly, officerId, pending, reopen } from "../harbor-request/evidence.ts";
import { checkIsolation } from "./isolation.ts";

type Seats = Awaited<ReturnType<typeof cast>>;
type Source = { id: string; created_by: string; created_at: string; subject_ref: string };
type Contact = Source & { message: string; channel: "in_app" };
type Referral = Source & { contact_id: string; destination: "tfe_compliance"; reason: string };
type Entry = Contact | Referral;
type Company = { name: string; subject: string };
type Plan = { contact: Contact; reason: string };
export type Staff = {
  analyst: string;
  refer: (facts: Company & { plans: Plan[]; routine: Contact }) => Promise<string[]>;
  inspect: (facts: Company & {
    receipt: Any; contacts: Contact[]; referrals: Referral[]; excluded: string[];
  }) => Promise<void>;
};

const support = "/support/contacts";
const referrals = "/referrals";
function tokenId(key: string, type: string) {
  const match = /^cass_test_([a-f0-9]{12})/.exec(key);
  if (!match) throw new Error("expected a disposable demo credential");
  return "tok_test_" + type + "_" + match[1];
}

// Expected values come from the writer, never from a list under test.
async function saved<T extends Entry>(expected: T, started: number, ended: number): Promise<T> {
  const { id, subject_ref } = expected;
  assert(typeof id === "string" && /^[\w:-]+$/.test(id), "unique receipt reference");
  const table = "message" in expected ? "support_contact" : "referral";
  const record = await rowById(table, id);
  const owner = await rowById("entity", subject_ref);
  const partner = await rowById("partner", owner.partner_id);
  assertEq(record?.partner_id, partner.id, "same owner as the business");
  assertEq(record.instance_id, partner.instance_id, "same instance as the owner");
  assertEq(record.provenance, "demo", "test history only");
  for (const [field, value] of Object.entries(expected)) {
    if (field !== "created_at") assertEq(record[field], value, table + " saved " + field);
  }
  const time = Date.parse(record.created_at);
  assert(time >= started - 30_000 && time <= ended + 30_000, "server receipt time");
  const event = await core().from("event").select("id,code,created_at,provenance,payload")
    .eq("resource_id", id).eq("type", table).single();
  assert(!event.error && event.data?.provenance === "demo", "one demo event for " + table);
  assertEq(event.data!.code, table === "referral" ? "referral.created" : "support_contact.received", "source event");
  assert(Math.abs(Date.parse(event.data!.created_at) - time) < 30_000, "dated source event");
  const payload = JSON.stringify(event.data!.payload);
  assert(!payload.includes("message" in expected ? expected.message : expected.reason), "keep private text out of outbox");
  console.log({ table, subject: subject_ref, id, created_at: record.created_at });
  return { ...expected, created_at: record.created_at };
}

async function ask(c: Seats, subject: string, message: string) {
  const started = Date.now();
  const r = await api("POST", support, { subject_ref: subject, message }, { key: c.client });
  assertEq(r.status, 201, "partner submits an in-app support question");
  return await saved<Contact>({
    id: r.body.id, subject_ref: subject, created_by: tokenId(c.client, "partner"),
    channel: "in_app", message, created_at: "",
  }, started, Date.now());
}

function referralBody({ contact, reason }: Plan) {
  return { subject_ref: contact.subject_ref, contact_id: contact.id, reason };
}

async function submit(c: Seats, plan: Plan) {
  const r = await api("POST", referrals, referralBody(plan), { key: c.analyst });
  assertEq(r.status, 201, "analyst refers this question internally");
  return r.body.id;
}

async function refer(c: Seats, company: Company, plans: Plan[], ui?: { staff: Staff; routine: Contact }) {
  const started = Date.now();
  const ids = [];
  if (ui) ids.push(...await ui.staff.refer({ ...company, plans, routine: ui.routine }));
  else for (const plan of plans) ids.push(await submit(c, plan));
  const ended = Date.now();
  assertEq(ids.length, plans.length, "each chosen question has a referral receipt");
  const results: Referral[] = [];
  for (const [index, plan] of plans.entries()) {
    results.push(await saved<Referral>({
      id: ids[index], ...referralBody(plan), destination: "tfe_compliance",
      created_by: ui?.staff.analyst ?? tokenId(c.analyst, "pynthia_ops"), created_at: "",
    }, started, ended));
  }
  return results;
}

async function file(c: Seats, subject: string, purpose: string) {
  const started = Date.now();
  const r = await api("POST", "/exam-requests", {
    subject_ref: subject, requested_for: purpose, window_days: 90,
  }, { key: c.bankBsa });
  const filing = { subject, purpose, started, ended: Date.now(), officer: officerId(c.bankBsa) };
  assertEq(r.status, 201, "officer files pending case");
  pending(r.body, filing);
  const receipt = r.body;
  console.log({ subject, request: receipt.id, cutoff: receipt.window_end });
  return { filing, receipt };
}

function pathFor(route: string, subject: string, request?: string) {
  const query = new URLSearchParams({ subject_ref: subject });
  if (request) query.set("request_ref", request);
  return route + "?" + query;
}

function withheld(body: Any, values: string[]) {
  const text = JSON.stringify(body);
  assert(!values.some((v) => text.includes(v)), "unrelated or restricted records must remain private");
}

async function pages(key: string, path: string, expected: readonly Entry[], excluded: string[]) {
  const remaining = new Map(expected.map((item) => [item.id, item]));
  assertEq(remaining.size, expected.length, "distinct source records");
  let after = "";
  for (let n = 0; n < expected.length; n++) {
    const r = await api("GET", path + "&limit=1" + after, undefined, { key });
    assertEq(r.status, 200, "open page of exam records");
    assert(/\bno-store\b/i.test(r.headers.get("cache-control") ?? ""), "no caching private histories");
    withheld(r.body, excluded);
    assert(Array.isArray(r.body.data) && r.body.data.length === 1, "one record per page");
    const row = r.body.data[0];
    const original = remaining.get(row.id);
    if (!original) throw new Error("duplicate or unrelated record");
    remaining.delete(row.id);
    for (const [field, value] of Object.entries(original)) {
      if (field === "created_at") assertEq(Date.parse(row[field]), Date.parse(value), "original receipt time");
      else assertEq(row[field], value, "original " + field);
    }
    const meta = r.body.pagination;
    assertEq(meta.limit, 1, "honor page size");
    assertEq(meta.has_more, remaining.size > 0, "accurate continuation");
    if (remaining.size) {
      assert(typeof meta.next_after === "string" && meta.next_after, "cursor for remaining records");
      after = "&after=" + encodeURIComponent(meta.next_after);
    } else assertEq(meta.next_after, null, "last page ends the section");
  }
  assertEq(remaining.size, 0, "every record reconciled");
}

async function checkInbox(c: Seats, contacts: Contact[], unrelated: Contact) {
  const path = pathFor("/support/inbox", contacts[0].subject_ref);
  const inbox = await api("GET", path, undefined, { key: c.analyst });
  assertEq(inbox.status, 200, "analyst has an operational intake queue");
  assert(/\bno-store\b/i.test(inbox.headers.get("cache-control") ?? ""), "private support inbox");
  assert(Array.isArray(inbox.body.data) && inbox.body.data.length === contacts.length, "only this business's intake");
  withheld(inbox.body, privateValues([unrelated]));
  for (const contact of contacts) {
    const source = inbox.body.data.find((entry: Any) => entry.id === contact.id);
    assertEq(source?.message, contact.message, "original support question in analyst inbox");
  }
  for (const key of [c.client, c.bank, c.bankBsa, c.compliance, undefined]) {
    const denied = await api("GET", path, undefined, { key });
    assert([403, 404].includes(denied.status), "operational inbox restricted to analyst");
    withheld(denied.body, privateValues(contacts));
  }
}

async function checkIntake(c: Seats, plan: Plan, other: string) {
  const body = referralBody(plan);
  for (const key of [c.client, c.bank, c.bankBsa, c.compliance, undefined]) {
    const refused = await api("POST", referrals, body, { key });
    assert([403, 404].includes(refused.status), "only a named operations analyst may refer");
  }
  const mismatch = await api("POST", referrals, { ...body, subject_ref: other }, { key: c.analyst });
  assertEq(mismatch.status, 404, "cannot move another business's question into this referral");
  const blank = await api("POST", referrals, { ...body, reason: "   " }, { key: c.analyst });
  assert([400, 422].includes(blank.status), "require a written reason");
  const invalid = await api("POST", support, { subject_ref: body.subject_ref, message: "  " }, { key: c.client });
  assert([400, 422].includes(invalid.status), "require an actual question");
}

const privateValues = (entries: Entry[]) =>
  entries.flatMap((e) => [e.id, "message" in e ? e.message : e.reason]);

export async function review(staff?: Staff) {
  demoOnly();
  assertEq(Deno.env.get("CONTRACT_SINGLE_SEND"), "1", "disable automatic retries on ambiguous writes");
  const c = await cast();
  const run = uid();
  const register = async (label: string) => {
    const name = "E2E Harbor support " + label + " " + run;
    const subject = await business(c.client, name);
    console.log({ run, subject, name });
    return { name, subject };
  };
  const main = await register("review");
  const other = await register("separate");
  const { subject } = main;
  const question = (text: string, company = main) => ask(c, company.subject, "E2E " + text + " " + run);
  const plans = [
    { contact: await question("Which documents does a new controller need?"),
      reason: "E2E Confirm the controller evidence required for an amendment " + run },
    { contact: await question("Who can certify a revised ownership chart?"),
      reason: "E2E Check who may certify changes to beneficial ownership " + run },
  ];
  const routine = await question("Where can I find office hours?");
  await checkIntake(c, { contact: routine, reason: "E2E test denial " + run }, other.subject);
  const contacts = [...plans.map((p) => p.contact), routine];
  const unrelated = await question("What evidence shows a change of address?", other);
  await checkInbox(c, contacts, unrelated);
  const linked = await refer(c, main, plans, staff ? { staff, routine } : undefined);
  const separate = await refer(c, other, [{ contact: unrelated, reason: "E2E Review address evidence " + run }]);
  const { filing, receipt } = await file(c, subject, "E2E sponsor bank review " + run);
  const second = await file(c, other.subject, "E2E separate request " + run);
  const later = await question("What documents establish a new business name?");
  const delayed = await refer(c, main, [{ contact: later, reason: "E2E Review name change evidence " + run }]);
  const outside = privateValues([later, ...delayed, unrelated, ...separate]);
  const excluded = [second.receipt.id, ...outside];
  const expected = [...contacts, ...linked];
  const cutoff = Date.parse(receipt.window_end);
  assert([...expected, unrelated, ...separate].every((e) =>
    Date.parse(e.created_at) >= Date.parse(receipt.window_start) && Date.parse(e.created_at) < cutoff),
    "in-period records for both companies");
  assert([later, ...delayed].every((e) => Date.parse(e.created_at) > cutoff), "post-filing controls");
  const blocked = [filing.purpose, ...privateValues(expected), ...outside];
  const paths = [];
  for (const [route, entries, others] of [[support, contacts, [unrelated]], [referrals, linked, separate]] as const) {
    const path = pathFor(route, subject, receipt.id);
    paths.push(path);
    for (const key of [c.bankBsa, c.compliance]) {
      await pages(key, path, entries, excluded);
      await pages(key, pathFor(route, other.subject, second.receipt.id), others, privateValues(expected));
      for (const wrong of [pathFor(route, subject, second.receipt.id), pathFor(route, other.subject, receipt.id)]) {
        const denied = await api("GET", wrong, undefined, { key });
        assertEq(denied.status, 404, "mismatched business and case");
        withheld(denied.body, blocked);
      }
      const unbound = await api("GET", pathFor(route, subject), undefined, { key });
      assert([400, 403, 404, 422].includes(unbound.status), "case required for exam reads");
      withheld(unbound.body, blocked);
    }
    for (const key of [c.bank, c.analyst, c.client, undefined]) {
      const denied = await api("GET", path, undefined, { key });
      assert([403, 404].includes(denied.status), "exam duty required");
      withheld(denied.body, blocked);
    }
  }
  await checkIsolation(c.bankBsa, subject, receipt.id, paths, blocked);
  if (staff) await staff.inspect({ ...main, receipt, contacts, referrals: linked, excluded });
  for (const key of [c.bankBsa, c.compliance]) await reopen(key, filing, receipt);
  for (const item of [{ filing, receipt }, second]) {
    pending(await audit(item.receipt.id, item.filing), item.filing, item.receipt);
  }
  for (const [table, entries] of [
    ["support_contact", [...contacts, later, unrelated]], ["referral", [...linked, ...delayed, ...separate]],
  ] as const) {
    const rows = await core().from(table).select("*").in("subject_ref", [subject, other.subject]);
    assert(!rows.error && rows.data?.length === entries.length, table + " exact count after refusals and review");
    for (const entry of entries) {
      const row = rows.data!.find((r: Any) => r.id === entry.id);
      for (const [field, value] of Object.entries(entry)) assertEq(row?.[field], value, table + " unchanged " + field);
    }
  }
  console.log("Both pending cases reconciled with source histories. No export or release.");
}

// Share the record-level checks with the original scenario, never the demo fixtures.
export { ask, type Contact, pages, refer, type Referral };
