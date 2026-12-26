// Provisional. One Bright Labs owner checked by Persona's Sandbox: walks/persona-person/.
import {
  actor,
  type Any,
  api,
  assert,
  assertEq,
  core,
  ENABLED,
  flow,
  uid,
} from "./helpers.ts";

// post_verification_link in core/core-api.yaml. Never open or log the link.
const FORM_PATH = (id: string) => `/entities/${id}/verifications/persona/link`;
const sandbox = Deno.env.get("PERSONA_SANDBOX_KEY")?.trim();
const path = (id: string) => `/entities/${id}/verifications`;
const request = { provider: "persona", independent: true };
type File = { key: string; id: string };
type Entry = {
  id: string;
  status: "pending" | "approved" | "denied";
  ref: string;
  checked: number;
  screen: string;
};

function instant(value: unknown): number {
  assert(
    typeof value === "string" && Number.isFinite(Date.parse(value)),
    "dated evidence required",
  );
  return Date.parse(String(value));
}

async function applicant(): Promise<File> {
  const key = await actor("partner");
  const r = await api("POST", "/entities", {
    type: "person",
    name: "Ana Cruz",
    date_of_birth: "1988-03-14",
    address: "1 Market St, San Francisco, CA 94105",
  }, { key, idem: uid() });
  assertEq(r.status, 201, "create a fresh test owner");
  assert(typeof r.body.id === "string" && r.body.id, "person id");
  return { key, id: r.body.id };
}

function evidence(row: Any, file: File, entry: Entry, history = false) {
  assertEq(row.entity_id, file.id, "Ana's record");
  assertEq(row.id, entry.id, "same verification");
  assertEq(row.provider, "persona", "chosen provider");
  assertEq(row.evidence_kind, "provider", "independent evidence");
  assertEq(row.environment, "test", "Sandbox only");
  assertEq(row.status, entry.status, "identity outcome");
  assertEq(row.ofac_result, "clear", "separate Treasury screen");
  assertEq(instant(row.provider_checked_at), entry.checked, "provider time");
  if (!history || "provider_reference" in row) {
    assertEq(row.provider_reference, entry.ref, "same inquiry");
  }
  if (!history || "screening_reference" in row) {
    assertEq(row.screening_reference, entry.screen, "same screen");
  }
}

async function stored(id: string) {
  const r = await core().from("verification")
    .select(
      "id,entity_id,provider,evidence_kind,environment,status,provider_reference,provider_checked_at,ofac_result,screening_reference",
    )
    .eq("entity_id", id);
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

async function reopen(file: File, ...expected: Entry[]) {
  const r = await api("GET", path(file.id), undefined, { key: file.key });
  assertEq(r.status, 200, "reopen Ana's history");
  assertEq(r.body.entity_id, file.id, "right owner");
  assertEq(r.body.count, expected.length, "history count");
  const rows = await stored(file.id);
  for (const list of [rows, r.body.verifications]) {
    assert(Array.isArray(list), "verification list");
    assertEq(list.length, expected.length, "no additional checks");
    for (const entry of expected) {
      const row = list.find((v: Any) => v.id === entry.id);
      assert(row, "preserve each original entry");
      evidence(row, file, entry, list !== rows);
    }
  }
  for (const entry of expected) {
    const s = await core().from("ofac_screen").select(
      "subject_ref,verdict,screened_at",
    )
      .eq("id", entry.screen).single();
    if (s.error) throw new Error(s.error.message);
    assertEq(s.data.subject_ref, file.id, "screen belongs to Ana");
    assertEq(s.data.verdict, "clear", "screen retained");
    instant(s.data.screened_at);
  }
}

async function ask(file: File, idem = uid()) {
  const r = await api("POST", path(file.id), request, { key: file.key, idem });
  if (
    r.status === 503 && r.body.type === "verification_provider_not_configured"
  ) {
    assertEq((await stored(file.id)).length, 0, "no substitute evidence");
    throw new Error("NOT RUN: demo Persona provider is not configured");
  }
  assertEq(r.status, 201, "independent check from the demo");
  assert(typeof r.body.id === "string" && r.body.id, "verification id");
  return r.body;
}

async function start(file: File, idem = uid()): Promise<Entry> {
  await reopen(file);
  const row = await ask(file, idem);
  assert(
    /^inq_[A-Za-z0-9_-]+$/.test(row.provider_reference),
    "Persona inquiry id",
  );
  assert(
    typeof row.screening_reference === "string" && row.screening_reference,
    "screen id",
  );
  const first: Entry = {
    id: row.id,
    ref: row.provider_reference,
    status: "pending",
    checked: instant(row.provider_checked_at),
    screen: row.screening_reference,
  };
  evidence(row, file, first);
  await reopen(file, first);
  return first;
}

// Only Persona's own Sandbox changes inquiry state. Never send this key to core.
async function simulate(
  ref: string,
  outcome: "approved" | "declined" | "completed",
) {
  const actions = ["start_inquiry", "complete_inquiry"];
  if (outcome !== "completed") {
    actions.push(
      outcome === "approved" ? "approve_inquiry" : "decline_inquiry",
    );
  }
  const r = await fetch(
    `https://api.withpersona.com/api/v1/inquiries/${
      encodeURIComponent(ref)
    }/perform-simulate-actions`,
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: `Bearer ${sandbox}`,
        "Persona-Version": "2026-09-29",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        meta: { "simulate-actions": actions.map((type) => ({ type })) },
      }),
    },
  );
  const result = await r.json();
  assertEq(r.status, 200, "Persona Sandbox action");
  assertEq(result.data.id, ref, "Persona recognized this exact inquiry");
  const attrs = result.data.attributes;
  assertEq(attrs.status, outcome, "Sandbox reached intended state");
  instant(attrs["completed-at"]);
  if (outcome === "completed") {
    assertEq(attrs["decisioned-at"], null, "no decision yet");
  }
  return attrs["decisioned-at"];
}

