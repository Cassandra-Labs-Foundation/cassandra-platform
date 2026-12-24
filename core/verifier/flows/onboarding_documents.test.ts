// Follow a partner from an incomplete submission to a recorded attestation
// and independent staff readback. The server owns the clock and chart.
import { api, assert, assertEq, core, flow, uid } from "./helpers.ts";
import { addOwner, business, cast, person, verify } from "../scenarios/support.ts";

flow("Ownership evidence: scope, original content and certification", async () => {
  const { client: key, bank, analyst } = await cast();
  const run = uid();
  const company = await business(key, "E2E documents " + run);
  const owner = await person(key, "E2E document owner " + run);
  const stranger = await person(key, "E2E unrelated " + run);
  await addOwner(key, company, owner, 100);
  await verify(key, owner);
  assertEq((await api("POST", `/entities/${company}/roles`, {
    person_entity_id: owner, role: "controlling_person",
  }, { key })).status, 201, "controller");
  const evidence = {
    type: "ownership_evidence", attached: "register.txt", subject_ref: company,
    content_text: `E2E share register ${run}\n${owner} owns 100% of ${company}.`,
    parent_entity_id: company, owner_entity_id: owner,
  };
  const certification = {
    type: "bo_certification", attached: "certification.txt", subject_ref: company,
    content_text: `E2E attestation ${run}. I, ${owner}, certify the recorded chart of ${company}.`,
    certified_by: owner,
  };
  const post = (body: object, seat = key, idem = uid()) => api("POST", "/documents", body, { key: seat, idem });
  assertEq((await post(certification)).status, 409, "no certification without linked evidence");
  for (const seat of [bank, analyst]) {
    assertEq((await post(evidence, seat)).status, 403, "staff read only");
  }
  assertEq((await post({ ...evidence, content_text: "" })).status, 400, "name alone is not evidence");
  assertEq((await post({ ...evidence, owner_entity_id: stranger })).status, 409, "unrelated holder");
  assertEq((await post({ ...evidence, parent_entity_id: stranger })).status, 409, "wrong parent");
  assertEq((await post({ ...evidence, type: "trust_certification" })).status, 409, "no trust on this line");
  assertEq((await post({ ...certification, certified_at: "2020-01-01" })).status, 400, "no backdating");
  const idem = uid();
  const stored = await post(evidence, key, idem);
  assertEq(stored.status, 201, "upload");
  const replay = await post(evidence, key, idem);
  assertEq(replay.body.id, stored.body.id, "same upload");
  assertEq((await post({ ...evidence, content_text: "replaced" }, key, idem)).status, 409, "cannot replace");
  assertEq((await post({ ...certification, certified_by: stranger })).status, 409, "unrelated certifier");
  const cert = await post(certification);
  assertEq(cert.status, 201, "documented and certified");
  assertEq(cert.body.evidence_ids?.length, 1, "one linked document");
  assertEq(cert.body.evidence_ids[0], stored.body.id, "binding to specific supporting material");
  assertEq(cert.body.certified_at, cert.body.created_at, "server timestamp");
  for (const seat of [bank, analyst, key]) {
    const read = await api("GET", `/documents/${stored.body.id}`, undefined, { key: seat });
    assertEq(read.status, 200, "reopen supporting document");
    assertEq(read.body.content_text, evidence.content_text, "original content");
    const page = await api("GET", `/documents?subject_ref=${company}&limit=1`, undefined, { key: seat });
    assertEq(page.body.data[0].id, cert.body.id, "most recent");
    const cursor = encodeURIComponent(page.body.pagination.next_after);
    const next = await api("GET", `/documents?subject_ref=${company}&after=${cursor}`, undefined, { key: seat });
    assertEq(next.body.data[0].id, stored.body.id, "older evidence");
  }
  const audit = await core().from("event").select("payload,provenance")
    .eq("resource_id", company).eq("code", "document.onboarding.recorded");
  assert(!audit.error && audit.data?.length === 2, "one event per document");
  assert(audit.data?.every((row) => row.provenance === "demo" && !JSON.stringify(row.payload).includes(run)), "private text excluded");
  const instance = await core().from("instance").select("id").limit(1).single();
  const foreign = `ptnr_docs_${run}`;
  const org = `ent_docs_${run}`;
  const partner = await core().from("partner").insert({
    id: foreign, name: "E2E document scope", instance_id: instance.data!.id, status: "offboarded",
  });
  assert(!partner.error, "create foreign partner");
  try {
    const fixture = await core().from("entity").insert({ id: org, name: "E2E foreign", type: "business", partner_id: foreign });
    assert(!fixture.error, "create foreign organization");
    assertEq((await api("GET", `/documents?subject_ref=${org}`, undefined, { key })).status, 404, "foreign listing");
    assertEq((await post({ ...certification, subject_ref: org })).status, 404, "foreign upload");
  } finally {
    const entities = await core().from("entity").delete().eq("partner_id", foreign).eq("id", org);
    const cleanup = await core().from("partner").delete().eq("id", foreign);
    assert(!entities.error && !cleanup.error, "remove temporary foreign records");
  }
});
