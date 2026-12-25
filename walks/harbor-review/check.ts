import { API } from "../../core/verifier/contract/helpers.ts";
import { flow } from "../../core/verifier/flows/helpers.ts";
import { actor, type Any, api, assert, assertEq, core, rowById, uid } from "../../core/verifier/scenarios/support.ts";
import { demoOnly, officerId, requestPath } from "../harbor-request/evidence.ts";
import { type Case, privateOnly, restricted, setup } from "./cases.ts";
import { inspectDocument, noDelivery, type Proof, reconcile } from "./evidence.ts";

const path = (request: Any, action: string, subject = request.subject_ref) =>
  "/exam-requests/" + encodeURIComponent(request.id) + "/" + action + "?subject_ref=" + encodeURIComponent(subject);

async function denied(
  test: Case, request: Any, action: string, key: string | null | undefined, body: Any,
  statuses: number[], subject?: string,
) {
  const r = await api(body ? "POST" : "GET", path(request, action, subject), body, { key });
  assert(statuses.includes(r.status), action + " refusal, received " + r.status);
  privateOnly(r.body, [...test.hidden, test.facts.full.requested_for]);
}

async function incomplete(test: Case, request: Any) {
  const { c } = test;
  const r = await api("POST", path(request, "inspect"), {}, { key: c.compliance });
  assertEq(r.status, 200, "inspect incomplete case");
  restricted(r.headers);
  assert(r.body.request_id === request.id && r.body.complete === false && !r.body.document &&
    !r.body.download_url && Array.isArray(r.body.missing), "unavailable file and identified gaps");
  const missing = request.scope === "full" ? ["client_file", "ai_conversations"] : ["support_contacts"];
  assert(missing.every((item) => r.body.missing.includes(item)), "actual missing evidence named");
  const ref = { manifest_id: r.body.manifest_id, sha256: r.body.sha256 };
  assert(Boolean(ref.manifest_id), "saved inspection record for these gaps");
  await denied(test, request, "review", c.compliance, ref, [409]);
  await denied(test, request, "release", c.compliance, ref, [409]);
  await denied(test, request, "download", c.bankBsa, undefined, [403, 404, 409]);
  await noDelivery(test, request);
}

async function transition(test: Case, action: string, proof: Proof) {
  const { limited } = test.facts;
  const route = path(limited, action);
  const once = { key: test.c.compliance, idem: uid() };
  const altered = { ...proof, sha256: (proof.sha256[0] === "0" ? "1" : "0") + proof.sha256.slice(1) };
  await denied(test, limited, action, once.key, altered, [409]);
  await denied(test, limited, action, once.key, { ...proof, scope: "full", exclude: ["referrals"] }, [400, 422]);
  await denied(test, limited, action, once.key, proof, [404], test.other);
  for (const key of [test.c.client, test.c.bankBsa, test.c.analyst, test.c.bank, undefined]) {
    await denied(test, limited, action, key, proof, [403, 404]);
  }
  const first = await api("POST", route, proof, once);
  assertEq(first.status, 200, action + " the inspected record");
  restricted(first.headers);
  assert(first.body.manifest_id === proof.manifest_id && first.body.sha256 === proof.sha256 &&
    first.body.request_id === limited.id, "same inspected file");
  const replay = await api("POST", route, proof, once);
  assertEq(replay.status, 200, "recover known " + action + " receipt");
  assertEq(replay.headers.get("Idempotent-Replayed"), "true", "receipt replay");
  assert(JSON.stringify(replay.body) === JSON.stringify(first.body), "unchanged decision receipt");
  const reused = await api("POST", route, altered, once);
  assertEq(reused.status, 409, "refuse changed decision under original key");
  await denied(test, limited, action, once.key, proof, [409]);
}

// Only disposable credentials minted by this run are moved. The instance,
// its owner and the case never change. The flow revokes them on teardown.
async function isolation(test: Case) {
  const { facts: { limited }, instance } = test;
  const foreign = "inst_e2e_exam_" + uid();
  for (const duty of ["officer", "investigator"]) {
    const bank = duty === "officer";
    const key = bank ? await actor("cu_admin", ["bsa_officer"]) : await actor("pynthia_ops", ["bsa_investigator"]);
    const id = bank ? officerId(key) : officerId(key).replace("cu_admin", "pynthia_ops");
    const detail = requestPath(limited.subject_ref, limited.id);
    const ok = await api("GET", detail, undefined, { key });
    assert(ok.status === 200 && ok.body.id === limited.id && !ok.body.document,
      "new local duty can see request metadata only");
    const moved = await core().from("api_token").update({ instance_id: foreign })
      .eq("id", id).eq("instance_id", instance).eq("status", "active").eq("token_prefix", "cass_test")
      .select("id,instance_id").single();
    assert(!moved.error && moved.data?.id === id && moved.data.instance_id === foreign, "separate test instance");
    const refused = await api("GET", detail, undefined, { key });
    assertEq(refused.status, 401, "no cross-instance metadata");
    privateOnly(refused.body, test.hidden);
    await denied(test, limited, "download", key, undefined, [401]);
    if (!bank) await denied(test, limited, "inspect", key, {}, [401]);
  }
}

