import { type Any, assert, assertEq, core, rowById } from "../../core/verifier/scenarios/support.ts";
import { audit, demoOnly, pending } from "../harbor-request/evidence.ts";
import { privateOnly } from "../harbor-review/cases.ts";

// Provisional adapter. Preserve the distinctions even if the contract groups
// identity and screening under client_file or uses different names.
export function findings(body: Any) {
  const rows = body.sources;
  assert(rows && typeof rows === "object", "need source findings, not just missing section names");
  const entries: [string, Any][] = Array.isArray(rows)
    ? rows.map((row: Any) => [row.section, row])
    : Object.entries(rows);
  const map = new Map(entries);
  assertEq(map.size, entries.length, "each source reported once");
  for (const [section, status, count] of [
    ["entity", "available", 1],
    ["identity", "missing", 0],
    ["screening", "missing", 0],
    ["account_decisions", "missing", 0],
    ["payments", "missing", 0],
    ["alerts", "missing", 0],
    ["ai_conversations", "unavailable", null],
    ["support_contacts", "available", 3],
    ["referrals", "available", 2],
    ["older_activity", "unchecked", null],
  ] as const) {
    const row = map.get(section);
    assertEq(row?.status, status, "source status for " + section);
    assertEq(row.count ?? null, count, "actual eligible records for " + section);
  }
  assert(Array.isArray(body.missing), "unresolved section list");
  for (const name of ["client_file", "account_decisions", "payments", "alerts", "ai_conversations"]) {
    assert(body.missing.includes(name), "unresolved " + name);
  }
  for (const name of ["entity", "support_contacts", "referrals"]) {
    assert(!body.missing.includes(name), "present records mislabeled absent for " + name);
  }
  assert(body.complete === false && body.document == null && body.export == null &&
    body.download_url == null, "incomplete inspection has no file");
}

export async function original() {
  demoOnly();
  assertEq(Deno.env.get("CONTRACT_SINGLE_SEND"), "1", "no automatic write retries");
  const file = Deno.env.get("HARBOR_FACTS") || ".cache/harbor-acceptance-api/scored/s4.json";
  const { facts: f, slug, checks } = JSON.parse(await Deno.readTextFile(file));
  assert(slug === "s4" && checks?.length === 19 && checks.every((x: Any) => !x.stand_in), "original S4 facts");
  const { name, harbor, run, receipt, contacts, referrals } = f;
  assert(/^ct_[a-z0-9_]+$/.test(run) && name === "Harbor Analytics Inc. " + run &&
    /^ent_[a-f0-9-]+$/.test(harbor) && /^exam_[a-f0-9-]+$/.test(receipt.id) &&
    /^tok_test_cu_admin_[a-f0-9]+$/.test(receipt.requested_by), "only a labeled original Harbor test filing");
  assert(!f.companyReceipt && !f.account && !f.wire && !f.alert && contacts.length === 3 && referrals.length === 2,
    "only the incomplete Harbor case");
  assert(checks[0].result === "blocked" && checks[1].result === "blocked" &&
    [2, 4, 11, 12, 16].every((index) => checks[index].result === "pass"), "original filing and histories");
  const winQuery = new URLSearchParams({ subject_ref: harbor, request_ref: receipt.id });
  assert(checks[13].calls.some((r: Any) => r.method === "GET" && r.path === "/ai/conversations?" + winQuery &&
    r.status === 404), "source evidence for unavailable Win history");
  const stamp = Date.parse(receipt.requested_at);
  const filing = { subject: harbor, purpose: "sponsor bank BSA review", officer: receipt.requested_by,
    started: stamp, ended: stamp };
  pending(receipt, filing);
  const saved = await audit(receipt.id, filing);
  pending(saved, filing, receipt);
  assertEq(saved.scope, "full", "original full filing");
  const entity = await rowById("entity", harbor);
  assert(entity?.name === name && entity.type === "business" && entity.partner_id === saved.partner_id,
    "matching underlying business");
  const scope = { partner_id: saved.partner_id, instance_id: saved.instance_id, provenance: "demo", subject_ref: harbor };
  assert(scope.instance_id && scope.partner_id, "instance and partner for original filing");
  const accounts = await core().from("account").select("id").eq("entity_id", harbor);
  assert(!accounts.error && accounts.data?.length === 0, "no account for the original payment or linked alert");
  const proof = await core().from("verification").select("*")
    .eq("entity_id", harbor).lte("created_at", receipt.window_end).single();
  assert(!proof.error && proof.data?.id, "find the actual original verification attempt");
  const result = typeof proof.data!.provider_result === "string"
    ? JSON.parse(proof.data!.provider_result) : proof.data!.provider_result;
  assert((!result?.id || "simulated" in result || result.attested_by) && !proof.data!.screening_reference,
    "no independent verification or screening receipt on this filing");
  for (const [table, entries] of [["support_contact", contacts], ["referral", referrals]] as const) {
    const rows = await core().from(table).select("*").eq("subject_ref", harbor)
      .gte("created_at", receipt.window_start).lte("created_at", receipt.window_end);
    assert(!rows.error && rows.data?.length === entries.length && new Set(entries.map((r: Any) => r.id)).size === entries.length,
      "exact number of original " + table + " receipts");
    for (const [index, item] of entries.entries()) {
      assert((item.message ?? item.reason).includes(run), "this run's original wording");
      if (table === "referral") assertEq(item.contact_id, contacts[index].id, "original handoff link");
      const source = rows.data!.find((row: Any) => row.id === item.id);
      for (const [key, value] of Object.entries({ ...item, ...scope })) {
        if (key === "created_at") assertEq(Date.parse(source?.[key]), Date.parse(String(value)), "original receipt time");
        else assert(source?.[key] === value, "original " + table + " " + key);
      }
    }
  }
  const access = await inspections(receipt.id);
  return { f, filing, scope, access, started: Date.now() };
}

