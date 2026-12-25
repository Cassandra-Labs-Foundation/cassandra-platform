// Provisional. See walk.md. Separate payment authority for Summit's two
// existing signers. Sweep access never stands in for it. The API paths and
// fields are proposals listed in notes.md.
import { flow } from "../../core/verifier/flows/helpers.ts";
import {
  actor, type Any, api, assert, assertEq, Blocked, core, dollars, person, prepareWire, rowById,
} from "../../core/verifier/scenarios/support.ts";
import { access, dated, demo, refused } from "../summit-placements/access.ts";

type Access = Awaited<ReturnType<typeof access>>;
type Seat = "dan" | "lily";
const SEATS: Seat[] = ["dan", "lily"];
export const SCOPE = { dan: "wire_prepare", lily: "wire_approve" } as const;
export const delta = { name: "Delta Research LLC", country: "US", routing_number: "021000021", account_number: "9900112233" };

const invalid = [400, 403, 404, 409, 422];
const denied = [401, 403, 404];
const proof = (key: string, token: string) => ({ key, headers: { "X-Client-Authorization": "Bearer " + token } });
export const current = (key: string) => api("GET", "/client-sessions/current", undefined, { key });

/** Evidence only: every wire ever recorded on this run's account. */
export async function orders(account: string): Promise<{ id: string; status: string }[]> {
  const r = await core().from("wire_transfer").select("id,status").eq("originator->>account_id", account);
  assert(!r.error && r.data, "read this account's wires");
  return r.data!;
}

