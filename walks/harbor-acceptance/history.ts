import {
  type Any, api, assert, assertEq, type cast, core, dollars, rowById,
} from "../../core/verifier/scenarios/support.ts";
import { ask, type Contact, pages, refer, type Referral } from "../harbor-contacts/contacts.ts";

type Seats = Awaited<ReturnType<typeof cast>>;

export async function questions(c: Seats, subject: string, run: string) {
  const write = (text: string) => ask(c, subject, "E2E Harbor " + run + " " + text);
  return [
    await write("Which documents does a new controller need?"),
    await write("Who can certify a revised ownership chart?"),
    await write("Where can I find office hours?"),
  ];
}

export async function handoffs(c: Seats, company: { name: string; subject: string }, run: string, contacts: Contact[]) {
  // Read as the ordinary analyst before referring. The third question stays in support.
  await pages(c.analyst, "/support/inbox?subject_ref=" + encodeURIComponent(company.subject), contacts, []);
  return await refer(c, company, [
    { contact: contacts[0], reason: "E2E Confirm controller evidence for Harbor " + run },
    { contact: contacts[1], reason: "E2E Review ownership certification authority for Harbor " + run },
  ]);
}

function inPeriod(receipt: Any, date: string) {
  const stamp = Date.parse(date);
  assert(stamp >= Date.parse(receipt.window_start) && stamp <= Date.parse(receipt.window_end),
    "source belongs to the original filing period");
}

export async function history(key: string, subject: string, receipt: Any, table: "support_contact" | "referral",
  entries: Contact[] | Referral[]) {
  const route = table === "referral" ? "/referrals" : "/support/contacts";
  assertEq(receipt.subject_ref, subject, "this filing belongs to Harbor");
  assertEq(entries.length, table === "referral" ? 2 : 3, "all expected source receipts");
  const source = await core().from(table).select("id").eq("subject_ref", subject)
    .gte("created_at", receipt.window_start).lte("created_at", receipt.window_end);
  assert(!source.error && source.data?.length === entries.length, "original in-period record count");
  for (const item of entries) {
    assertEq(item.subject_ref, subject, "source business");
    assert(source.data!.some((row) => row.id === item.id), "saved source reference");
    inPeriod(receipt, item.created_at);
  }
  const query = new URLSearchParams({ subject_ref: subject, request_ref: receipt.id });
  await pages(key, route + "?" + query, entries, []);
}

export async function movement(account: string, wire: string) {
  const saved = await rowById("wire_transfer", wire);
  assertEq(saved?.originator?.account_id, account, "order belongs to this checking account");
  assertEq(saved.amount, dollars(12_000), "actual prepared amount");
  assertEq(saved.status, "submitted", "order prepared without approval");
  const event = await core().from("event").select("id,provenance,created_at")
    .eq("resource_type", "wire_transfer").eq("resource_id", "wire_transfer:" + wire).eq("code", "bsa_alert.created").single();
  assert(!event.error && event.data?.provenance === "demo", "one demo alert event on this order");
  const match = await core().from("bsa_alert").select("id,details,alert_type,created_at,status,provenance")
    .eq("event_id", event.data!.id).single();
  const alert = match.data;
  assert(!match.error && alert?.id && alert.provenance === "demo" && alert.status === "open" &&
    alert.alert_type === "ctr_threshold" && alert.details.includes(wire), "one open threshold alert for the exact wire");
  return { alert: alert!.id, ordered: saved.created_at, raised: alert!.created_at, eventAt: event.data!.created_at };
}

// The new Harbor case has one order and one linked alert. A partial page cannot prove either list.
export async function singleRecord(key: string, path: string, receipt: Any, expected: Record<string, string | number>) {
  const query = path + "&request_ref=" + encodeURIComponent(receipt.id) + "&limit=1";
  const r = await api("GET", query, undefined, { key });
  assertEq(r.status, 200, "open exam history");
  assert(/\bno-store\b/i.test(r.headers.get("cache-control") ?? ""), "private exam data");
  assert(Array.isArray(r.body.data) && r.body.data.length === 1, "one record in this new case");
  const { pagination, data: [row] } = r.body;
  assert(pagination?.limit === 1 && pagination.has_more === false && pagination.next_after === null, "end of list");
  for (const [field, value] of Object.entries(expected)) {
    if (field === "created_at") {
      inPeriod(receipt, String(value));
      assertEq(Date.parse(row[field]), Date.parse(String(value)), "original creation time");
    } else assertEq(row[field], value, "original " + field);
  }
}