async function inspections(id: string) {
  const log = await core().from("exam_access").select("*").eq("request_id", id);
  assert(!log.error && log.data, "read private exam log");
  assert(!log.data!.some((r: Any) => ["review", "release", "download"].includes(r.action)), "no review or delivery");
  return log.data!.filter((r: Any) => r.action === "inspect");
}

export async function verify(test: Awaited<ReturnType<typeof original>>, investigator: string, response?: Any) {
  const { f: { receipt, harbor }, filing, scope, access, started } = test;
  const saved = await audit(receipt.id, filing);
  pending(saved, filing, receipt);
  assert(saved.scope === "full" && !saved.completeness_checked && !saved.reviewed_at &&
    !saved.reviewed_by && !saved.released_by && saved.elapsed_ms == null, "same unreviewed full filing");
  const after = await inspections(receipt.id);
  const added = after.filter((r: Any) => !access.some((prev: Any) => prev.id === r.id));
  assert(added.length === 1 && after.length === access.length + 1, "one fresh private inspection receipt");
  const entry = added[0];
  const stamp = Date.parse(entry.created_at);
  assert(entry.actor_id === investigator && stamp >= started - 30_000 && stamp <= Date.now() + 30_000,
    "new dated inspection by this investigator");
  const copy = await rowById("exam_manifest", entry.manifest_id);
  for (const obj of [entry, copy]) {
    for (const [field, value] of Object.entries({ ...scope, request_id: receipt.id })) {
      assertEq(obj?.[field], value, "inspection bound to " + field);
    }
  }
  assert(copy.id && copy.id === entry.manifest_id && (entry.sha256 ?? null) === (copy.sha256 ?? null),
    "log identifies the saved inspection");
  // The API keeps its original findings strings for earlier readers.
  // The private snapshot stores the inventory itself and derives
  // completeness from document presence, constrained by missing[].
  assert([2, 3].includes(copy.revision) && copy.document === null && copy.missing.length > 0, "private inventory only");
  findings({ ...copy, sources: copy.findings, complete: copy.document !== null });
  if (response) {
    assertEq(JSON.stringify(response.sources), JSON.stringify(copy.findings), "exact persisted source inventory");
    assertEq(JSON.stringify(response.missing), JSON.stringify(copy.missing), "exact saved gaps");
    assert(response.request_id === receipt.id && response.manifest_id === copy.id && (response.sha256 ?? null) === (copy.sha256 ?? null),
      "logged the exact returned inspection");
  }
  const files = await core().from("exam_manifest").select("document").eq("request_id", receipt.id);
  assert(!files.error && files.data?.length && files.data.every((r: Any) => r.document == null),
    "no full or partial document on any inspection");
  for (const resource of [receipt.id, copy.id, "membership:" + harbor]) {
    const events = await core().from("event").select("code,payload").eq("resource_id", resource);
    assert(!events.error && events.data, "read audit evidence");
    for (const event of events.data!) {
      assert(!/\.(?:fulfilled|released|completed)$/.test(event.code), "no false completion");
      privateOnly(event.payload, [receipt.requested_for, ...(copy.sha256 ? [copy.sha256] : []), ...test.f.contacts.map((r: Any) => r.message),
        ...test.f.referrals.map((r: Any) => r.reason)]);
    }
  }
  console.log({ pending: receipt.id, inspection: entry.id, inspected_at: entry.created_at });
}
