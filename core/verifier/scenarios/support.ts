// Shared support for the TFE sponsor-bank scenarios (core/verifier/scenarios/).
//
// Each scenario walks the written story step by step against the DEPLOYED
// core, using the same harness as the regression flows (../flows/helpers.ts):
// real tokens minted per run, real API calls, evidence read back from the
// database. Nothing here is faked.
//
// A scenario file is an EVAL, not a regression test. Its steps assert what the
// story says the system must and must not do. A step that fails marks a gap
// between the story and the core: that is the point of the file. That is why
// the scenarios live outside core/verifier/flows/. scripts/flow.sh and the
// request/response shape gates only read flows/, so a known gap here never
// turns the regression suite red.
//
// Who plays whom (the core's actor types against the scenario's cast):
//   client (Ana, Dan, Maria) acting through the TFE app  -> partner token
//   TFE analyst / TFE operations                         -> pynthia_ops token
//   TFE compliance analyst (BSA)                         -> pynthia_ops + bsa_investigator
//   bank reviewer / bank seat                            -> cu_admin token
//   bank BSA officer                                     -> cu_admin + bsa_officer
// The core models the chartered institution as `cu_admin`; for a sponsor-bank
// deployment that seat is the bank. Bright's three people sign in personally
// with MFA (bright_clients.ts). Their session carries no payment authority
// until the bank opens the account and activates their roles. After that only
// the administrator prepares and sends a wire and only the approver approves.
//
// Run: scripts/scenarios.sh [-f <filter>]   (needs .env.local, like flow.sh)

import { actor, type Any, api as rawApi, assert, assertEq, core, flow } from "../flows/helpers.ts";

export { actor, type Any, assert, assertEq, core, uid } from "../flows/helpers.ts";

// ------------------------------------------------------------------ coverage
//
// A scenario is measured in CHECKS, not steps. A step of the written story
// usually asks for several things (store the document AND link it to the
// file); each is one `x.check(...)`, so a step that is half there scores half.
// Every check ends in one of four results:
//
//   pass     the core does it today
//   gap      a check that names a gap (G1, G2, ...) failed: the core lacks it
//   blocked  a step it needs did not pass, so it was not measured
//   error    a check with no gap id failed (something that should work broke),
//            or the core answered 5xx, or the test itself threw a TypeError
//
// Each check also records the API routes it called, so the report can say
// whether a gap is "route not built yet" (in x-proposed-paths), "route not in
// the spec at all" (a placeholder name chosen by the test) or "route exists,
// behaviour missing". scripts/scenario_coverage.py renders the results of a
// run into core/verifier/scenarios/COVERAGE.md.

export type Result = "pass" | "gap" | "blocked" | "error";
interface CallRec { method: string; path: string; status: number }
interface CheckRec {
  step: string; label: string; gap: string | null; controls: string[];
  result: Result; message: string; calls: CallRec[]; stand_in: string | null; assumption: string | null;
}

// --------------------------------------------------------------- assumptions
//
// Many gaps wait on a decision the TFE team has not made yet (DECISIONS.md,
// Q1-Q13). The scenarios do not wait: each gap check tests what the written
// story and Steff's framework v0.6 (2026-12-07) expect, and this table says
// what that assumed behaviour is, so the checklist shows it at the step. A
// check can override it with its own `assume`. If the team decides otherwise,
// change the assumption and the check together.
export const ASSUMPTIONS: Record<string, string> = {
  G1: "Q1: each client has its own wire limits set at onboarding (PAY-3), so a wire within them goes straight to the second approver instead of being held by the fixed $25,000 daily limit",
  G3: "Q2: the bank approves every account opening (ONB-6): the account stays pending, a TFE analyst cannot open it, the bank's approval is an event on the account",
  G4: "Q3: the core stores client users and their roles (administrator, approver, viewer, control person) on the business, POST /entities/{id}/roles",
  G5: "Q4: beneficial ownership is counted through every layer (effective share = product down the chain), owners at 25% or more are listed",
  G6: "Q5: complex ownership is its own EDD category, complex_ownership",
  G7: "Q6: the core stores documents against the file, POST /documents with a type and a subject",
  G8: "Q7: inbound wires are received through the core, screened against OFAC and compared with expected activity before they are credited",
  G9: "Q8: a callback to the number on file is recorded before a first wire to a new payee",
  G10: "Q9: the CDD profile stores expected activity and the reasons for the rating",
  G11: "Q10: permissions name who granted them, log each view, and the client can revoke them at once (SEC-8)",
  G12: "Q11: restricted business types (framework v0.6 ONB-1 list) are refused when the business is created",
  G13: "Q12: the sweep is modelled in the core: program-bank allocations, availability and returns, each with its own records",
  G14: "Q13: an exam record request is its own object: logged, scoped, fulfilled as one export, and every access to it logged",
  G16: "Q13: the bank seat can list a client's payments, alerts, referrals and support contacts, not only read them one by one",
};
interface StepRec { id: string; title: string; controls: string[]; result: Result; note: string | null }

