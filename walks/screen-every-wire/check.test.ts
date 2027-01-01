// Provisional. Demo only. Place in walks/screen-every-wire/.
import { type ApiResponse, assertErrorShape } from "../../core/verifier/contract/helpers.ts";
import { actor, type Any, api, assert, assertEq, ENABLED, flow, uid } from "../../core/verifier/flows/helpers.ts";
import { brightProject } from "../../core/verifier/scenarios/bright_clients.ts";
import { person, prepareWire, settledBalance } from "../../core/verifier/scenarios/support.ts";

brightProject();
assert(ENABLED, "screen-every-wire requires demo flow credentials");
const deposit = 500_000, amount = 10_000;
const domestic = { country: "US", routing_number: "021000021" };
const vendor = "Maple Parts Co";
const treasury = "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/";
type Sender = "partner" | "cu_admin";

async function setup(sender: Sender) {
  const partner = await actor("partner");
  const bank = await actor("cu_admin", ["bsa_officer"]);
  const key = sender === "partner" ? partner : await actor("cu_admin");
  const ops = await actor("pynthia_ops");
  const purpose = "E2E invoice MP-1048 " + uid();
  const entity_id = await person(partner, "E2E member " + uid());
  const a = await api("POST", "/accounts", {
    entity_id, account_type: "checking", opening_deposit_cents: deposit,
  }, { key: partner });
  assertEq(a.status, 201, "open individual checking");
  const account = a.body.id;
  assert(account, "source account ID");
  await settledBalance(partner, account, deposit, "fund member");
  return { partner, bank, key, ops, purpose, account };
}
type Case = Awaited<ReturnType<typeof setup>>;

function prepare(c: Case, name?: string) {
  return prepareWire(c.key, c.account, amount,
    name === undefined ? domestic : { ...domestic, name }, c.purpose);
}

function act(c: Case, id: string, action: "approve" | "confirm") {
  return api("POST", "/payments/wire/" + id + "/" + action, {}, {
    key: action === "approve" ? c.ops : c.key,
  });
}

async function read(c: Case, id: string, key: string, name?: string) {
  assert(typeof id === "string" && id.length > 0, "wire ID");
  const r = await api("GET", "/wire-transfers/" + id, undefined, { key });
  assertEq(r.status, 200, "reopen " + id);
  const w = r.body;
  assertEq(w.id, id, "same instruction");
  assertEq(w.account_id, c.account, "same member");
  assertEq(w.amount_cents, amount, "invoice amount");
  assertEq(w.purpose, c.purpose, "invoice reference");
  if (name?.trim()) assertEq(w.beneficiary?.name, name, "same payee");
  assertEq(w.per_wire_limit_cents, null, "default account policy");
  return w;
}

function evidence(w: Any, name: string, hit: boolean, start: number) {
  const s = w.beneficiary_screening;
  assertEq(s?.query, name.toUpperCase().replace(/[^A-Z0-9]/g, ""), "name actually screened");
  const when = Date.parse(s.checked_at);
  assert(Number.isFinite(when) && when >= start - 30_000 && when <= Date.now() + 30_000,
    "dated check for this attempt");
  assert(typeof s.reference === "string" && s.reference.trim() && !s.simulated && !s.attested_by,
    "source-backed receipt");
  for (const [file, expected] of [[s.primary, "SDN.CSV"], [s.aliases, "ALT.CSV"]]) {
    assertEq(file?.url, treasury + expected, "Treasury publication");
    assert(/^[a-f0-9]{64}$/i.test(file.sha256) && file.records > 0, "identified nonempty list");
  }
  assert(Array.isArray(s.matches), "match evidence");
  if (hit) {
    assert(s.result && s.result !== "clear" && s.matches.length > 0, "recorded payee hit");
  } else {
    assertEq(s.result, "clear", "clear before proceeding");
    assertEq(s.matches.length, 0, "no hits");
  }
  return when;
}

