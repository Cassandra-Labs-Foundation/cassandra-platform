import { actor, api, assert, assertEq, core, uid } from "../../core/verifier/scenarios/support.ts";
import { demoOnly, officerId, requestPath } from "../harbor-request/evidence.ts";

// Like the D23 archive check, use a unique instance and our own fixture rows.
// No changes to the instance singleton, other tenants or any staff credential.
export async function checkIsolation(
  localOfficer: string, subject: string, request: string, records: string[], blocked: string[],
) {
  demoOnly();
  const run = uid() + "_" + crypto.randomUUID();
  const instance = "inst_g16_" + run;
  const owner = "ptnr_g16_" + run;
  const label = "E2E G16 foreign " + run;
  const foreign = "ent_g16_" + run;
  const local = await core().from("instance").select("id").single();
  assert(!local.error && local.data?.id && local.data.id !== instance, "distinct demo instance");
  const key = await actor("cu_admin", ["bsa_officer"]);
  const credential = officerId(key);
  const routes = [requestPath(subject), requestPath(subject, request), ...records];
  for (const route of routes) {
    const ok = await api("GET", route, undefined, { key });
    assertEq(ok.status, 200, "new officer can read in its own instance");
    assert(blocked.some((v) => JSON.stringify(ok.body).includes(v)), "positive control reads actual history");
  }
  console.log({ instance, owner, foreign, credential });
  const partner = await core().from("partner").insert({
    id: owner, instance_id: instance, name: label, status: "active",
  }).select("id").single();
  assert(!partner.error && partner.data?.id === owner, "new fixture partner in its own instance");
  let created = false;
  try {
    const entity = await core().from("entity").insert({
      id: foreign, partner_id: owner, name: label, type: "business",
    }).select("id").single();
    created = !entity.error && entity.data?.id === foreign;
    assert(created, "separate test business");
    const denied = await api("POST", "/exam-requests", {
      subject_ref: foreign, requested_for: label, window_days: 90,
    }, { key: localOfficer });
    assertEq(denied.status, 404, "local officer cannot file against a foreign business");
    const queue = await api("GET", requestPath(foreign), undefined, { key: localOfficer });
    assertEq(queue.status, 200, "foreign queue indistinguishable from empty");
    assert(Array.isArray(queue.body.data) && !queue.body.data.length, "no foreign cases");
    for (const route of [requestPath(foreign, request), ...records.map((path) => {
      const [base, query] = path.split("?");
      const params = new URLSearchParams(query);
      params.set("subject_ref", foreign);
      return base + "?" + params;
    })]) {
      const response = await api("GET", route, undefined, { key: localOfficer });
      assertEq(response.status, 404, "foreign company cannot inherit a local case or its records");
      assert(!blocked.some((v) => JSON.stringify(response.body).includes(v)), "no private content on refusal");
    }
    // Move only the extra test token minted here. The other roles and the
    // stored records remain identical. flow() revokes it even on failure.
    const move = await core().from("api_token").update({ instance_id: instance })
      .eq("id", credential).eq("instance_id", local.data!.id).eq("token_prefix", "cass_test")
      .eq("actor_type", "cu_admin").eq("status", "active").select("instance_id,roles,status").single();
    assert(!move.error && move.data?.instance_id === instance && move.data.status === "active" &&
      move.data.roles.includes("bsa_officer"), "same active officer bound only to the new instance");
    for (const route of routes) {
      const response = await api("GET", route, undefined, { key });
      assertEq(response.status, 401, "a foreign credential cannot authenticate here");
      assert(!blocked.some((v) => JSON.stringify(response.body).includes(v)), "no private content across instances");
    }
  } finally {
    if (created) {
      const cleared = await core().from("entity").delete().eq("id", foreign)
        .eq("name", label).eq("partner_id", owner).select("id").single();
      assert(!cleared.error && cleared.data?.id === foreign, "remove only the test business " + foreign);
    }
    const cleared = await core().from("partner").delete().eq("id", owner).eq("instance_id", instance)
      .eq("name", label).select("id").single();
    assert(!cleared.error && cleared.data?.id === owner, "remove only the test partner " + owner);
    console.log("Temporary foreign fixture removed");
  }
}
