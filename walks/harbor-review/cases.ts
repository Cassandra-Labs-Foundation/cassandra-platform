import {
  type Any, api, assert, assertEq, business, cast, rowById, uid,
} from "../../core/verifier/scenarios/support.ts";
import { demoOnly, officerId, pending } from "../harbor-request/evidence.ts";

export const scope = "written_support";
export type Staff = {
  officer: string;
  investigator: string;
  browser: (stage: "file" | "release", facts: Any) => Promise<Any>;
};

export function privateOnly(body: Any, blocked: string[] = []) {
  const text = JSON.stringify(body);
  assert(!blocked.some((value) => text.includes(value)), "out-of-scope evidence");
  assert(!/cass_(?:test|live)_|88-1234567|251 Little Falls|"(?:request_key|token_hash|api_key|password|tin|signed_url)"\s*:/i.test(text),
    "private credential or unrelated business data");
}

export function restricted(headers: Headers) {
  assert(/\bno-store\b/i.test(headers.get("cache-control") ?? ""), "do not cache exam records");
}

function token(key: string, type: string) {
  const match = /^cass_test_([a-f0-9]{12})/.exec(key);
  if (!match) throw new Error("expected demo credential");
  return "tok_test_" + type + "_" + match[1];
}

export async function setup(staff?: Staff) {
  demoOnly();
  assertEq(Deno.env.get("CONTRACT_SINGLE_SEND"), "1", "disable automatic write retries");
  const c = await cast();
  const officer = staff?.officer ?? officerId(c.bankBsa);
  const investigator = staff?.investigator ?? token(c.compliance, "pynthia_ops");
  const run = uid();
  const name = "E2E Harbor file " + run;
  const subject = await business(c.client, name);
  const other = await business(c.client, "E2E Harbor outside " + run);
  console.log({ run, subject, other });
  const owner = await rowById("partner", (await rowById("entity", subject)).partner_id);
  const instance = owner.instance_id;
  assert(instance && owner.id && officer !== investigator, "instance, owner and separate duties");

  async function source(table: string, key: string, fields: Any) {
    const contact = table === "support_contact";
    const route = contact ? "/support/contacts" : "/referrals";
    const r = await api("POST", route, fields, { key });
    assertEq(r.status, 201, "save " + table);
    const row = await rowById(table, r.body.id);
    const expected = {
      ...fields, id: r.body.id, created_at: row.created_at,
      created_by: token(key, contact ? "partner" : "pynthia_ops"),
      ...(contact ? { channel: "in_app" } : { destination: "tfe_compliance" }),
    };
    assert(row.id && Number.isFinite(Date.parse(row.created_at)) && row.instance_id === instance &&
      row.partner_id === owner.id && row.provenance === "demo", "attributed demo source");
    for (const [k, v] of Object.entries(expected)) assert(row[k] === v, "original field " + k);
    return expected;
  }
  const ask = (message: string, subject_ref = subject) => source("support_contact", c.client,
    { subject_ref, message: "E2E " + message + " " + run });
  const refer = (item: Any, reason: string) => source("referral", c.analyst,
    { subject_ref: item.subject_ref, contact_id: item.id, reason: "E2E " + reason + " " + run });
  const first = await ask("Who may certify a controller change?");
  const routine = await ask("Where are your office hours listed?");
  const referral = await refer(first, "Review controller certification requirements");
  const included = { support_contacts: [first, routine], referrals: [referral] };

  async function file(subject_ref: string, purpose: string, limited: boolean, signIn?: Staff) {
    const body = { subject_ref, requested_for: purpose, window_days: 90, ...(limited ? { scope } : {}) };
    const started = Date.now();
    let id: string;
    if (signIn) {
      id = (await signIn.browser("file", { name, subject, purpose })).id;
    } else {
      const once = { key: c.bankBsa, idem: uid() };
      const r = await api("POST", "/exam-requests", body, once);
      assertEq(r.status, 201, "file " + (limited ? "written support only" : "full request"));
      restricted(r.headers);
      id = r.body.id;
      if (limited) {
        const changed = await api("POST", "/exam-requests", { ...body, scope: "full" }, once);
        assertEq(changed.status, 409, "scope is part of the filing key");
      }
    }
    const saved = await rowById("exam_request", id);
    pending(saved, { subject: subject_ref, officer: signIn?.officer ?? officerId(c.bankBsa),
      purpose, started, ended: Date.now() });
    assert(saved.id === id && saved.provenance === "demo" && saved.partner_id === owner.id &&
      saved.instance_id === instance, "saved scoped request");
    assertEq(saved.scope, limited ? scope : "full", "fixed at filing");
    console.log({ id, scope: saved.scope, cutoff: saved.window_end });
    const { requested_at, requested_by, window_start, window_end } = saved;
    return { id, ...body, scope: saved.scope, requested_at, requested_by, window_start, window_end };
  }

  // This business has no records at filing. Its later records also test
  // same-period exclusion from the other company's file.
  const empty = await file(other, "E2E empty support " + run, true);
  const foreign = await ask("How do we update our registered address?", other);
  const foreignReferral = await refer(foreign, "Check address evidence");
  const full = await file(subject, "E2E full sponsor bank BSA review " + run, false);
  const limited = await file(subject, "E2E written support and referrals only " + run, true, staff);
  const later = await ask("Which form changes the legal name?");
  const delayed = await refer(later, "Check name change requirements");
  assert(new Set([empty.id, full.id, limited.id]).size === 3, "independent cases");
  for (const receipt of [full, limited]) {
    const cutoff = Date.parse(receipt.window_end);
    assert([first, routine, referral, foreign, foreignReferral].every((item) =>
      Date.parse(item.created_at) >= Date.parse(receipt.window_start) && Date.parse(item.created_at) < cutoff),
      "in-period sources for both companies");
    assert([later, delayed].every((item) => Date.parse(item.created_at) > cutoff), "post-cutoff controls");
  }
  assert(Date.parse(foreign.created_at) > Date.parse(empty.window_end), "truly empty request");
  const excluded = [other, empty.id, full.id, full.requested_for, foreign.id, foreign.message,
    foreignReferral.id, foreignReferral.reason, later.id, later.message, delayed.id, delayed.reason];
  const hidden = [limited.requested_for, first.id, first.message, routine.id, routine.message, referral.id, referral.reason];
  return { c, instance, partner: owner.id, officer, investigator, other, empty, hidden,
    facts: { name, subject, full, limited, included, excluded } };
}
export type Case = Awaited<ReturnType<typeof setup>>;
