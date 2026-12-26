// Supplemental Bright step 4, independent of provider receipts and the scored
// scenario. See walks/bright-opening/sessions.md. Never print an auth response.
import { flow } from "../flows/helpers.ts";
import { brightLogin, brightProject } from "./bright_clients.ts";
import { actor, api, assert, assertEq, business, core, person, uid } from "./support.ts";

type Login = Awaited<ReturnType<typeof brightLogin>>;
const proof = (key: string, token: string) => ({
  key,
  headers: { "X-Client-Authorization": `Bearer ${token}` },
});
const current = (key: string) => api("GET", "/client-sessions/current", undefined, { key });
const revoke = (key: string) => api("POST", "/client-sessions/current/revoke", {}, { key });
function refused(r: { status: number }, why: string, statuses = [401, 403]) {
  assert(statuses.includes(r.status), `${why}: HTTP ${r.status}`);
}

flow("Bright sessions: three pending sign-ins, no account access, independent sign-out", async () => {
  brightProject();
  const run = uid();
  const partner = await actor("partner");
  const bank = await actor("cu_admin");
  const company = await business(partner, `E2E Bright Labs sessions ${run}`);
  const roles = `/entities/${company}/roles`;
  const accounts = `/accounts?entity_id=${company}`;
  const sessions = new Set<string>();
  const logins: Login[] = [];
  const exchange = (key: string, bearer: string) =>
    api("POST", "/client-sessions", { entity_id: company }, proof(key, bearer));
  const enroll = async (seat: string, name: string, role: string) => {
    const id = await person(partner, `E2E ${name} ${run}`);
    const login = await brightLogin(seat);
    logins.push(login);
    return { login, grant: { person_entity_id: id, role, auth_user_id: login.user }, key: "" };
  };
  const pending = async ({ grant, key }: Awaited<ReturnType<typeof enroll>>) => {
    const r = await current(key);
    assertEq(r.status, 200, "reopen session");
    assertEq(r.body.entity_id, company, "Bright only");
    assertEq(r.body.person_entity_id, grant.person_entity_id, "own identity");
    assertEq(r.body.role, grant.role, "assigned role only");
    assertEq(r.body.status, "pending", "no bank decision");
    refused(await api("GET", accounts, undefined, { key }), "no pre-opening account access", [403, 404]);
  };
  try {
    // Finish every enrollment before cleanup, even if one sign-in fails.
    const results = await Promise.allSettled([
      enroll("Ana", "Ana Cruz", "administrator"),
      enroll("Ben", "Ben Lee", "approver"),
      enroll("Kate", "Kate Hall", "viewer"),
    ]);
    const people = results.map((r) => {
      if (r.status === "rejected") throw r.reason;
      return r.value;
    });
    const [ana, ben, kate] = people;
    assertEq(new Set(logins.map((l) => l.user)).size, 3, "separate sign-ins");
    const { bearer, aal1 } = ana.login;
    assert(bearer && aal1 && bearer !== aal1, "two distinct assurance levels");
    refused(await exchange(partner, bearer), "no assignment yet", [403, 404]);
    const [header, claims, sig] = bearer.split(".");
    const tampered = `${header}.${claims}.${sig[0] === "A" ? "B" : "A"}${sig.slice(1)}`;
    refused(await api("POST", roles, ana.grant, proof(partner, tampered)), "tampered MFA proof");
    refused(await api("POST", roles, ana.grant, { key: partner }), "partner assertion alone");
    refused(await api("POST", roles, ana.grant, proof(partner, aal1)), "password only");
    refused(await api("POST", roles, ana.grant, proof(partner, ben.login.bearer)), "wrong user");
    refused(await api("POST", roles, ana.grant, proof(bank, bearer)), "bank cannot assign", [403, 404]);

    // The demo has one active partner. As in entity_roles.test.ts, use a
    // disposable person under a separate partner for the cross-partner check.
    const foreign = `ptnr_sessions_${run}`;
    const other = `ent_sessions_${run}`;
    const instance = await core().from("instance").select("id").limit(1).single();
    assert(!instance.error, "read instance");
    const created = await core().from("partner").insert({
      id: foreign,
      name: "E2E session scope",
      instance_id: instance.data!.id,
      status: "offboarded",
    });
    assert(!created.error, "create separate partner");
    try {
      const fixture = await core().from("entity").insert({
        id: other,
        name: "E2E other applicant",
        type: "person",
        partner_id: foreign,
      });
      assert(!fixture.error, "create unrelated applicant");
      refused(
        await api("POST", roles, { ...ana.grant, person_entity_id: other }, proof(partner, bearer)),
        "different partner's applicant",
        [403, 404],
      );
    } finally {
      const removed = await core().from("entity").delete().eq("partner_id", foreign).eq("id", other);
      const cleanup = await core().from("partner").delete().eq("id", foreign);
      assert(!removed.error && !cleanup.error, "remove temporary foreign records");
    }

    assertEq((await api("GET", accounts, undefined, { key: partner })).status, 200, "partner can request accounts");
    for (const seat of people) {
      const { login, grant } = seat;
      const assigned = await api("POST", roles, grant, proof(partner, login.bearer));
      assertEq(assigned.status, 201, `assign ${grant.role}`);
      assertEq(assigned.body.status, "pending", "no activation on assignment");
      assert(!("auth_user_id" in assigned.body), "role response must not expose login identifiers");
      refused(await exchange(partner, login.aal1), "password cannot open a client session");
      seat.key = await login.bind(partner, company, grant.person_entity_id);
      sessions.add(seat.key);
      await pending(seat);
      console.log(`${grant.role} confirmed with no access to the account list`);
    }
    assertEq(sessions.size, 3, "distinct personal sessions");
    refused(await current(ana.key + "x"), "tampered session token", [401]);
    refused(await exchange(partner, tampered), "tampered exchange proof");
    refused(await exchange(partner, bearer), "no duplicate exchange", [409]);
    const anaSession = (await current(ana.key)).body;
    assert(anaSession.session_id && !anaSession.token && !anaSession.auth_user_id, "private session response");
    assert(Date.parse(anaSession.expires_at) > Date.now() &&
      Date.parse(anaSession.expires_at) <= Date.now() + 900000, "short-lived session");
    refused(
      await api("POST", "/client-sessions/current/revoke", { session_id: anaSession.session_id }, { key: kate.key }),
      "cannot revoke another person's session", [400, 403],
    );
    await pending(ana);
    refused(await api("GET", roles, undefined, { key: ana.key }), "no partner-level role list", [403]);
    refused(await api("GET", "/bsa/edd", undefined, { key: ana.key }), "no internal diligence", [403]);
    refused(await current(partner), "partner is not a client", [401, 403, 404]);
    refused(
      await api("POST", roles, { ...kate.grant, role: "administrator" }, proof(kate.key, kate.login.bearer)),
      "viewer cannot promote herself",
      [403, 404],
    );
    refused(
      await api("POST", roles, { ...kate.grant, role: "administrator" }, proof(partner, kate.login.bearer)),
      "no second role for Kate",
      [409],
    );
    await pending(kate);
    const file = await api("GET", roles, undefined, { key: bank });
    assertEq(file.status, 200, "bank reopens assignments");
    assertEq(file.body.data.length, 3, "three assignments only");
    for (const { grant } of people) {
      assert(
        file.body.data.some((r: typeof grant) =>
          r.person_entity_id === grant.person_entity_id && r.role === grant.role
        ),
        "original role on file",
      );
    }
    for (const seat of [kate, ana, ben]) {
      assert([200, 204].includes((await revoke(seat.key)).status), "close session");
      sessions.delete(seat.key);
      refused(await current(seat.key), "closed session");
      refused(await exchange(partner, seat.login.bearer), "cannot replay closed sign-in", [401, 403, 409]);
      for (const otherSeat of people) if (sessions.has(otherSeat.key)) await pending(otherSeat);
      console.log(`${seat.grant.role} revoked, session and exchange replay refused`);
    }
  } finally {
    try {
      await Promise.all([...sessions].map(revoke));
    } finally {
      await Promise.all(logins.map((login) => login.close()));
    }
  }
});
