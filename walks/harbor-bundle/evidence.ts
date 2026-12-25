import { type Any, assert, assertEq, core, eventCodes, rowById } from "../../core/verifier/scenarios/support.ts";
import { original } from "../harbor-full-inspection/evidence.ts";
import { type Filing, pending } from "../harbor-request/evidence.ts";
import { privateOnly } from "../harbor-review/cases.ts";

function match(actual: Any, expected: Any) {
  for (const [k, v] of Object.entries(expected)) {
    const date = /_at$|^window_(?:start|end)$/.test(k);
    assert(date ? Date.parse(actual?.[k]) === Date.parse(String(v)) : actual?.[k] === v, "original field " + k);
  }
}

async function rows(table: string, id: string): Promise<Any[]> {
  const result = await core().from(table).select("*").eq("request_id", id);
  assert(!result.error && result.data, "private evidence for " + table);
  return result.data!;
}

// The G16 business also has an independent written-support filing. Bind the
// intake and every access to the original full request on that business.
async function audit(id: string, filing: Filing) {
  const saved = await core().from("exam_request").select("*").eq("subject_ref", filing.subject)
    .eq("id", id).eq("scope", "full").single();
  assert(!saved.error && saved.data?.id === id, "exactly one original full request for this subject and ID");
  pending(saved.data, filing);
  assertEq(saved.data!.provenance, "demo", "test receipt only");
  const event = await core().from("event").select("created_at,payload")
    .eq("resource_id", id).eq("code", "exam_request.requested").single();
  assert(!event.error && event.data, "one request audit event");
  assertEq(event.data!.payload.requested_by, filing.officer, "audit requester");
  assert(Math.abs(Date.parse(event.data!.created_at) - Date.parse(saved.data!.requested_at)) < 30_000, "dated audit entry");
  for (const resource of [id, "membership:" + filing.subject]) {
    const codes = await eventCodes(resource);
    assert(!codes.some((code) => /(?:exam_request|record\.bulk_export)\.(?:fulfilled|released|completed)$/.test(code)),
      "no completion at filing");
  }
  return saved.data!;
}

type Sections = {
  account_decisions: Any[]; payments: Any[]; alerts: Any[]; support_contacts: Any[]; referrals: Any[];
};

async function record(id: string, filing: Filing, name: string, sections: Sections, excluded: string[]) {
  const saved = await audit(id, filing);
  const { subject_ref, requested_by, requested_for, requested_at, window_days, window_start, window_end, scope } = saved;
  const receipt = { id, subject_ref, requested_by, requested_for, requested_at, window_days, window_start, window_end, scope };
  const business = await rowById("entity", subject_ref);
  assert(scope === "full" && business.name === name && business.partner_id === saved.partner_id, "correct labeled full filing");
  const owner = { request_id: id, subject_ref, partner_id: saved.partner_id, instance_id: saved.instance_id, provenance: "demo" };
  const before = await rows("exam_access", id);
  return { filing, name, receipt, sections, excluded, owner, before, start: Date.now() };
}

export type RecordCheck = Awaited<ReturnType<typeof record>>;

async function g16() {
  // Read only the original labeled ids. Never rerun a payment, change its status or seed timestamps.
  const log = await Deno.readTextFile(Deno.env.get("HARBOR_RECORDS") || ".cache/harbor-records-api/green/run.log");
  const values = (field: string) => Array.from(log.matchAll(new RegExp('\\b' + field + ': "([a-z0-9_:-]+)"', "g")), m => m[1]);
  const [run] = values("run"), [subject] = values("subject"), [account] = values("account");
  const [id, other] = values("request");
  const wires = [...new Set(values("wire"))], linked = values("alert");
  assert(/^ct_[a-z0-9_]+$/.test(run) && id && other && id !== other && wires.length === 3 && linked.length === 3 &&
    log.includes("Two pending requests. No payment or export."), "retained successful G16 receipts required");
  const request = await rowById("exam_request", id);
  const end = Date.parse(request.window_end);
  const filing = { subject, purpose: "E2E sponsor bank review " + run, officer: request.requested_by, started: end, ended: end };
  pending(request, filing);
  const { partner_id } = request;
  const opening = await rowById("account_opening", account);
  match(opening, { entity_id: subject, partner_id, provenance: "demo", status: "open",
    reason: "E2E separate business checking for demo record retrieval" });
  const { approved_by, approved_at, reason } = opening;
  assert(approved_by && Date.parse(approved_at) <= end, "opening approved before filing");
  const incoming = await core().from("inbound_wire").select("*").eq("entity_id", subject).single();
  assert(!incoming.error && incoming.data, "bank receipt");
  const credit = incoming.data!;
  match(credit, { account_id: account, partner_id, provenance: "demo", reference: "E2E-G16-" + run,
    amount_cents: 5_000_000, status: "credited" });
  assert(Date.parse(credit.credited_at) <= end, "credited by filing");
  const limited = await core().from("exam_request").select("id,requested_for").eq("subject_ref", subject)
    .eq("scope", "written_support").eq("provenance", "demo");
  assert(!limited.error && limited.data?.length, "retained separate G16 support case");
  const payments: Any[] = [{ id: credit.id, account_id: account, amount_cents: credit.amount_cents,
    status: credit.status, created_at: credit.created_at }];
  const alerts: Any[] = [];
  for (const [index, wire] of wires.entries()) {
    const order = await rowById("wire_transfer", wire);
    match(order, { partner_id, status: "canceled", amount: (11 + index) * 100_000 });
    assertEq(order.originator.account_id, account, "order account");
    const alert = await rowById("bsa_alert", linked[index]);
    match(alert, { provenance: "demo", status: "closed", alert_type: "ctr_threshold", triage_outcome: "resolved" });
    const event = await rowById("event", alert.event_id);
    match(event, { provenance: "demo", code: "bsa_alert.created", resource_id: "wire_transfer:" + wire });
    const stamps = [order.created_at, event.created_at, alert.created_at, alert.triaged_at].map(t => Date.parse(t));
    if (index === 2) {
      assert(stamps.every(t => t > end), "out-of-period control");
      continue;
    }
    // The original partner withdrew each order before the investigator closed
    // its alert. The G16 run completed both steps before the officer filed.
    assert(stamps.every(t => t >= Date.parse(request.window_start) && t <= end), "in-period order and closure");
    payments.push({ id: wire, account_id: account, amount_cents: order.amount, status: order.status, created_at: order.created_at });
    alerts.push({ id: alert.id, wire_id: wire, alert_type: alert.alert_type, status: alert.status, created_at: alert.created_at });
  }
  return await record(id, filing, "E2E independent records review " + run, {
    account_decisions: [{ account_id: account, approved_by, approved_at, reason }], payments, alerts,
    support_contacts: [], referrals: [],
  }, [other, wires[2], linked[2], ...limited.data!.flatMap(r => [r.id, r.requested_for])]);
}

