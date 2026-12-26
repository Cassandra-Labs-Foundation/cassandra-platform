import { API } from "../../core/verifier/contract/helpers.ts";
import { ENABLED } from "../../core/verifier/flows/helpers.ts";
import { type Any, api, assert, assertEq, core, eventCodes } from "../../core/verifier/scenarios/support.ts";

export function demoOnly() {
  assert(ENABLED && API === "https://jynsipdvrgqdkeqrlzcv.functions.supabase.co/api" &&
    Deno.env.get("SUPABASE_URL") === "https://jynsipdvrgqdkeqrlzcv.supabase.co", "Harbor requires demo credentials");
}

export const requestPath = (subject: string, id?: string) =>
  "/exam-requests" + (id ? "/" + encodeURIComponent(id) : "") + "?subject_ref=" + encodeURIComponent(subject);

// Match the run-scoped credential the harness minted, never a caller-entered name.
export const officerId = (key: string) => "tok_test_cu_admin_" + key.slice("cass_test_".length, "cass_test_".length + 12);

export type Filing = {
  subject: string; purpose: string; officer: string; started: number; ended: number;
};

export function pending(row: Any, filing: Filing, original?: Any) {
  assert(typeof row?.id === "string" && row.id.trim(), "request receipt number");
  assertEq(row.subject_ref, filing.subject, "requested business");
  assertEq(row.requested_by, filing.officer, "authenticated officer");
  assertEq(row.requested_for, filing.purpose, "review purpose");
  assertEq(row.window_days, 90, "original period");
  const stamp = Date.parse(row.requested_at);
  assert(stamp >= filing.started - 30_000 && stamp <= filing.ended + 30_000, "server filing time");
  assertEq(Date.parse(row.window_end), stamp, "upper bound fixed at submission");
  assertEq(stamp - Date.parse(row.window_start), 90 * 86_400_000, "exact 90-day window");
  assertEq(row.status, "pending", "request awaiting review");
  assertEq(row.fulfilled_at, null, "unfulfilled");
  assert(row.export == null && row.released_at == null && row.download_url == null, "no early bundle");
  if (original) {
    assertEq(row.id, original.id, "same request");
    assertEq(stamp, Date.parse(original.requested_at), "saved time unchanged");
  }
}

export async function audit(id: string, filing: Filing) {
  const saved = await core().from("exam_request").select("*").eq("subject_ref", filing.subject).single();
  assert(!saved.error && saved.data?.id === id, "exactly one saved request on this new business");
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

export async function reopen(key: string, filing: Filing, original: Any) {
  const queue = await api("GET", requestPath(filing.subject), undefined, { key });
  assertEq(queue.status, 200, "open exam queue");
  assert(Array.isArray(queue.body.data) && queue.body.data.length === 1, "one entry for this exact business");
  pending(queue.body.data[0], filing, original);
  const detail = await api("GET", requestPath(filing.subject, original.id), undefined, { key });
  assertEq(detail.status, 200, "reopen request");
  pending(detail.body, filing, original);
}