let calls: CallRec[] | null = null;

/** The harness's api(), recording each call into the running check. */
export async function api(
  method: string, path: string, body?: unknown,
  opts: { key?: string | null; idem?: string | null; headers?: Record<string, string> } = {},
) {
  const r = await rawApi(method, path, body, opts);
  calls?.push({ method, path, status: r.status });
  return r;
}

const RESULT_ORDER: Result[] = ["error", "blocked", "gap", "pass"];
const worst = (rs: Result[]): Result => RESULT_ORDER.find((x) => rs.includes(x)) ?? "pass";

export interface Step {
  /** Stop here (as `blocked`) unless every named step passed. */
  need(...stepIds: string[]): void;
  /** Stop here (as `blocked`) unless a value an earlier step produced exists. */
  require(value: unknown, what: string): void;
  /**
   * One measurable thing the story asks for. `gap` names the ledger entry
   * that explains a failure; omit it for things that must already work.
   */
  check(label: string, opts: { gap?: string; controls?: string[]; standIn?: string; assume?: string }, fn: () => Promise<void>): Promise<boolean>;
}

export class Blocked extends Error {}

export interface Scenario {
  step(id: string, title: string, controls: string[], fn: (x: Step) => Promise<void>): Promise<void>;
  /** True when that step passed (for choosing a fallback setup). */
  passed(id: string): boolean;
  /** Keep an id this run created (the console walk opens the same records). */
  fact(key: string, value: unknown): void;
}

/**
 * A scenario: a flow whose steps are scored check by check. Each step still
 * fails in the test output when any of its checks fail, so `deno test` reads
 * the same as before; the scores go to .cache/scenario-coverage/<slug>.json.
 */