/** The bank's grant to each signer. No payment session is opened here. */
export async function paymentGrants(s: Access) {
  const { c, run, name, account, summit } = s;
  const register = "/accounts/" + account + "/payment-access";
  const ask = (id: Seat, scope: string = SCOPE[id]) =>
    api("POST", "/client-sessions", { entity_id: summit, scope }, proof(c.client, s.logins[id].bearer));

  // Approved sweep access and a real second factor are not a payment right.
  const noRight = async (when: string) => {
    for (const r of await Promise.all(SEATS.map((id) => ask(id)))) refused(r, when + ": no payment session", invalid);
    for (const r of await Promise.all(SEATS.map((id) =>
      prepareWire(s[id].key, account, dollars(1), delta, "E2E must be refused " + run)))) {
      refused(r, when + ": sweep session cannot prepare a wire", denied);
    }
    assertEq((await orders(account)).length, 0, when + ": no order recorded");
  };
  await noRight("sweep access only");

  const signed_at = new Date(Date.now() - 60000).toISOString();
  const content_text = "E2E board resolution for " + name + " account " + account +
    ". Wire payments only, separate from sweep access. Dan Wu, administrator, may prepare wires. " +
    "Lily Shah, approver, may approve them. Test copy dated " + signed_at + ".";
  const signers = SEATS.map((id) => ({
    person_entity_id: s[id].person, role: s[id].role, auth_user_id: s.logins[id].user,
  }));
  const data = { signed_at, content_text, signers };
  const mandate = (key: string, body: Any = data) =>
    api("POST", "/accounts/" + account + "/payment-mandates", body, { key });
  for (const r of await Promise.all([c.client, c.analyst, c.compliance, s.dan.key, s.lily.key].map((k) => mandate(k)))) {
    refused(r, "only the bank records payment authority", denied);
  }
  const stranger = await person(c.client, "E2E unaffiliated payer " + run);
  for (const r of await Promise.all([
    { ...data, content_text: "" },
    { ...data, signers: [signers[0], { ...signers[1], person_entity_id: signers[0].person_entity_id }] },
    { ...data, signers: [signers[0], { ...signers[1], person_entity_id: stranger }] },
  ].map((body) => mandate(c.bank, body)))) refused(r, "incomplete or unrelated payment authority", invalid);
  const record = await mandate(c.bank);
  // The core's answer for a route it does not have, unlike a refused account.
  if (record.status === 404 && record.body?.type === "not_found" && record.body?.resource_type === "route") {
    throw new Blocked("The core has no separate payment grant for an existing customer");
  }
  assertEq(record.status, 201, "bank records the payment resolution");
  const id = record.body.id;
  assert(id, "payment mandate id");

  const file = async () => {
    const r = await api("GET", register, undefined, { key: c.bank });
    assertEq(r.status, 200, "bank reopens the payment file");
    const f = r.body;
    assert(f.account_id === account && f.entity_id === summit && f.mandate?.id === id &&
      f.mandate.content_text === content_text && dated(f.mandate.signed_at) === dated(signed_at), "unchanged payment resolution");
    assertEq(f.mandate.signers.length, 2, "two named signers");
    for (const seat of SEATS) {
      assert(f.mandate.signers.some((x: Any) => x.person_entity_id === s[seat].person && x.role === s[seat].role), "named role");
      assert(!JSON.stringify(f).includes(s.logins[seat].user), "no authentication identifiers");
    }
    assert(!/access_token|auth_user_id|password|bearer/i.test(JSON.stringify(f)), "no credentials in the file");
    return f;
  };
  assertEq((await file()).claims.length, 0, "a resolution alone grants nothing");

  const claims = {} as Record<Seat, string>;
  await Promise.all(SEATS.map(async (seat) => {
    const other: Seat = seat === "dan" ? "lily" : "dan";
    const body = { person_entity_id: s[seat].person, role: s[seat].role };
    const claim = (b: Any, opts: Any) => api("POST", "/payment-mandates/" + id + "/claims", b, opts);
    for (const r of await Promise.all([
      claim(body, { key: c.client }),
      claim(body, proof(c.client, s.logins[seat].aal1)),
      claim(body, proof(c.client, s.logins[other].bearer)),
      claim({ ...body, role: s[other].role }, proof(c.client, s.logins[seat].bearer)),
      claim(body, { key: s[seat].key }),
    ])) refused(r, "partner word, password alone, another person, another role or a sweep session", invalid);
    const mine = await claim(body, proof(c.client, s.logins[seat].bearer));
    assertEq(mine.status, 201, "each signer claims with their own MFA");
    assert(mine.body.id && mine.body.status === "pending", "waits for the bank");
    claims[seat] = mine.body.id;
  }));
  assert(claims.dan !== claims.lily, "separate claims");

  const reason = (seat: Seat) => "E2E payment resolution checked for " + seat + " " + run;
  const decide = (seat: Seat, opts: Any, text = reason(seat)) =>
    api("POST", "/payment-access/" + claims[seat] + "/approve", { reason: text }, opts);
  for (const seat of SEATS) {
    // Their own grant, and each other's.
    for (const r of await Promise.all([
      ...[c.client, c.analyst, c.compliance, s.dan.key, s.lily.key].map((key) => decide(seat, { key })),
      ...SEATS.map((who) => decide(seat, proof(c.client, s.logins[who].bearer))),
    ])) refused(r, "nobody but the bank approves a payment grant", denied);
    refused(await decide(seat, { key: c.bank }, ""), "missing review reason", invalid);
  }
  const waiting = (await file()).claims;
  assert(waiting.length === 2 && waiting.every((x: Any) => x.status === "pending" && !x.approved_by), "both still pending");
  await noRight("before the bank decides");

  for (const r of await Promise.all(SEATS.map((seat) => decide(seat, { key: c.bank })))) {
    assertEq(r.status, 200, "bank reviews each payment claim");
  }
  const granted = await file();
  assertEq(granted.claims.length, 2, "two decisions");
  for (const seat of SEATS) {
    const g = granted.claims.find((x: Any) => x.id === claims[seat]);
    assert(g?.status === "active" && g.mandate_id === id && g.person_entity_id === s[seat].person &&
      g.role === s[seat].role && g.scope === SCOPE[seat] && g.approved_by && dated(g.approved_at) >= dated(signed_at) &&
      g.reason === reason(seat), "saved decision, scope, reviewer and reason");
  }

  const open = async (seat: Seat): Promise<string> => {
    const r = await ask(seat);
    assertEq(r.status, 201, "open a payment session with the signer's MFA");
    const key = r.body.token;
    assert(typeof key === "string" && ![s.dan.key, s.lily.key].includes(key), "its own credential");
    s.sessions.add(key); // access() revokes everything in this set when it closes.
    const now = await current(key);
    assertEq(now.status, 200, "reopen payment session");
    assert(now.body.entity_id === summit && now.body.account_id === account && now.body.person_entity_id === s[seat].person &&
      now.body.role === s[seat].role && now.body.status === "active" && now.body.scope === SCOPE[seat] &&
      dated(now.body.expires_at) > Date.now() && dated(now.body.expires_at) <= Date.now() + 15.5 * 60_000,
      "one account, one person, one act, 15 minutes");
    const other: Seat = seat === "dan" ? "lily" : "dan";
    refused(await ask(seat, SCOPE[other]), "cannot take the other person's part", invalid);
    for (const r of await Promise.all([
      api("GET", "/accounts?entity_id=" + summit, undefined, { key }),
      api("GET", register, undefined, { key }),
      mandate(key),
      decide(seat, { key }),
      api("POST", "/sweep/runs", { account_id: account, as_of: new Date().toISOString().slice(0, 10) }, { key }),
    ])) refused(r, "a payment session does nothing else", denied);
    const sweep = await current(s[seat].key);
    assert(sweep.status === 200 && sweep.body.scope === "sweep", "sweep session is separate and unchanged");
    return key;
  };
  return { ask, file, open };
}