export async function cases() {
  const { f, filing } = await original();
  const paid = await g16();
  const harbor = await record(f.receipt.id, filing, f.name, {
    account_decisions: [], payments: [], alerts: [], support_contacts: f.contacts, referrals: f.referrals,
  }, [paid.receipt.id, paid.receipt.subject_ref, ...paid.sections.payments.map(p => p.id)]);
  paid.excluded.push(f.harbor, f.receipt.id, ...f.contacts.map((c: Any) => c.message));
  return [harbor, paid];
}

export async function compare(test: RecordCheck, copy: Any) {
  const { receipt, sections, name } = test;
  assert(copy.request_id === receipt.id && copy.manifest_id && typeof copy.document === "string", "case-bound source copy");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(copy.document)));
  assertEq(copy.sha256, Array.from(digest, b => b.toString(16).padStart(2, "0")).join(""), "exact digest");
  const file = JSON.parse(copy.document);
  privateOnly(file, [...test.excluded, "5512340000", "021000021"]);
  match(file.request, receipt);
  match(file.client_file, { entity_id: receipt.subject_ref, name });
  assert(file.complete === false && file.missing?.includes("ai_conversations") && file.missing.includes("client_file") &&
    file.ai_conversations == null && !file.export && !file.download_url, "unavailable Win and incomplete client evidence");
  assert(Array.isArray(file.client_file.verifications) && file.client_file.verifications.length === 0,
    "no independent verification on either case");
  for (const [section, entries] of Object.entries(sections)) {
    const list = file[section];
    assert(Array.isArray(list) && list.length === entries.length, "all and only original " + section);
    const key = section === "account_decisions" ? "account_id" : "id";
    for (const source of entries) match(list.find((row: Any) => row[key] === source[key]), source);
  }
}

export async function verify(test: RecordCheck, investigator: string, proof: Any, inspections: number) {
  const { receipt, filing, before, owner, start } = test;
  const request = await audit(receipt.id, filing);
  match(request, receipt);
  assert(!request.manifest_id && !request.reviewed_at && !request.released_at && request.elapsed_ms == null,
    "unreviewed, unreleased, no elapsed fulfillment time");
  const manifest = await rowById("exam_manifest", proof.manifest_id);
  match(manifest, owner);
  assert(manifest.document == null && manifest.missing.length && manifest.revision === 3, "no export on this inspection");
  const copies = (await rows("exam_working_copy", receipt.id)).filter(c => c.manifest_id === manifest.id);
  assert(copies.length === 1 && copies[0].sha256 === proof.sha256, "one immutable source copy for inspected version");
  await compare(test, copies[0]);
  const after = await rows("exam_access", receipt.id);
  for (const old of before) match(after.find(r => r.id === old.id), old);
  assert(after.every(r => !["review", "release", "download"].includes(r.action)), "no successful release actions");
  const added = after.filter(r => !before.some(prev => prev.id === r.id));
  for (const [action, count] of [["inspect", inspections], ["working_copy", 2]] as const) {
    const accesses = added.filter(r => r.action === action);
    assertEq(accesses.length, count, "new private " + action + " receipts");
    assert(new Set(accesses.map(r => r.id)).size === count, "distinct reads");
    for (const entry of accesses) {
      match(entry, { ...owner, actor_id: investigator, requested_by: receipt.requested_by, purpose: receipt.requested_for,
        manifest_id: manifest.id, sha256: manifest.sha256 });
      if (action === "working_copy") assertEq(entry.copy_sha256, proof.sha256, "access to exact copy");
      assert(Date.parse(entry.created_at) >= start - 30_000 && Date.parse(entry.created_at) <= Date.now() + 30_000, "dated read");
    }
  }
  for (const resource of [receipt.id, manifest.id, "membership:" + receipt.subject_ref]) {
    const events = await core().from("event").select("code,payload").eq("resource_id", resource);
    assert(!events.error && events.data, "event read");
    for (const event of events.data!) {
      assert(!/(?:record\.bulk_export|exam_request)\.(?:fulfilled|released|completed)$/.test(event.code), "no false completion");
      privateOnly(event.payload, [proof.sha256, receipt.requested_for, ...test.sections.support_contacts.map(r => r.message)]);
    }
  }
  console.log({ pending: receipt.id, manifest: manifest.id, inspection_reads: inspections, source_reads: 2 });
}
