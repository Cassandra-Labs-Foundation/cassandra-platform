import { ENABLED, flow } from "../../core/verifier/flows/helpers.ts";
import { brightLogin, brightProject } from "../../core/verifier/scenarios/bright_clients.ts";
import {
  addOwner, type Any, api, assert, assertEq, business, cast, dollars, person, rowById, settledBalance, uid,
} from "../../core/verifier/scenarios/support.ts";

export function demo() {
  assert(ENABLED && Deno.env.get("SUPABASE_ANON_KEY"), "real demo credentials required");
  brightProject();
  assertEq(Deno.env.get("SUMMIT_POST_PILOT_DEMO"), "1", "explicit post-pilot demo opt-in");
  assertEq(Deno.env.get("CONTRACT_SINGLE_SEND"), "1", "no implicit resubmission");
}

export function refused(r: { status: number }, why: string, codes = [401, 403, 404]) {
  assert(codes.includes(r.status), why + " HTTP " + r.status);
}
export function dated(value: unknown): number {
  assert(typeof value === "string" && Number.isFinite(Date.parse(value)) && value.includes("T"), "dated evidence");
  return Date.parse(String(value));
}

export async function staff(file: string, facts: Record<string, unknown>) {
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    url.protocol === "http:" && !url.username && !url.password, "isolated local console only");
  const env: Record<string, string> = { CONSOLE_URL: url.origin };
  for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
    const value = Deno.env.get(key);
    if (value) env[key] = value;
  }
  const child = new Deno.Command("node", {
    args: ["walks/summit-placements/" + file], clearEnv: true, env,
    stdin: "piped", stdout: "piped", stderr: "inherit",
  }).spawn();
  const writer = child.stdin.getWriter();
  await writer.write(new TextEncoder().encode(JSON.stringify(facts)));
  await writer.close();
  const result = await child.output();
  assert(result.success, "signed-in staff walk failed");
  return JSON.parse(new TextDecoder().decode(result.stdout));
}