/** Both signers' payment sessions. Keep them in memory, never in facts or logs. */
export async function paymentAccess(s: Access) {
  const grants = await paymentGrants(s);
  const [dan, lily] = await Promise.all(SEATS.map(grants.open));
  assert(dan !== lily, "separate payment sessions");
  return { dan, lily };
}

// Provisional rule, as for sweep access: a freeze suspends the grant. The
// bank's decision stays, so release needs no new one. Lily signs in to payments
// for the first time after release, which avoids another MFA enrollment here.
async function freezeCase(s: Access) {
  const { run, account } = s;
  const grants = await paymentGrants(s);
  const dan = await grants.open("dan");
  const before = JSON.stringify(await grants.file());
  const counsel = await actor("cu_admin", ["bsa_counsel"]);
  const standing = async () => {
    const { data, error } = await core().from("account_freeze").select("id").eq("account_ref", account).is("released_at", null);
    assert(!error && data, "read freezes on Summit's account only");
    return data as { id: string }[];
  };
  const release = async () => {
    for (const freeze of await standing()) {
      const r = await api("POST", "/resolution/freezes/" + encodeURIComponent(freeze.id) + "/release",
        { release_reference: "E2E Summit payment release " + run }, { key: counsel });
      assertEq(r.status, 200, "release Summit's freeze");
    }
    const row = await rowById("account", account);
    assert(row?.active_freeze_count === 0 && row.debits_blocked === false, "account unblocked");
  };
  try {
    assertEq((await standing()).length, 0, "no freeze at the start");
    const placed = await api("POST", "/resolution/freezes", {
      account_ref: account, authority: "fraud_hold", order_reference: "E2E-Summit-pay-" + run,
    }, { key: counsel });
    assertEq(placed.status, 201, "bank places a fraud hold on Summit's account");
    refused(await current(dan), "frozen account: Dan's payment session", denied);
    refused(await prepareWire(dan, account, dollars(1), delta, "E2E must be refused " + run), "frozen account: no order", denied);
    refused(await grants.ask("lily"), "frozen account: no new payment session", invalid);
    assertEq((await orders(account)).length, 0, "nothing recorded while frozen");
    assertEq(JSON.stringify(await grants.file()), before, "freeze leaves the resolution and decisions unchanged");
    await release();
    assertEq(JSON.stringify(await grants.file()), before, "release leaves the resolution and decisions unchanged");
    await lilyReturns();
  } finally {
    await release();
    // Undecided: does a session opened before the freeze resume or stay ended?
    // Accept either, and only ask cleanup to end those that still work.
    for (const key of [dan, s.dan.key, s.lily.key]) {
      const r = await current(key);
      if (r.status === 401) s.sessions.delete(key);
      else assertEq(r.status, 200, "earlier session either resumes or has ended");
    }
  }
  async function lilyReturns() {
    const r = await grants.ask("lily");
    assertEq(r.status, 201, "a refused sign-in is not used up, and release needs no new bank decision");
    s.sessions.add(String(r.body.token));
    const now = await current(String(r.body.token));
    assert(now.status === 200 && now.body.scope === SCOPE.lily && now.body.person_entity_id === s.lily.person,
      "the same limited authority");
  }
}

if (Deno.mainModule === import.meta.url) {
  demo();
  flow("Summit payment access: the bank grants each signer one part of a wire, and a freeze suspends both", async () => {
    const started = Date.now();
    const s = await access();
    try {
      await freezeCase(s);
    } finally {
      await s.close();
      console.log("Summit payment access seconds", Math.round((Date.now() - started) / 1000));
    }
  });
}
