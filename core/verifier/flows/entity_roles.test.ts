// Follow a partner through recording a verified control person, recovering a
// lost response, and handing the record to the bank without giving it a write.
import { api, assert, assertEq, core, flow, uid } from "./helpers.ts";
import { business, cast, person, trust, verify } from "../scenarios/support.ts";

flow("CDD roles: verified, scoped, reviewed and audited", async () => {
  const { client: key, bank, analyst } = await cast();
  const run = uid();
  const org = await business(key, "E2E role tests " + run);
  const family = await trust(key, "E2E role trust " + run);
  const who = await person(key, "E2E role holder " + run);
  const path = `/entities/${org}/roles`;
  const grant = { person_entity_id: who, role: "controlling_person", title: "CEO" };
  assertEq((await api("POST", path, grant, { key })).status, 409, "unverified person");
  await verify(key, who);
  for (const seat of [bank, analyst]) {
    assertEq((await api("POST", path, grant, { key: seat })).status, 403, "staff cannot self-assign");
  }
  assertEq((await api("POST", path, { ...grant, role: "trustee" }, { key })).status, 400, "wrong target type");
  assertEq((await api("POST", path, { ...grant, person_entity_id: family }, { key })).status, 400, "non-person");
  // The demo has only one active partner. Put two disposable records under
  // a different partner without changing the owner of any existing data.
  const instance = await core().from("instance").select("id").limit(1).single();
  assert(!instance.error, "read instance");
  const foreign = `ptnr_roles_${run}`;
  const otherOrg = `ent_roles_org_${run}`;
  const otherPerson = `ent_roles_person_${run}`;
  const partner = await core().from("partner").insert({
    id: foreign, name: "E2E role scope", instance_id: instance.data!.id, status: "offboarded",
  });
  assert(!partner.error, "set up foreign partner");
  try {
    const fixtures = await core().from("entity").insert([
      { id: otherOrg, name: "E2E foreign org", type: "business", partner_id: foreign },
      { id: otherPerson, name: "E2E foreign holder", type: "person", partner_id: foreign },
    ]);
    assert(!fixtures.error, "set up foreign entities");
    const foreignPath = `/entities/${otherOrg}/roles`;
    assertEq((await api("GET", foreignPath, undefined, { key })).status, 404, "foreign read");
    assertEq((await api("POST", foreignPath, grant, { key })).status, 404, "foreign target");
    assertEq((await api("POST", path, { ...grant, person_entity_id: otherPerson }, { key })).status, 404, "foreign person");
  } finally {
    const entities = await core().from("entity").delete().eq("partner_id", foreign).in("id", [otherOrg, otherPerson]);
    const cleanup = await core().from("partner").delete().eq("id", foreign);
    assert(!entities.error && !cleanup.error, "remove temporary foreign records");
  }
  const idem = uid();
  const created = await api("POST", path, grant, { key, idem });
  assertEq(created.status, 201, "grant");
  const replay = await api("POST", path, grant, { key, idem });
  assertEq(replay.status, 201, "retry");
  assertEq(replay.body.id, created.body.id, "same assignment");
  assertEq((await api("POST", path, { ...grant, title: "CFO" }, { key, idem })).status, 409, "different request");
  const other = await person(key, "E2E second person " + run);
  await verify(key, other);
  assertEq((await api("POST", path, { ...grant, person_entity_id: other }, { key })).status, 409, "second control person");
  const review = await api("GET", path, undefined, { key: bank });
  assertEq(review.status, 200, "bank read");
  assertEq(review.body.data.length, 1, "one assignment");
  assertEq(review.body.data[0].person_entity_id, who, "correct person");
  const { data, error } = await core().from("event").select("payload,provenance")
    .eq("resource_id", org).eq("code", "entity.role.added");
  assert(!error && data?.length === 1, "one recorded event");
  assertEq(data?.[0].payload.role_id, created.body.id, "event belongs to assignment");
  assertEq(data?.[0].provenance, "demo", "demo provenance");
});