export function scenario(slug: string, name: string, fn: (s: Scenario) => Promise<void>): void {
  flow(name, async (t) => {
    const steps: StepRec[] = [];
    const checks: CheckRec[] = [];
    const facts: Record<string, unknown> = {};
    const s: Scenario = {
      fact: (k, v) => { facts[k] = v; },
      passed: (id) => steps.find((x) => x.id === id)?.result === "pass",
      step: async (id, title, controls, body) => {
        const mine: CheckRec[] = [];
        let note: string | null = null;
        const x: Step = {
          need: (...ids) => {
            const missing = ids.filter((i) => !s.passed(i));
            if (missing.length) throw new Blocked(`needs step ${missing.join(", ")}, which did not pass`);
          },
          require: (value, what) => {
            if (!value) throw new Blocked(`needs ${what}, which an earlier step did not produce`);
          },
          check: async (label, opts, cfn) => {
            calls = [];
            let result: Result = "pass", message = "";
            try {
              await cfn();
            } catch (e) {
              message = e instanceof Error ? e.message : String(e);
              const broke = e instanceof TypeError || e instanceof ReferenceError || e instanceof SyntaxError;
              const fiveXX = calls.some((c) => c.status >= 500 && c.status !== 501);
              result = broke || fiveXX ? "error" : e instanceof Blocked ? "blocked" : opts.gap ? "gap" : "error";
              if (fiveXX && !broke) message = `core answered 5xx: ${message}`;
            }
            const rec: CheckRec = {
              step: id, label, gap: opts.gap ?? null, controls: opts.controls ?? controls,
              result, message: message.slice(0, 400), calls, stand_in: opts.standIn ?? null,
              assumption: opts.assume ?? (opts.gap ? ASSUMPTIONS[opts.gap] ?? null : null),
            };
            calls = null;
            mine.push(rec);
            return result === "pass";
          },
        };
        await t.step(`${id}. ${title}`, async () => {
          try {
            await body(x);
          } catch (e) {
            // a throw outside any check: setup failed, or need() blocked
            const blocked = e instanceof Blocked;
            note = e instanceof Error ? e.message : String(e);
            mine.push({
              step: id, label: blocked ? "(blocked)" : "(setup)", gap: null, controls, calls: [],
              result: blocked ? "blocked" : "error", message: note.slice(0, 400), stand_in: null, assumption: null,
            });
          }
          checks.push(...mine);
          const result = worst(mine.map((c) => c.result));
          steps.push({ id, title, controls, result, note });
          if (result !== "pass") {
            throw new Error(mine.filter((c) => c.result !== "pass")
              .map((c) => `[${c.result}${c.gap ? " " + c.gap : ""}] ${c.label}: ${c.message}`).join("\n"));
          }
        });
      },
    };
    try {
      await fn(s);
    } finally {
      await Deno.mkdir(".cache/scenario-coverage", { recursive: true });
      await Deno.writeTextFile(`.cache/scenario-coverage/${slug}.json`, JSON.stringify({
        slug, name, ran_at: new Date().toISOString(), facts, steps, checks,
      }, null, 1));
    }
  });
}

export const show = (r: { status?: number; body: Any }) =>
  `${r.status ?? ""} ${JSON.stringify(r.body).slice(0, 300)}`;

export const dollars = (n: number) => Math.round(n * 100);

/** The cast's tokens for one run, minted fresh and revoked when the flow ends. */
export async function cast() {
  return {
    client: await actor("partner"),
    analyst: await actor("pynthia_ops"),
    compliance: await actor("pynthia_ops", ["bsa_investigator"]),
    bank: await actor("cu_admin"),
    bankBsa: await actor("cu_admin", ["bsa_officer"]),
  };
}

export async function person(key: string, name: string, dob = "1988-03-14"): Promise<string> {
  const r = await api("POST", "/entities", {
    type: "person", name, date_of_birth: dob, address: "1 Market St, San Francisco, CA 94105",
  }, { key });
  assertEq(r.status, 201, `create person ${name} (${show(r)})`);
  return String(r.body.id);
}

export async function business(key: string, name: string, extra: Record<string, unknown> = {}): Promise<string> {
  const r = await api("POST", "/entities", {
    type: "business", name, tin: "88-1234567", address: "251 Little Falls Dr, Wilmington, DE 19808", ...extra,
  }, { key });
  assertEq(r.status, 201, `create business ${name} (${show(r)})`);
  return String(r.body.id);
}

export async function trust(key: string, name: string): Promise<string> {
  const r = await api("POST", "/entities", { type: "trust", name, jurisdiction: "DE" }, { key });
  assertEq(r.status, 201, `create trust ${name} (${show(r)})`);
  return String(r.body.id);
}

// Lorenzo decided on 2026-12-25 that no identity provider is connected for now.
// Persona is the intended one. When that changes, IDENTITY_PROVIDER names the
// connected provider, so no scored check depends on a vendor's name.
const connectedProvider = () => Deno.env.get("IDENTITY_PROVIDER")?.trim() || null;
export const NO_PROVIDER = "no identity provider is connected, by decision (Lorenzo, 2026-12-25)";

/**
 * Ask for an identity or business check. With a provider connected this is a
 * real check or a refusal, never a simulation. With none, the core records its
 * default simulation, which realResult() never accepts.
 */
