import { type Any, assert, assertEq, core, eventCodes, rowById } from "../../core/verifier/scenarios/support.ts";
import { type Case, privateOnly } from "./cases.ts";

export type Proof = { manifest_id: string; sha256: string };
export type Delivery = Proof & { fulfilled_at: string; elapsed_ms: number };

function original(actual: Any, expected: Any, exact = false) {
  assert(actual && typeof actual === "object", "saved record required");
  if (exact) assert(Object.keys(actual).length === Object.keys(expected).length, "only agreed fields");
  for (const [k, v] of Object.entries(expected)) {
    const date = /_at$|^window_(?:start|end)$/.test(k);
    assert(date ? Date.parse(actual[k]) === Date.parse(String(v)) : actual[k] === v, "same " + k);
  }
}

export async function inspectDocument(test: Case, proof: Proof, document: string) {
  const { limited, included, excluded } = test.facts;
  assert(typeof document === "string" && document.length > 0 && Boolean(proof.manifest_id), "identified file");
  const bytes = new TextEncoder().encode(document);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  assert(proof.sha256 === hex, "exact bytes match the inspected copy");
  const file = JSON.parse(document);
  privateOnly(file, excluded);
  assert(Object.keys(file).sort().join() === "referrals,request,support_contacts", "exact requested sections only");
  original(file.request, limited, true);
  for (const [section, entries] of Object.entries(included)) {
    const rows = file[section];
    assert(Array.isArray(rows) && rows.length === entries.length && entries.length > 0, "all requested rows");
    for (const source of entries) {
      const row = rows.find((item: Any) => item.id === source.id);
      original(row, source, true);
      original(await rowById(section === "referrals" ? "referral" : "support_contact", source.id), source);
    }
  }
}

export async function noDelivery(test: Case, request: Any) {
  const saved = await rowById("exam_request", request.id);
  original(saved, request);
  assert(saved.status === "pending" && !saved.fulfilled_at && !saved.released_at &&
    !saved.reviewed_at && !saved.completeness_checked, "unfulfilled, unreviewed original");
  const audit = await core().from("exam_access").select("action,actor_id,created_at")
    .eq("request_id", request.id);
  assert(!audit.error && audit.data?.some((row: Any) =>
    row.action === "inspect" && row.actor_id === test.investigator &&
    Date.parse(row.created_at) >= Date.parse(request.requested_at)), "attributed incomplete inspection");
  assert(!audit.data!.some((row: Any) => ["review", "release", "download"].includes(row.action)),
    "incomplete case has no successful review or delivery");
  assert(!(await eventCodes(request.id)).some((code) => /\.(fulfilled|released|completed)$/.test(code)),
    "no false completion");
}

export async function reconcile(test: Case, proof: Delivery) {
  const { facts: { full, limited, subject }, officer, investigator, instance, partner } = test;
  await noDelivery(test, full);
  const requests = await core().from("exam_request").select("*").eq("subject_ref", subject);
  assert(!requests.error && requests.data?.length === 2, "one full and one explicit support request");
  const saved = requests.data!.find((item: Any) => item.id === limited.id);
  original(saved, limited);
  const { manifest_id, sha256 } = proof;
  const scope = { instance_id: instance, partner_id: partner, provenance: "demo", subject_ref: subject };
  original(saved, { ...scope, status: "released", reviewed_by: investigator, released_by: investigator,
    fulfilled_at: proof.fulfilled_at, manifest_id });
  const start = Date.parse(limited.requested_at);
  const reviewed = Date.parse(saved.reviewed_at);
  const released = Date.parse(saved.released_at);
  const end = Date.parse(saved.fulfilled_at);
  assert(start < reviewed && reviewed <= released && released === end && end <= Date.now() + 30_000,
    "filing, review, release and fulfillment in order");
  assertEq(proof.elapsed_ms, end - start, "elapsed time for this filing only");
  const manifests = await core().from("exam_manifest").select("*").eq("request_id", limited.id);
  assert(!manifests.error && manifests.data?.length === 1, "one durable reviewed file");
  const copy = manifests.data![0];
  original(copy, { ...scope, id: manifest_id, sha256 });
  assert(Date.parse(copy.created_at) >= start && Date.parse(copy.created_at) <= reviewed,
    "file saved before review");
  await inspectDocument(test, proof, copy.document);

  const log = await core().from("exam_access").select("*").eq("request_id", limited.id);
  assert(!log.error && log.data, "private audit trail");
  const entries = (action: string) => log.data!.filter((item: Any) => item.action === action);
  for (const [action, count, actor_id, from, to] of [
    ["inspect", 1, investigator, start, reviewed],
    ["review", 1, investigator, reviewed, reviewed],
    ["release", 1, investigator, released, released],
    ["download", 2, officer, released, Date.now() + 30_000],
  ] as const) {
    const rows = entries(action);
    assertEq(rows.length, count, "independent " + action + " receipts");
    for (const row of rows) {
      original(row, { ...scope, manifest_id, actor_id, sha256 });
      const time = Date.parse(row.created_at);
      assert(time >= from && time <= to, "dated " + action + " entry");
      if (action === "release") original(row, { requested_by: officer, purpose: limited.requested_for });
    }
  }
  assert(new Set(entries("download").map((row: Any) => row.id)).size === 2, "both downloads recorded");
  for (const resource of [full.id, limited.id, manifest_id, "membership:" + subject]) {
    const events = await core().from("event").select("payload,code").eq("resource_id", resource);
    assert(!events.error && events.data, "read event evidence");
    for (const event of events.data!) {
      assert(event.code !== "record.bulk_export.completed", "no legacy full export credit");
      privateOnly(event.payload, [...test.hidden, full.requested_for, sha256, manifest_id]);
    }
  }
  console.log({ request: limited.id, elapsed_ms: proof.elapsed_ms, still_pending: full.id });
}
