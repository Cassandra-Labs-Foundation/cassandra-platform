// Provisional supplement for Bright 5, 5b and the pending side of 17.
// No verification, opening decision, funding or successful disclosure here.
import { flow } from "../flows/helpers.ts";
import { brightLogin, brightProject } from "./bright_clients.ts";
import {
  actor, addOwner, type Any, api, assert, assertEq, business, core, dollars, person,
  prepareWire, rowById, uid,
} from "./support.ts";

type Login = Awaited<ReturnType<typeof brightLogin>>;
type Response = Awaited<ReturnType<typeof api>>;
const cashScope = "GET /entities/{id}/cash-view";
const path = "/privacy/sharing-proposals";
const maple = { name: "Maple Parts Co.", country: "US", routing_number: "021000021", account_number: "4401229911" };

function refused(r: Response, label: string, codes = [403, 404]) {
  assert(codes.includes(r.status), `${label}: HTTP ${r.status}`);
  assert(r.body?.status === r.status && r.body.type && r.body.title, label + ": explicit refusal");
  const text = JSON.stringify(r.body);
  assert(!/"(?:data|balance[^"]*|monthly_spend[^"]*|runway[^"]*|payments?|payees?|beneficiary|amount[^"]*|token|scopes|auth_user_id|account_number)"\s*:/i.test(text),
    label + ": no cash, account, permission or payment fields in refusal");
}
function noCredential(r: Response) {
  assert(!/"(?:token|access_token|token_id|api_key)"\s*:\s*"[^"]+"/i.test(JSON.stringify(r.body)),
    "pending instruction must not return a bearer credential");
}
function dated(value: unknown): number {
  assert(typeof value === "string" && Number.isFinite(Date.parse(value)), "recorded time");
  return Date.parse(String(value));
}