// A fresh key asks for new evidence. If nothing changed, the existing
// reference can be returned or explicitly reported as already on file.
async function unchanged(file: File, ...entries: Entry[]) {
  const r = await api("POST", path(file.id), request, {
    key: file.key,
    idem: uid(),
  });
  if (r.status === 409) {
    assertEq(r.body.type, "provider_reference_reused", "already filed");
  } else {
    assertEq(r.status, 201, "return the existing check");
    evidence(r.body, file, entries[entries.length - 1]);
  }
  await reopen(file, ...entries);
}

async function decide(outcome: "approved" | "declined") {
  const file = await applicant();
  const first = await start(file);
  const checked = instant(await simulate(first.ref, outcome));
  const idem = uid();
  const row = await ask(file, idem);
  assert(row.id !== first.id, "file beside the waiting record");
  const final: Entry = {
    id: row.id,
    ref: first.ref,
    status: outcome === "approved" ? "approved" : "denied",
    checked,
    screen: row.screening_reference,
  };
  evidence(row, file, final);
  await reopen(file, first, final);
  evidence(await ask(file, idem), file, final);
  await reopen(file, first, final);
  await unchanged(file, first, final);
}

async function handoff(file: File, first: Entry) {
  const r = await api("POST", FORM_PATH(file.id), {
    provider_reference: first.ref,
  }, { key: file.key });
  assertEq(r.status, 200, "obtain Ana's form");
  assertEq(
    r.body.provider_reference,
    first.ref,
    "handoff is for the waiting inquiry",
  );
  assert(URL.canParse(r.body.url), "absolute form URL");
  const link = new URL(r.body.url);
  assert(
    ["https://withpersona.com", "https://perso.na"].includes(link.origin) &&
      link.pathname === "/verify" && !!link.searchParams.get("code"),
    "Persona one-time link",
  );
  await reopen(file, first);
}

async function isolation() {
  const file = await applicant();
  const home = await core().from("entity").select("partner_id").eq(
    "id",
    file.id,
  ).single();
  if (home.error) throw new Error(home.error.message);
  const partner = await core().from("partner").select("instance_id").eq(
    "id",
    home.data.partner_id,
  ).single();
  if (partner.error) throw new Error(partner.error.message);
  const foreign = "ptnr_walk_" + crypto.randomUUID().slice(0, 12);
  const p = await core().from("partner").insert({
    id: foreign,
    instance_id: partner.data.instance_id,
    name: "E2E Persona other partner",
    // Never active. A second active partner makes the core refuse every staff
    // token on this instance, for this flow and for everyone else.
    status: "offboarded",
  });
  if (p.error) throw new Error(p.error.message);
  async function assign(from: string, to: string) {
    const r = await core().from("entity").update({ partner_id: to })
      .eq("id", file.id).eq("partner_id", from).select("partner_id").single();
    if (r.error) throw new Error(r.error.message);
    assertEq(r.data.partner_id, to, "fixture ownership");
  }
  try {
    await assign(home.data.partner_id, foreign);
    try {
      await reopen({ ...file, key: await actor("pynthia_ops") });
      const read = await api("GET", path(file.id), undefined, {
        key: file.key,
      });
      const write = await api("POST", path(file.id), request, {
        key: file.key,
        idem: uid(),
      });
      assertEq(read.status, 404, "cannot inspect a foreign person");
      assertEq(write.status, 404, "cannot check a foreign person");
      assertEq((await stored(file.id)).length, 0, "no foreign evidence filed");
    } finally {
      await assign(foreign, home.data.partner_id);
    }
  } finally {
    const cleanup = await core().from("partner").delete().eq("id", foreign);
    assert(
      !cleanup.error,
      cleanup.error?.message ?? "remove temporary partner",
    );
  }
}

const name = "Persona Sandbox: check one Bright Labs owner";
if (!sandbox || !ENABLED) {
  Deno.test({
    name: name + " [NOT RUN: missing Sandbox or demo credentials]",
    ignore: true,
    fn() {},
  });
} else {
  flow(name, async (t) => {
    // Establish provider availability before any scenario can report success.
    const file = await applicant();
    const first = await start(file);
    await t.step("still waiting", async () => {
      await unchanged(file, first);
    });
    await t.step(
      "get Ana's form",
      () => handoff(file, first),
    );
    await t.step("form finished but undecided", async () => {
      await simulate(first.ref, "completed");
      await unchanged(file, first);
    });
    await t.step("approval", () => decide("approved"));
    await t.step("decline", () => decide("declined"));
    await t.step("ask twice with the same key", async () => {
      const owner = await applicant();
      const idem = uid();
      const pending = await start(owner, idem);
      evidence(await ask(owner, idem), owner, pending);
      await reopen(owner, pending);
    });
    await t.step("another partner's person", isolation);
  });
}