// Select a simple exact organization name directly from Treasury. Only consume
// unambiguous CSV prefixes. No local fallback, sentinel name or simulated screen.
async function listed(file: "SDN.CSV" | "ALT.CSV") {
  const r = await fetch(treasury + file, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error("Treasury fixture unavailable: " + file + " " + r.status);
  const lines = (await r.text()).split(/\r?\n/);
  const pattern = file === "SDN.CSV"
    ? /^\s*\d+,\s*"?([A-Z][A-Z ]{9,55})"?\s*,\s*"?-0-"?\s*,/
    : /^\s*\d+,\s*\d+,\s*"?aka"?\s*,\s*"?([A-Z][A-Z ]{9,55})"?\s*,/i;
  for (const line of lines) {
    const name = pattern.exec(line)?.[1].trim();
    if (name && name.includes(" ") && !/\bSDN\b/i.test(name)) return name;
  }
  throw new Error("No usable live name in " + file);
}

async function clear(c: Case) {
  const start = Date.now();
  const p = await prepare(c, vendor);
  assertEq(p.status, 201, "prepare named wire: " + p.body?.type);
  const id = p.body.id;
  assertEq(p.body.status, "submitted", "submitted for approval");
  const first = await read(c, id, c.key, vendor);
  assertEq(first.status, "submitted", "not yet sent");
  assertEq(first.dual_control_status, "required", "not yet approved");
  const screened = evidence(await read(c, id, c.bank, vendor), vendor, false, start);
  await settledBalance(c.partner, c.account, deposit, "no debit before approval");
  const a = await act(c, id, "approve");
  assertEq(a.status, 200, "independent approval");
  assertEq(a.body.outcome, "approve", "approval decision");
  assert(screened <= Date.parse(a.body.approved_at ?? a.body.decided_at), "screened by approval time");
  const approved = await read(c, id, c.bank, vendor);
  assertEq(approved.dual_control_status, "approved", "approval saved");
  assertEq(approved.status, "submitted", "still awaiting confirmation");
  evidence(approved, vendor, false, start);
  await settledBalance(c.partner, c.account, deposit, "no debit before release");
  const paid = await act(c, id, "confirm");
  assertEq(paid.status, 200, "release clear payment");
  assertEq(paid.body.status, "completed", "paid");
  assertEq((await read(c, id, c.key, vendor)).status, "completed", "reconcile wire");
  await settledBalance(c.partner, c.account, deposit - amount, "one invoice debit");
  evidence(await read(c, id, c.bank, vendor), vendor, false, start);
}

type Reason = "match" | "missing" | "unavailable" | "stale";

function refusal(r: ApiResponse, reason: Reason) {
  const b = r.body;
  if (reason === "match" && r.status === 201) {
    assertEq(b.status, "rejected", "created only a rejected record");
    return;
  }
  assertErrorShape(r, reason);
  assert(typeof b.type === "string" && b.type.trim() && b.request_id, "traceable refusal");
  if (reason === "missing") {
    assertEq(r.status, 400, "missing name");
    assertEq(b.type, "validation_error", "input error");
    assert(b.errors?.some((e: Any) => /^(beneficiary(\.name)?|beneficiary_name)$/.test(e.field) &&
      /name/i.test(e.field + " " + e.message)), "identify missing payee name");
    return;
  }
  const why = [b.type, b.title, b.detail].join(" ");
  assert(/screen|sanction|ofac|treasury|sdn/i.test(why), "screening-specific refusal: " + b.type);
  if (reason === "match") {
    assertEq(r.status, 422, "listed payee refused");
    assert(/match|hit|listed|prohibited|blocked/i.test(why), "identify a list hit");
  } else {
    assertEq(r.status, 503, "no usable Treasury screen");
    assert((reason === "stale" ? /stale|too.old|expired|out.of.date|fresh/i :
      /unavailable|cannot|could.not|fetch|download|timeout|failed/i).test(why),
      "evidence of actual " + reason + " condition: " + b.type);
  }
}

async function history(c: Case) {
  const r = await api("GET", "/wire-transfers?account_id=" + encodeURIComponent(c.account),
    undefined, { key: c.key });
  assertEq(r.status, 200, "check all statuses on this fresh account");
  assert(Array.isArray(r.body.data), "wire history");
  return r.body.data as Any[];
}

async function refused(c: Case, name: string | undefined, reason: Reason) {
  const start = Date.now();
  const p = await prepare(c, name);
  refusal(p, reason);
  const rows = await history(c);
  const reported = p.body.resource_id ?? p.body.id;
  if (reason === "match" || reported || rows.length) {
    assertEq(rows.length, 1, "one refused instruction");
    const id = rows[0].id;
    if (reported) assertEq(id, reported, "same refused wire");
    const stopped = async () => {
      const w = await read(c, id, c.key, name);
      assertEq(w.status, "rejected", "no pending or releasable payment");
      assert(w.dual_control_status !== "approved", "never approved");
      const bank = await read(c, id, c.bank, name);
      assertEq(bank.status, "rejected", "bank sees final refusal");
      if (reason === "match") evidence(bank, name!, true, start);
      else assert(bank.beneficiary_screening?.result !== "clear", "no false clearance");
    };
    await stopped();
    for (const action of ["approve", "confirm"] as const) {
      const blocked = await act(c, id, action);
      assertEq(blocked.status, 409, action + " refused on a rejected payment");
      assertErrorShape(blocked, action);
      assert(/reject|invalid_state|not_held|not_pending|not_submitted|screen|sanction|ofac/.test(blocked.body.type),
        "wire refusal, not a credential or transport failure: " + blocked.body.type);
      await stopped();
    }
  }
  await settledBalance(c.partner, c.account, deposit, "refused wire did not debit member");
  const final = await history(c);
  assertEq(final.length, rows.length, "no later payment created");
  if (final.length) {
    assertEq(final[0].id, rows[0].id, "same final wire");
    assertEq(final[0].status, "rejected", "still rejected in account history");
  }
}

// This setting selects the observation to make during a real incident. It
// changes nothing on the server. A healthy response in incident mode fails.
const incident = Deno.env.get("WIRE_TREASURY_INCIDENT");
assert(!incident || incident === "unavailable" || incident === "stale", "unknown Treasury condition");
for (const sender of ["partner", "cu_admin"] as const) {
  const label = "ordinary member wire via " + sender + ": ";
  if (incident === "unavailable" || incident === "stale") {
    flow(label + "refuse when Treasury is " + incident, async () => {
      await refused(await setup(sender), vendor, incident);
    });
    continue;
  }
  flow(label + "clear before approval and release", async () => {
    await clear(await setup(sender));
  });
  for (const file of ["SDN.CSV", "ALT.CSV"] as const) {
    flow(label + "reject exact Treasury name from " + file, async () => {
      const name = await listed(file);
      await refused(await setup(sender), name, "match");
    });
  }
  for (const name of [undefined, "   "]) {
    flow(label + (name === undefined ? "omit name" : "blank name"), async () => {
      await refused(await setup(sender), name, "missing");
    });
  }
}
