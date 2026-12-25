// Provisional supplement to Bright step 8. No provider simulation or funding.
import { flow } from "../flows/helpers.ts";
import { brightLogin, brightProject } from "./bright_clients.ts";
import {
  actor, addOwner, type Any, api, assert, assertEq, business, core, eventCodes, person, rowById, uid,
} from "./support.ts";

function refused(r: { status: number }, why: string, codes = [403, 404]) {
  assert(codes.includes(r.status), `${why}: HTTP ${r.status}`);
}

flow("Bright recommendation: staff retrieve one written reason and wait for evidence", async () => {
  brightProject();
  const run = uid();
  const partner = await actor("partner");
  const analyst = await actor("pynthia_ops");
  const colleague = await actor("pynthia_ops");
  const bank = await actor("cu_admin");
  const bright = await business(partner, `E2E Bright Labs Inc. ${run}`);
  const other = await business(partner, `E2E unrelated company ${run}`);
  const ana = await person(partner, `E2E Ana Cruz ${run}`);
  const ben = await person(partner, `E2E Ben Lee ${run}`);
  await addOwner(partner, bright, ana, 55);
  await addOwner(partner, bright, ben, 35);
  const login = await brightLogin("Ana");
  let session = "";
  try {
    const role = await api("POST", `/entities/${bright}/roles`, {
      person_entity_id: ana, role: "administrator", auth_user_id: login.user,
    }, { key: partner, headers: { "X-Client-Authorization": `Bearer ${login.bearer}` } });
    assertEq(role.status, 201, "Ana's nomination");
    assertEq(role.body.status, "pending", "no active administrator");
    session = await login.bind(partner, bright, ana);
    const apply = async (account_type: string) => {
      const r = await api("POST", "/accounts", { entity_id: bright, account_type }, { key: partner });
      assertEq(r.status, 201, `submit ${account_type}`);
      assertEq(r.body.status, "pending", "no decision on submission");
      assert(r.body.id && r.body.entity_id === bright, "Bright application");
      return String(r.body.id);
    };
    const checking = await apply("checking");
    const savings = await apply("savings");
    assert(checking !== savings, "distinct requests");
    const queue = `/account-openings?entity_id=${bright}`;
    const list = async (key: string) => {
      const r = await api("GET", queue, undefined, { key });
      assertEq(r.status, 200, "reopen Bright applications");
      assertEq(r.body.data.length, 2, "both applications and no others");
      return [checking, savings].map((id, i) => {
        const row = r.body.data.find((item: Any) => item.id === id);
        assertEq(row?.entity_id, bright, "correct business");
        assertEq(row.account_type, i === 0 ? "checking" : "savings", "correct product");
        assertEq(row.status, "pending", "still pending");
        assert(row.approved_by == null && row.approved_at == null && row.reason == null, "no bank decision");
        return row;
      });
    };
    const fields = ["recommendation", "recommendation_reason", "recommended_by", "recommended_at"];
    const blank = (row: Any) => assert(fields.every((field) => row[field] == null), "no recommendation");
    (await list(analyst)).forEach(blank);
    const reason = `Bright's founders report 90% ownership together.\nRecommend approval once independent checks are complete. E2E ${run}`;
    const input = { recommendation: "approve", reason };
    const recommend = (key: string, body: Any, idem = uid()) =>
      api("POST", `/account-openings/${checking}/recommend`, body, { key, idem });
    for (const invalid of [
      { recommendation: "approve" }, { reason }, { ...input, reason: " \t\n " },
      { ...input, reason: 42 }, { ...input, recommendation: "open" },
      { ...input, status: "approved" }, { ...input, recommended_by: "another-analyst" },
      { ...input, entity_id: other },
    ]) {
      refused(await recommend(analyst, invalid), "invalid recommendation", [400, 422]);
    }
    for (const key of [session, partner, bank]) {
      refused(await recommend(key, input), "only the analyst may recommend");
    }
    (await list(bank)).forEach(blank);

    const approve = (key: string, id: string) => api("POST", `/account-openings/${id}/approve`,
      { reason: `E2E attempted approval before verification ${run}` }, { key });
    const early = await approve(bank, checking);
    assertEq(early.status, 409, "pending nomination alone cannot authorize opening");
    assert(String(early.body.detail).includes("Independent identity checks"), "bank sees the missing identity evidence");
    (await list(bank)).forEach(blank);

    const idem = uid();
    assertEq((await recommend(analyst, input, idem)).status, 201, "record the analyst's recommendation");
    const [original, untouched] = await list(bank);
    blank(untouched);
    assertEq(original.recommendation, "approve", "recommended outcome");
    assertEq(original.recommendation_reason, reason, "exact written reason");
    assert(original.recommended_by && typeof original.recommended_at === "string" &&
      Date.parse(original.recommended_at) >= Date.parse(original.created_at), "attributed and dated after application");
    const author = await rowById("api_token", original.recommended_by);
    assertEq(author?.actor_type, "pynthia_ops", "TFE analyst");
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(analyst)));
    assert(author.token_hash === [...hash].map((n) => n.toString(16).padStart(2, "0")).join(""),
      "attributed to the submitting analyst");
    const reread = async (key: string) => {
      const [file, sibling] = await list(key);
      blank(sibling);
      for (const field of fields) assertEq(file[field], original[field], `original ${field}`);
    };
    await reread(analyst);
    const replay = await recommend(analyst, input, idem);
    assert([200, 201, 409].includes(replay.status), "safe retry");
    refused(await recommend(analyst, input), "no second recommendation", [409]);
    for (const key of [analyst, colleague]) {
      refused(await recommend(key, { ...input, reason: "Replace the original" }), "no overwrite", [409]);
    }
    for (const key of [partner, session, bank]) {
      refused(await recommend(key, input, idem), "a retry key grants no staff authority");
    }
    for (const row of await list(partner)) {
      assert(fields.every((field) => !(field in row)), "staff fields omitted for partner");
      assert(!JSON.stringify(row).includes("independent checks"), "no written reason in partner record");
    }
    refused(await api("GET", queue, undefined, { key: session }), "no client access to the staff file");

    refused(await approve(analyst, checking), "analyst cannot approve");
    refused(await approve(bank, savings), "other application without a recommendation", [409]);
    refused(await approve(bank, checking), "recommendation cannot replace missing evidence", [409, 422]);
    await reread(bank);
    await reread(analyst);
    for (const id of [checking, savings]) {
      assertEq(await rowById("account", id), null, "no ledger account");
      const codes = await eventCodes(id);
      assert(!codes.includes("account.opening.approved"), "no approval event");
      assertEq(codes.filter((code) => code === "account.opening.reviewed").length,
        id === checking ? 1 : 0, "recommendation filed once against checking only");
    }
    const audit = await core().from("event").select("payload").eq("resource_id", checking)
      .eq("code", "account.opening.reviewed").single();
    if (audit.error || !audit.data) throw new Error("Cannot read the public review event");
    const payload = JSON.stringify(audit.data.payload);
    for (const value of ["independent checks", original.recommended_by, "approve"]) {
      assert(!payload.includes(value), "no private rationale, author or outcome in the public event");
    }
    const current = await api("GET", "/client-sessions/current", undefined, { key: session });
    assertEq(current.status, 200, "reopen Ana's session");
    assertEq(current.body.status, "pending", "no activation");
    refused(await api("GET", `/accounts?entity_id=${bright}`, undefined, { key: session }), "no client access");
  } finally {
    try {
      if (session) {
        const ended = await api("POST", "/client-sessions/current/revoke", {}, { key: session });
        assert([200, 204].includes(ended.status), "end client session");
      }
    } finally {
      await login.close();
    }
  }
});