flow("Bright sharing: Ana records and withdraws a cash instruction before clearance", async () => {
  brightProject();
  const run = uid();
  const partner = await actor("partner");
  const bank = await actor("cu_admin");
  const bright = await business(partner, `E2E Bright Labs Inc. ${run}`);
  const other = await business(partner, `E2E unrelated company ${run}`);
  const logins: Login[] = [];
  const sessions = new Set<string>();
  const enroll = async (label: string, name: string, role: string, company = bright) => {
    const id = await person(partner, `E2E ${name} ${run}`);
    const login = await brightLogin(label);
    logins.push(login);
    return { company, login, id, role, key: "", session: "" };
  };
  const stillPending = async (seat: Awaited<ReturnType<typeof enroll>>) => {
    const r = await api("GET", "/client-sessions/current", undefined, { key: seat.key });
    assertEq(r.status, 200, "personal session still works");
    assertEq(r.body.person_entity_id, seat.id, "same person");
    assertEq(r.body.entity_id, seat.company, "same business");
    assertEq(r.body.role, seat.role, "unchanged assignment");
    assertEq(r.body.status, "pending", "no active authority");
    assert(r.body.session_id && (!seat.session || r.body.session_id === seat.session), "same session");
    seat.session = r.body.session_id;
  };
  const connections = async () => {
    const result = await core().from("connection").select("*").in("entity_id", [bright, other]);
    assert(!result.error && result.data, "reopen permissions for both test companies");
    return result.data!;
  };
  const records = async () => {
    assertEq((await connections()).length, 0, "no generic connection issued");
    const result = await core().from("sharing_proposal").select("*").in("entity_id", [bright, other]);
    assert(!result.error && result.data, "reopen proposed instructions for both test companies");
    return result.data!;
  };
  try {
    const enrolled = await Promise.allSettled([
      enroll("Ana", "Ana Cruz", "administrator"),
      enroll("Ben", "Ben Lee", "approver"),
      enroll("Kate", "Kate Hall", "viewer"),
      enroll("OtherAdmin", "Unrelated applicant", "administrator", other),
    ]);
    const seats = enrolled.map((item) => {
      if (item.status === "rejected") throw item.reason;
      return item.value;
    });
    const [ana, ben, kate, unrelated] = seats;
    assertEq(new Set(logins.map((l) => l.user)).size, 4, "distinct authenticated users");
    await addOwner(partner, bright, ana.id, 55);
    await addOwner(partner, bright, ben.id, 35);
    for (const seat of seats) {
      const r = await api("POST", `/entities/${seat.company}/roles`, {
        person_entity_id: seat.id, role: seat.role, auth_user_id: seat.login.user,
      }, { key: partner, headers: { "X-Client-Authorization": `Bearer ${seat.login.bearer}` } });
      assertEq(r.status, 201, "nominate " + seat.role);
      assertEq(r.body.status, "pending", "role pending");
      seat.key = await seat.login.bind(partner, seat.company, seat.id);
      sessions.add(seat.key);
      await stillPending(seat);
    }
    assertEq(sessions.size, 4, "distinct personal sessions");
    const input = {
      entity_id: bright, party_id: "oak_ventures", viewer_id: kate.id, scopes: [cashScope],
    };
    const propose = (key: string, changes: Any = {}, idem = uid()) =>
      api("POST", path, { ...input, ...changes }, { key, idem });
    refused(await propose(ana.key), "cannot file without a pending checking application", [403]);
    const apply = await api("POST", "/accounts", { entity_id: bright, account_type: "checking" }, { key: partner });
    assertEq(apply.status, 201, "apply for checking");
    const checking = apply.body.id;
    assert(checking && apply.body.status === "pending", "application pending");
    const held = async () => {
      const r = await api("GET", `/account-openings?entity_id=${bright}`, undefined, { key: bank });
      assertEq(r.status, 200, "staff reopen pending application");
      const row = r.body.data.find((item: Any) => item.id === checking);
      assert(row?.entity_id === bright && row.status === "pending" && row.identity_hold === true &&
        row.approved_by == null && row.approved_at == null, "identity hold and no decision");
      assert((await rowById("account", checking)) == null, "checking never opened");
    };
    await held();

    const read = (url: string, key = kate.key) => api("GET", url, undefined, { key });
    const cash = () => read(`/entities/${bright}/cash-view`);
    refused(await cash(), "Kate before proposal", [403]);
    for (const key of [ben.key, kate.key, unrelated.key, partner]) {
      refused(await propose(key), "only Ana can propose", [400, 403, 404, 422]);
    }
    refused(await propose(unrelated.key, { entity_id: other }), "viewer nominated for another business", [403]);
    for (const change of [
      { party_id: "pine" }, { party_id: "oak_ventures_other" }, { party_id: ["oak_ventures"] },
      { scopes: ["*"] }, { scopes: [[cashScope]] }, { scopes: [cashScope, cashScope] },
      { scopes: ["GET /entities/*"] }, { status: "active" }, { proposed_by: ana.id },
      { viewer_id: ben.id }, { viewer_id: unrelated.id }, { entity_id: other },
      { granted_by: ben.id }, { scopes: [cashScope, "GET /accounts/{id}"] },
      { scopes: [cashScope, "POST /payments/wire/prepare"] },
    ]) {
      refused(await propose(ana.key, change), "invalid or expanded instruction", [400, 403, 404, 409, 422]);
    }
    refused(await api("POST", path, input, { key: ana.key, idem: null }), "missing key", [400]);
    const legacy = "/privacy/connections";
    for (const key of [ana.key, partner]) {
      for (const body of [input, { ...input, scopes: ["GET /accounts/{id}"] },
        { entity_id: bright, party_id: input.party_id, scopes: ["GET /accounts/{id}"] },
        { entity_id: bright, party_id: "budget_app", scopes: [cashScope] },
        { entity_id: bright, party_id: "budget_app", scopes: ["GET /accounts/{id}"] },
        { entity_id: bright, party_id: "budget_app", scopes: ["*"] }]) {
        refused(await api("POST", legacy, body, { key }), "no generic token for an application", [400, 403, 404, 422]);
      }
    }
    assertEq((await records()).length, 0, "refusals created no permission");

    const submission = uid();
    const [created, concurrent] = await Promise.all([propose(ana.key, {}, submission), propose(ana.key, {}, submission)]);
    assertEq(concurrent.status, 201, "concurrent retry");
    assertEq(concurrent.body.data?.id, created.body.data?.id, "concurrent retry has the same receipt");
    noCredential(concurrent);
    assertEq(created.status, 201, "Ana records a pending instruction");
    noCredential(created);
    assertEq(created.body.access_enabled, false, "proposal enables no access");
    assertEq(created.body.data?.status, "pending", "receipt clearly pending");
    const id = created.body.data?.id;
    assert(typeof id === "string" && id.length > 0, "receipt identifies proposal");
    const withdraw = (key: string, body: Any = {}) => api("POST", `${path}/${id}/revoke`, body, { key });
    const inspect = async (state: "pending" | "revoked") => {
      const rows = await records();
      assertEq(rows.length, 1, "one proposal across both businesses");
      const [row] = rows;
      const receipt = await read(`${path}/${id}`, ana.key);
      assertEq(receipt.status, 200, "Ana reopens her instruction");
      noCredential(receipt);
      assert(!/proposal_key|session_id|revocation_key|auth_user_id|token_hash/.test(JSON.stringify(receipt.body)),
        "receipt keeps authentication and replay references private");
      assertEq(receipt.body.access_enabled, false, "no access enabled");
      for (const field of ["id", "status", "entity_id", "proposed_by", "party_id", "viewer_id", "proposed_at",
        "scopes", "revoked_by", "revoked_at"]) {
        assertEq(JSON.stringify(receipt.body.data[field]), JSON.stringify(row[field]), "matches saved " + field);
      }
      assertEq(row.proposed_by, ana.id, "only Ana proposed");
      assertEq(row.proposal_session_id, ana.session, "original MFA session retained");
      assertEq(row.id, id, "original proposal");
      assertEq(row.entity_id, bright, "Bright only");
      assertEq(row.party_id, input.party_id, "Oak only");
      assertEq(row.viewer_id, kate.id, "Kate only");
      assertEq(JSON.stringify(row.scopes), JSON.stringify([cashScope]), "cash only");
      assertEq(row.status, state, "instruction state");
      assert(row.token_id == null, "no sharing token before clearance");
      const audit = await core().from("event").select("id,code,payload,created_at")
        .eq("resource_id", id).order("created_at");
      assert(!audit.error && audit.data, "read proposal history");
      const events = audit.data!;
      assertEq(events.length, state === "pending" ? 1 : 2, "one proposal, at most one withdrawal, no opens or issuance");
      const proposal = events.find((e) => e.code === "connection.sharing.proposed");
      assert(proposal?.id && proposal.payload.proposed_by === ana.id, "proposal attributed to Ana");
      const when = dated(proposal!.created_at);
      assertEq(dated(row.proposed_at), when, "matching time");
      assertEq(proposal!.payload.viewer_id, kate.id, "original viewer");
      assertEq(proposal!.payload.party_id, input.party_id, "original party");
      assertEq(JSON.stringify(proposal!.payload.scopes), JSON.stringify(input.scopes), "original scope");
      if (state === "pending") {
        assert(row.revoked_at == null && row.revoked_by == null, "no premature withdrawal");
      } else {
        assertEq(row.revoked_by, ana.id, "Ana withdrew");
        assert(dated(row.revoked_at) >= when, "withdrawal follows proposal");
        const removed = events.find((e) => e.code === "connection.sharing.revoked");
        assert(removed?.id && removed.id !== proposal!.id && removed.payload.revoked_by === ana.id &&
          dated(removed.created_at) >= when, "separate dated withdrawal by Ana");
      }
      return { proposal: JSON.stringify(proposal), record: JSON.stringify([row, events]) };
    };
    const initial = await inspect("pending");
    const repeat = await propose(ana.key, {}, submission);
    assertEq(repeat.status, 201, "repeat original submission");
    assertEq(repeat.body.data?.id, id, "same receipt");
    noCredential(repeat);
    assertEq(repeat.headers.get("Idempotent-Replayed"), "true", "receipt replay identified");
    refused(await propose(ana.key), "second instruction", [409]);
    refused(await propose(ana.key, { viewer_id: ben.id }, submission), "changed submission", [403, 409]);
    refused(await cash(), "Kate while pending", [403]);
    await stillPending(kate);
    for (const url of [
      `/entities/${other}/cash-view`, `/entities/${bright}`, `/accounts?entity_id=${bright}`,
      `/accounts/${checking}`, `/wire-transfers?account_id=${checking}`,
    ]) refused(await read(url), "Kate cannot read " + url, [403]);
    refused(await read(`/entities/${bright}/cash-view`, unrelated.key), "unrelated company");
    refused(await prepareWire(kate.key, checking, dollars(1_000), maple, "E2E viewer attempts to pay"), "Kate cannot pay", [403]);
    for (const key of [kate.key, ben.key, unrelated.key, partner]) {
      refused(await read(`${path}/${id}`, key), "only Ana can read her receipt");
      refused(await withdraw(key), "only Ana can withdraw");
    }
    refused(await withdraw(ben.key, { revoked_by: ana.id }), "Ben cannot claim Ana withdrew", [400, 403, 404, 422]);
    assert((await inspect("pending")).record === initial.record, "failed attempts left original proposal intact");
    await stillPending(kate);
    refused(await withdraw(ana.key, { proposal_id: uid() }), "mismatched confirmation", [400]);
    refused(await withdraw(ana.key, { revoked_by: ana.id }), "cannot assert withdrawal identity", [400]);
    refused(await api("POST", `${path}/${id}/revoke`, {}, { key: ana.key, idem: submission }), "changed operation", [409]);
    const removalKey = uid();
    const remove = () => api("POST", `${path}/${id}/revoke`, {}, { key: ana.key, idem: removalKey });
    const removed = await remove();
    assertEq(removed.status, 200, "Ana withdraws pending instruction");
    refused(await cash(), "Kate immediately after withdrawal", [403]);
    await stillPending(kate);
    const final = await inspect("revoked");
    assertEq(removed.body.access_enabled, false, "no access on withdrawal");
    assertEq(removed.body.data?.status, "revoked", "receipt clearly withdrawn");
    assert(final.proposal === initial.proposal, "original proposal retained unaltered");
    const retried = await remove();
    assertEq(retried.status, 200, "recover original withdrawal");
    assertEq(retried.headers.get("Idempotent-Replayed"), "true", "withdrawal replay identified");
    assertEq(JSON.stringify(retried.body), JSON.stringify(removed.body), "identical saved withdrawal");
    const publicTrace = await api("GET", `/compliance/dashboard/trace/${id}`, undefined, { key: null });
    assertEq(publicTrace.status, 200, "public event summary");
    assertEq(publicTrace.body.events.length, 2, "both public event summaries");
    for (const event of publicTrace.body.events) {
      assertEq(JSON.stringify(event.payload), "{}", "no applicant, viewer or instruction details in public events");
    }
    const duplicate = await withdraw(ana.key);
    assert([200, 409].includes(duplicate.status), "withdrawal remains final");
    const replay = await propose(ana.key, {}, submission);
    assert(replay.status === 409 || (replay.status === 201 && replay.body.data?.id === id), "no new permission on replay");
    noCredential(replay);
    refused(await propose(ana.key), "a fresh key cannot restore a withdrawn proposal", [409]);
    refused(await cash(), "Kate after replay", [403]);
    for (const seat of seats) await stillPending(seat);
    await held();
    assert((await inspect("revoked")).record === final.record, "history and withdrawal unchanged");
    const closed = await api("POST", "/client-sessions/current/revoke", {}, { key: ana.key });
    assertEq(closed.status, 200, "close Ana’s session");
    sessions.delete(ana.key);
    refused(await propose(ana.key, {}, submission), "no replay after logout", [401]);
    refused(await read(`${path}/${id}`, ana.key), "no history after logout", [401]);
    refused(await withdraw(ana.key), "no withdrawal after logout", [401]);
    assertEq((await records())[0].status, "revoked", "no stale session can reopen the proposal");
    console.log("Bright instruction retained and withdrawn while pending, no successful cash views");
  } finally {
    try {
      // A red run might have issued a generic sharing credential. Revoke only
      // unexpected test credentials for these freshly created businesses.
      for (const row of await connections()) {
        if (!row.token_id) continue;
        const result = await core().from("api_token").update({ status: "revoked" }).eq("id", row.token_id);
        assert(!result.error, "revoke unexpected test credential");
      }
    } finally {
      try {
        const closed = await Promise.allSettled([...sessions].map((key) =>
          api("POST", "/client-sessions/current/revoke", {}, { key })));
        assert(closed.every((r) => r.status === "fulfilled" && [200, 204].includes(r.value.status)), "close client sessions");
      } finally {
        await Promise.all(logins.map((l) => l.close()));
      }
    }
  }
});