type Login = Awaited<ReturnType<typeof brightLogin>>;
const proof = (key: string, token: string) => ({ key, headers: { "X-Client-Authorization": "Bearer " + token } });
const invalid = [400, 403, 404, 409, 422];
const current = (key: string) => api("GET", "/client-sessions/current", undefined, { key });
export async function access(withStaff = false) {
  demo();
  const c = await cast();
  const run = uid();
  const name = "E2E Summit Bio Inc. " + run;
  const summit = await business(c.client, name);
  const danId = await person(c.client, "E2E Dan Wu " + run);
  const lilyId = await person(c.client, "E2E Lily Shah " + run);
  await addOwner(c.client, summit, danId, 60);
  await addOwner(c.client, summit, lilyId, 40);
  const profile = {
    id: "cdd_" + summit, entity_id: summit, risk_tier: "low", per_wire_limit_cents: dollars(1_200_000),
    reasons: "E2E domestic research business with one Series A funding round",
    expected_activity: { funding_round_cents: dollars(6_000_000), monthly_payroll_cents: dollars(45_000), vendors: "domestic" },
  };
  assertEq((await api("POST", "/records/cdd-profiles", profile, { key: c.analyst })).status, 201, "expected round");
  const request = await api("POST", "/accounts", { entity_id: summit, account_type: "checking" }, { key: c.client });
  assertEq(request.status, 201, "apply for business checking");
  assertEq(request.body.status, "pending", "bank approval required");
  const account: string = request.body.id;
  assert(account && request.body.entity_id === summit, "Summit application");
  const logins: Login[] = [];
  const sessions = new Set<string>();
  const close = async () => {
    const failures: unknown[] = [];
    for (const key of sessions) {
      try {
        const ended = await api("POST", "/client-sessions/current/revoke", {}, { key });
        assert([200, 204].includes(ended.status), "personal session revoked");
        refused(await current(key), "terminated session");
      } catch (e) { failures.push(e); }
    }
    for (const login of logins) {
      try { await login.close(); } catch (e) { failures.push(e); }
    }
    if (failures.length) throw new AggregateError(failures, "Summit cleanup");
  };
  try {
    const seat = async (who: string, id: string, role: string) => {
      const login = await brightLogin("Summit" + who);
      logins.push(login);
      return { who, person: id, role, key: "", login, claim: "", reason: "E2E mandate reviewed for " + who + " " + run };
    };
    const results = await Promise.allSettled([seat("Dan", danId, "administrator"), seat("Lily", lilyId, "approver")]);
    const people = results.map(r => { if (r.status === "rejected") throw r.reason; return r.value; });
    const [dan, lily] = people;
    assert(dan.login.user !== lily.login.user && danId !== lilyId, "distinct people and MFA logins");
    const path = "/accounts/" + account + "/sweep-mandates";
    const register = "/accounts/" + account + "/sweep-access";
    const signers = people.map(p => ({ person_entity_id: p.person, role: p.role, auth_user_id: p.login.user }));
    const signed_at = new Date(Date.now() - 60000).toISOString();
    const content_text = "E2E board resolution for " + name + " account " + account +
      ". Dan Wu, administrator. Lily Shah, approver. Sweep access only. Test copy dated " + signed_at + ".";
    const data = { signers, signed_at, content_text };
    const mandate = (key: string, body: Any = data) => api("POST", path, body, { key });
    refused(await mandate(c.bank), "no mandate for pending account", [403, 404, 409]);
    const approved = await api("POST", "/account-openings/" + account + "/approve", {
      reason: "E2E separate Summit legacy business checking for post-pilot demo",
    }, { key: c.bank });
    assertEq(approved.status, 200, "independent bank approval");
    const opening = await rowById("account_opening", account);
    assert(opening?.approved_by && dated(opening.approved_at) && !opening.identity_hold, "bank decision without a hold");
    assertEq(opening.entity_id, summit, "correct business");
    assertEq(opening.opening_deposit_cents, null, "no seeded funds");
    const saved = await rowById("account", account);
    assert(saved?.status === "open" && saved.entity_id === summit && saved.account_type === "checking", "approved checking");
    await settledBalance(c.client, account, 0, "starts empty");
    for (const key of [c.client, c.analyst, c.compliance]) refused(await mandate(key), "only bank records authority");
    const stranger = await person(c.client, "E2E unaffiliated person " + run);
    for (const body of [
      { ...data, content_text: "" }, { ...data, signed_at: null }, { ...data, signers: [signers[0], signers[0]] },
      { ...data, signers: [signers[0], { ...signers[1], auth_user_id: dan.login.user }] },
      { ...data, signers: [signers[0], { ...signers[1], person_entity_id: stranger }] },
    ]) refused(await mandate(c.bank, body), "incomplete or unrelated authority", invalid);
    const record = await mandate(c.bank);
    assertEq(record.status, 201, "bank records existing authority separately from onboarding");
    const id = record.body.id;
    assert(id, "mandate id");
    const read = async () => {
      const r = await api("GET", register, undefined, { key: c.bank });
      assertEq(r.status, 200, "bank reopens access file");
      const file = r.body;
      assert(file.account_id === account && file.entity_id === summit && file.mandate?.id === id, "right mandate");
      assertEq(file.mandate.content_text, content_text, "unchanged authority");
      assertEq(dated(file.mandate.signed_at), dated(signed_at), "original resolution date");
      assertEq(file.mandate.signers.length, 2, "two authorized signers");
      for (const p of people) {
        assert(file.mandate.signers.some((s: Any) => s.person_entity_id === p.person && s.role === p.role), "mandated role");
        assert(!JSON.stringify(file).includes(p.login.user), "no authentication identifiers");
      }
      assert(!/access_token|auth_user_id|password|bearer/i.test(JSON.stringify(file)), "no credentials in file");
      return file.claims as Any[];
    };
    assertEq((await read()).length, 0, "mandate confers no active access");
    const claimPath = "/sweep-mandates/" + id + "/claims";
    const decide = (claim: string, key: string, reason: string, more: Any = {}) =>
      api("POST", "/sweep-access/" + claim + "/approve", { reason, ...more }, { key });
    for (const p of people) {
      const body = { person_entity_id: p.person, role: p.role };
      const other = p === dan ? lily : dan;
      refused(await api("POST", claimPath, body, { key: c.client }), "no partner assertion");
      refused(await api("POST", claimPath, body, proof(c.client, p.login.aal1)), "password alone");
      refused(await api("POST", claimPath, body, proof(c.client, other.login.bearer)), "wrong signer");
      refused(await api("POST", claimPath, { ...body, role: other.role }, proof(c.client, p.login.bearer)),
        "no self-selected authority", invalid);
      const r = await api("POST", claimPath, body, proof(c.client, p.login.bearer));
      assertEq(r.status, 201, "signer claims own access");
      assert(r.body.id && r.body.status === "pending", "approval outstanding");
      p.claim = r.body.id;
      for (const key of [c.client, c.analyst, c.compliance]) refused(await decide(p.claim, key, p.reason), "bank decision only");
      refused(await decide(p.claim, c.bank, p.reason, { role: other.role }), "cannot override resolution", invalid);
      refused(await decide(p.claim, c.bank, ""), "missing review reason", invalid);
      refused(await api("POST", "/client-sessions", { entity_id: summit }, proof(c.client, p.login.bearer)),
        "cannot open sweep session before review", invalid);
    }
    for (const p of people) {
      refused(await api("POST", "/sweep-access/" + lily.claim + "/approve", { reason: p.reason },
        proof(c.client, p.login.bearer)), "no self or peer approval");
    }
    const pending = await read();
    assert(dan.claim !== lily.claim && pending.length === 2 && pending.every(r => r.status === "pending" && !r.approved_by),
      "separate pending claims");
    const review = people.map(p => ({ claim: p.claim, role: p.role, reason: p.reason, who: p.who === "Dan" ? "Dan Wu" : "Lily Shah" }));
    if (withStaff) {
      const report = await staff("access-staff.cjs", { summit, name, account, content_text, review });
      assert(report.account === account && report.approved === 2, "both separate staff approvals");
    } else {
      for (const p of people) {
        const result = await decide(p.claim, c.bank, p.reason);
        assertEq(result.status, 200, "bank reviews each claim");
      }
    }
    const active = await read();
    assertEq(active.length, 2, "two decisions");
    for (const p of people) {
      const grant = active.find(g => g.id === p.claim);
      assert(grant?.mandate_id === id && grant.role === p.role && grant.person_entity_id === p.person,
        "decision binds signer to original mandate");
      assert(grant.status === "active" && grant.approved_by && dated(grant.approved_at) >= dated(opening.approved_at) &&
        grant.reason === p.reason, "reviewer, time and original reason");
      p.key = await p.login.bind(c.client, summit, p.person);
      sessions.add(p.key);
      const r = await current(p.key);
      assertEq(r.status, 200, "reopen signer session");
      assert(r.body.entity_id === summit && r.body.person_entity_id === p.person && r.body.role === p.role &&
        r.body.status === "active" && r.body.account_id === account && r.body.scope === "sweep", "account-specific authority");
      refused(await api("GET", "/accounts?entity_id=" + summit, undefined, { key: p.key }), "no general customer scope");
      refused(await api("GET", register, undefined, { key: p.key }), "no staff records access");
      refused(await mandate(p.key), "no self-escalation");
    }
    assertEq(sessions.size, 2, "distinct signer sessions");
    const after = await read();
    assertEq(after.length, 2, "no extra decisions");
    for (const row of active) {
      const next = after.find(r => r.id === row.id);
      assert(next?.reason === row.reason && next.approved_by === row.approved_by &&
        next.approved_at === row.approved_at, "immutable approval");
    }
    const seatFacts = (p: typeof dan) => ({ person: p.person, role: p.role, key: p.key });
    return { c, run, name, summit, account, profile, dan: seatFacts(dan), lily: seatFacts(lily), close };
  } catch (error) {
    await close();
    throw error;
  }
}