demoOnly();
flow("Harbor: block incomplete requests and release only the exact separately requested file", async () => {
  const test = await setup();
  const { c, facts: { full, limited, excluded }, other } = test;
  await incomplete(test, full);
  await incomplete(test, test.empty);
  const noFile = (request: Any) => denied(test, request, "download", c.bankBsa, undefined, [403, 404, 409]);
  await noFile(limited);
  for (const key of [c.bankBsa, c.client, c.analyst, c.bank, undefined]) {
    await denied(test, limited, "inspect", key, {}, [403, 404]);
  }
  await denied(test, limited, "inspect", c.compliance, {}, [404], other);
  for (const change of [{ window_end: new Date().toISOString() }, { scope: "full" },
    { exclude: ["referrals"] }, { document: "{}" }]) {
    await denied(test, limited, "inspect", c.compliance, change, [400, 422]);
  }
  const inspection = await api("POST", path(limited, "inspect"), {}, { key: c.compliance });
  assertEq(inspection.status, 200, "TFE inspects the limited file");
  restricted(inspection.headers);
  const { manifest_id, sha256, document } = inspection.body;
  for (const wrong of [full, test.empty]) {
    const row = await api("GET", requestPath(wrong.subject_ref, wrong.id), undefined, { key: c.bankBsa });
    assertEq(row.status, 200, "bank reopens incomplete request");
    assert(row.body.status === "pending" && !row.body.download_url && !row.body.export &&
      !row.body.document && !row.body.fulfilled_at && !row.body.released_at, "incomplete request withheld");
    privateOnly(row.body, [sha256, manifest_id, ...test.hidden]);
  }
  const proof = { manifest_id, sha256 };
  assert(inspection.body.complete === true && inspection.body.request_id === limited.id,
    "only this specific request can be completed");
  privateOnly(inspection.body, excluded);
  await inspectDocument(test, proof, document);
  const stored = await rowById("exam_manifest", manifest_id);
  assert(stored?.document === document && stored.sha256 === sha256 && stored.request_id === limited.id,
    "durable original before any action");
  const another = await actor("pynthia_ops", ["bsa_investigator"]);
  await denied(test, limited, "review", another, proof, [403, 409]);
  await denied(test, limited, "release", c.compliance, proof, [409]);
  await denied(test, full, "review", c.compliance, proof, [404, 409]);
  await denied(test, full, "release", c.compliance, proof, [404, 409]);
  for (const stage of ["inspected", "reviewed"]) {
    await noFile(limited);
    const row = await api("GET", requestPath(limited.subject_ref, limited.id), undefined, { key: c.bankBsa });
    assertEq(row.status, 200, stage + " metadata available");
    restricted(row.headers);
    assert(!row.body.fulfilled_at && !row.body.released_at && !row.body.export &&
      !row.body.document && !row.body.download_url, "no early delivery");
    privateOnly(row.body, [sha256, manifest_id, ...test.hidden.slice(1)]);
    const before = await core().from("exam_access").select("id").eq("request_id", limited.id)
      .in("action", ["release", "download"]);
    assert(!before.error && before.data?.length === 0, "no premature log");
    if (stage === "inspected") await transition(test, "review", proof);
  }
  await denied(test, limited, "release", another, proof, [403, 409]);
  await transition(test, "release", proof);
  await noFile(full);
  await noFile(test.empty);
  await denied(test, limited, "download", c.bankBsa, undefined, [404], other);
  for (const key of [null, undefined, c.client, c.bank, c.analyst, c.compliance, await actor("cu_admin", ["bsa_officer"])]) {
    await denied(test, limited, "download", key, undefined, [401, 403, 404]);
  }
  await isolation(test);
  for (const _ of [1, 2]) {
    const file = await fetch(API + path(limited, "download"), {
      headers: { "X-Api-Key": c.bankBsa }, redirect: "error", signal: AbortSignal.timeout(30_000),
    });
    assertEq(file.status, 200, "requesting bank downloads real file");
    restricted(file.headers);
    assert(/^attachment\b/i.test(file.headers.get("content-disposition") ?? ""), "downloadable attachment");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const expected = new TextEncoder().encode(document);
    assert(bytes.length === expected.length && bytes.every((b, i) => b === expected[i]), "unaltered reviewed bytes");
  }
  const read = await api("GET", requestPath(limited.subject_ref, limited.id), undefined, { key: c.bankBsa });
  assertEq(read.status, 200, "bank reopens released case");
  restricted(read.headers);
  const receipt = read.body;
  privateOnly(receipt, [...excluded, ...test.hidden.slice(1)]);
  assert(receipt.status === "released" && receipt.id === limited.id && receipt.scope === limited.scope &&
    receipt.subject_ref === limited.subject_ref && receipt.requested_for === limited.requested_for &&
    receipt.requested_by === test.officer && receipt.released_by === test.investigator &&
    Date.parse(receipt.requested_at) === Date.parse(limited.requested_at) &&
    Date.parse(receipt.fulfilled_at) === Date.parse(receipt.released_at), "saved limited release and timing");
  await reconcile(test, { ...proof, fulfilled_at: receipt.fulfilled_at, elapsed_ms: receipt.elapsed_ms });
  await noDelivery(test, test.empty);
});