export function identityCheck(key: string, subject: string) {
  const provider = connectedProvider();
  return api("POST", `/entities/${subject}/verifications`, provider ? { provider, independent: true } : {}, { key });
}

/** Stop unless this saved check is a real result, with its own reference and sanctions screen. */
export function realResult(row: Any, what: string) {
  const proof = typeof row?.provider_result === "string" ? JSON.parse(row.provider_result) : row?.provider_result;
  const provider = connectedProvider();
  const real = proof && !("simulated" in proof) && !("attested_by" in proof) && proof.id && row.screening_reference;
  if (!provider || !real) {
    throw new Blocked(`${what} needs a real, saved provider result and sanctions screen: ${provider ? `none on file from ${provider}` : NO_PROVIDER}`);
  }
  assertEq(row.provider, provider, `${what}: checked by the connected provider`);
}

/** True when a real check can be asked for at all. */
export const providerConnected = () => connectedProvider() !== null;

/** Scenario 2 only: a simulated KYC/KYB result, reported as simulated. */
export async function verify(key: string, entityId: string, provider?: string): Promise<Any> {
  const r = await api("POST", `/entities/${entityId}/verifications`,
    { simulate: "approve", ...(provider ? { provider } : {}) }, { key });
  assertEq(r.status, 201, `verification of ${entityId} (${show(r)})`);
  assertEq(r.body.status, "approved", "verification approved");
  return r.body;
}

export async function addOwner(key: string, entityId: string, ownerId: string, pct: number) {
  const r = await api("POST", `/entities/${entityId}/owners`,
    { owner_entity_id: ownerId, ownership_percent: pct }, { key });
  assert(r.status === 200 || r.status === 201, `owner ${ownerId} ${pct}% on ${entityId} (${show(r)})`);
  return r;
}

export async function rowById(table: string, id: string): Promise<Any> {
  const r = await core().from(table).select("*").eq("id", id).maybeSingle();
  assert(!r.error, `${table} read: ${r.error?.message}`);
  return r.data;
}

export async function eventCodes(resourceId: string): Promise<string[]> {
  const r = await core().from("event").select("code").eq("resource_id", resourceId);
  assert(!r.error, `event read: ${r.error?.message}`);
  return (r.data ?? []).map((e: { code: string }) => e.code);
}

export async function balanceOf(key: string, accountId: string): Promise<number> {
  const r = await api("GET", `/accounts/${accountId}`, undefined, { key });
  assertEq(r.status, 200, `account read (${show(r)})`);
  return r.body.balance;
}

/** Blnk applies wire commits asynchronously: poll, bounded. */
export async function settledBalance(key: string, accountId: string, expected: number, msg: string) {
  let seen = await balanceOf(key, accountId);
  for (let i = 0; i < 20 && seen !== expected; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    seen = await balanceOf(key, accountId);
  }
  assertEq(seen, expected, msg);
}

export const controlIds = (r: { body: Any }): string[] =>
  (r.body?.control_results ?? []).map((c: { control_id: string }) => c.control_id);

export function prepareWire(key: string, source: string, cents: number, beneficiary: Any, purpose: string) {
  return api("POST", "/payments/wire/prepare",
    { source_account_id: source, amount_cents: cents, beneficiary, purpose }, { key });
}

/**
 * Release a wire the daily limit held: a TFE analyst recommends, the bank
 * decides. A STAND-IN when a step needs a submitted wire but the fixed limit
 * held it; the check that calls it says so.
 */
export async function releaseHeld(c: { analyst: string; bank: string }, wireId: string) {
  const rec = await api("POST", `/payments/wire/${wireId}/limit-exception`,
    { recommendation: "release", reason: "scenario stand-in: released so later steps can be measured" }, { key: c.analyst });
  assertEq(rec.status, 201, `recommendation (${show(rec)})`);
  const dec = await api("POST", `/payments/wire/${wireId}/limit-exception/decision`,
    { outcome: "approve", reason: "scenario stand-in" }, { key: c.bank });
  assertEq(dec.status, 200, `bank decision (${show(dec)})`);
  assertEq(dec.body.status, "submitted", "released");
}