// The control company is newly applying. It must not be possible to use
// existing-customer authority as a route around an independent identity hold.
async function heldCase(s: Awaited<ReturnType<typeof access>>) {
  const { c, run } = s;
  const entity_id = await business(c.client, "E2E separate held company " + run);
  const owners = [await person(c.client, "E2E held administrator " + run), await person(c.client, "E2E held approver " + run)];
  await addOwner(c.client, entity_id, owners[0], 60);
  await addOwner(c.client, entity_id, owners[1], 40);
  const results = await Promise.allSettled([brightLogin("SummitHoldA"), brightLogin("SummitHoldB")]);
  const logins = results.flatMap(r => r.status === "fulfilled" ? [r.value] : []);
  try {
    assertEq(logins.length, 2, "independent held demo logins");
    const signers = logins.map((l, i) => ({
      auth_user_id: l.user, role: i === 0 ? "administrator" : "approver", person_entity_id: owners[i],
    }));
    const r = await api("POST", "/entities/" + entity_id + "/roles", signers[0], proof(c.client, logins[0].bearer));
    assertEq(r.status, 201, "nominate administrator for separate onboarding");
    const apply = await api("POST", "/accounts", { entity_id, account_type: "checking" }, { key: c.client });
    assertEq(apply.status, 201, "held company application");
    const id = apply.body.id;
    const queue = await api("GET", "/account-openings?entity_id=" + entity_id, undefined, { key: c.bank });
    assertEq(queue.status, 200, "bank checks held file");
    assert(queue.body.data.some((r: Any) => r.id === id && r.status === "pending" && r.identity_hold === true),
      "identity hold independently observed");
    const signed_at = new Date(Date.now() - 60000).toISOString();
    refused(await api("POST", "/accounts/" + id + "/sweep-mandates", {
      signed_at, signers, content_text: "E2E resolution for held applicant " + id + " naming both test owners " + signed_at,
    }, { key: c.bank }), "bank cannot override a real hold", [403, 404, 409]);
    assertEq(await rowById("account", id), null, "held applicant has no account");
    for (const p of [s.dan, s.lily]) {
      refused(await api("GET", "/accounts/" + id + "/sweep-access", undefined, { key: p.key }), "no unrelated file");
      refused(await api("GET", "/accounts?entity_id=" + entity_id, undefined, { key: p.key }), "no other company's accounts");
    }
  } finally {
    const closes = await Promise.allSettled(logins.map(l => l.close()));
    assert(closes.every(r => r.status === "fulfilled"), "remove held test logins");
  }
}

if (Deno.mainModule === import.meta.url) {
  demo();
  flow("Summit access: approved signers establish separate sweep-only sessions", async () => {
    const s = await access(Deno.env.get("SUMMIT_STAFF") === "1");
    try {
      await heldCase(s);
      await settledBalance(s.c.client, s.account, 0, "access does not fund the account");
    }
    finally { await s.close(); }
  });
}
