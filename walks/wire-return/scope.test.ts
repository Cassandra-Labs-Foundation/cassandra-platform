// Independent demo supplement. Only the account and wire created here may
// change fixture ownership. Every claim and every decision uses the API.
import { actor, api, assert, assertEq, core, ENABLED, flow, uid } from "../../core/verifier/flows/helpers.ts";
import { brightProject } from "../../core/verifier/scenarios/bright_clients.ts";
import { person, prepareWire, rowById, settledBalance } from "../../core/verifier/scenarios/support.ts";

brightProject();
assert(ENABLED, "wire walk requires the demo flow credentials");

const deposit = 500_000, amount = 10_000;
const claim = { reason: "E2E wire scope claim" };
const reject = { outcome: "rejected", reason: "E2E reviewed and declined" };
const accept = { outcome: "accepted" };
const upperTag = "E2E wire uppercase ";
const path = (id: string) => "/payments/wire/" + id;
const file = (id: string, key: string) => api("POST", path(id) + "/return", claim, { key });
const decide = (id: string, key: string, outcome = accept) =>
  api("POST", path(id) + "/return/resolve", outcome, { key });

async function send(partner: string, ops: string, uppercase: boolean) {
  const purpose = (uppercase ? upperTag : "E2E wire scope ") + uid();
  const entity_id = await person(partner, purpose);
  const a = await api("POST", "/accounts", {
    entity_id, account_type: "checking", opening_deposit_cents: deposit,
  }, { key: partner });
  assertEq(a.status, 201, "open fresh demo account");
  const account = String(a.body.id);
  await settledBalance(partner, account, deposit, "deposit");
  const p = await prepareWire(partner, account, amount, {
    name: "Acme Corp", country: "US", routing_number: "021000021",
  }, purpose);
  assertEq(p.status, 201, "prepare payment");
  const id = String(p.body.id);
  console.log("New demo wire", id);
  assertEq((await api("POST", path(id) + "/approve", {}, { key: ops })).status, 200, "independent approval");
  const c = await api("POST", path(uppercase ? id.toUpperCase() : id) + "/confirm", {}, { key: partner });
  assertEq(c.status, 200, "confirm");
  assertEq(c.body.status, "completed", "settled");
  await settledBalance(partner, account, deposit - amount, "one debit");
  return { id, account };
}

async function evidence(id: string, state: "completed" | "returned", expected = id) {
  const e = await core().from("event").select("id,resource_id,payload")
    .ilike("resource_id", id).eq("code", "wire_transfer." + state).single();
  assert(!e.error, "one " + state + " event");
  assertEq(e.data!.id, "evt_" + expected + "_" + state, "event reference");
  assertEq(e.data!.resource_id, expected, "event payment");
  assertEq(e.data!.payload.amount_cents, amount, "event amount");
  const b = await core().from("bookkeeping_entry").select("id,amount")
    .ilike("id", "bke_" + id + "_" + state).single();
  assert(!b.error, "one " + state + " entry");
  assertEq(b.data!.id, "bke_" + expected + "_" + state, "bookkeeping reference");
  assertEq(b.data!.amount, amount, "entry amount");
  return e.data!.payload.blnk_transaction_id;
}

async function refund(id: string, account: string, partner: string) {
  const r = await decide(id, partner);
  assertEq(r.status, 200, "accepted");
  assertEq(r.body.status, "returned", "resolved");
  await settledBalance(partner, account, deposit, "exact refund");
  const ref = await evidence(id, "returned");
  assert(ref, "return transaction recorded");
  const replay = await decide(id.toUpperCase(), partner);
  assertEq(replay.status, 200, "uppercase replay");
  assertEq(replay.headers.get("Idempotent-Replayed"), "true", "same decision");
  assertEq(await evidence(id, "returned"), ref, "same return transaction");
  await settledBalance(partner, account, deposit, "no second credit");
}

flow("wire uppercase confirmation supports canonical return and uppercase replay", async () => {
  const partner = await actor("partner");
  const resume = Deno.env.get("WIRE_UPPERCASE_ID");
  let id: string;
  if (resume) {
    assert(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(resume), "canonical demo wire ID");
    id = resume;
  } else {
    ({ id } = await send(partner, await actor("pynthia_ops"), true));
    assertEq((await file(id, partner)).status, 200, "claim filed");
    console.log("Uppercase confirmation claim", id);
  }
  const w = await rowById("wire_transfer", id);
  assert(String(w?.purpose).startsWith(upperTag + "ct_"), "only this walk's uppercase case");
  assert(String(w.created_by).startsWith("tok_test_partner_"), "test issuer");
  assertEq(w.amount, amount, "test wire amount");
  assertEq(w.status, "return_requested", "pending");
  assertEq(w.return_reason, claim.reason, "test claim");
  assertEq(w.return_settlement_id, null, "unreserved");
  const account = w.originator.account_id;
  await settledBalance(partner, account, deposit - amount, "same owner and debit");
  const spelling = resume ? id.toUpperCase() : id;
  const original = await evidence(id, "completed", spelling);
  assert(original, "original transaction recorded");
  await refund(id, account, partner);
  assertEq(await evidence(id, "completed", spelling), original, "preserved original payment");
});

// Like the ownership fixture in transfers.test.ts, isolate only fresh rows.
// Both records must agree on their foreign owner, including during acceptance.
async function move(table: string, id: string, from: string, to: string) {
  const r = await core().from(table).update({ partner_id: to })
    .eq("id", id).eq("partner_id", from).select("id").single();
  assert(!r.error && r.data?.id === id, "move only this run's " + table);
}

flow("wire scope protects filing, both decisions and replay for every actor", async () => {
  const partner = await actor("partner"), ops = await actor("pynthia_ops"), bank = await actor("cu_admin");
  const { id, account } = await send(partner, ops, false);
  const local = (await rowById("wire_transfer", id)).partner_id;
  assertEq((await rowById("account", account)).partner_id, local, "local owner");
  const run = uid(), foreign = "ptnr_wire_" + run, instance = "inst_wire_" + run;
  const home = await rowById("partner", local);
  assert(home?.instance_id && home.instance_id !== instance, "two different instances");
  const p = await core().from("partner").insert({
    id: foreign, name: "E2E isolated wire " + run, instance_id: instance, status: "active",
  });
  assert(!p.error, "temporary active partner on a separate instance");
  console.log("Isolated owner", foreign);

  async function foreignChecks(state: "completed" | "return_requested" | "returned") {
    const before = await rowById("wire_transfer", id);
    assertEq(before.status, state, "original state");
    await move("account", account, local, foreign);
    try {
      await move("wire_transfer", id, local, foreign);
      try {
        for (const [seat, key] of Object.entries({ partner, ops, bank })) {
          const denied = async (result: Awaited<ReturnType<typeof api>>, action: string) => {
            assertEq(result.status, 404, seat + " foreign " + action + " on " + state);
            assertEq(result.body.type, "not_found", "indistinguishable from missing wire");
            const w = await rowById("wire_transfer", id);
            assertEq(w.partner_id, foreign, "still foreign");
            assertEq(w.status, state, "decision unchanged");
            assertEq(w.return_reason, before.return_reason, "reason unchanged");
            assertEq(w.return_settlement_id, before.return_settlement_id, "reservation unchanged");
          };
          await denied(await file(id, key), "claim");
          if (state === "return_requested") await denied(await decide(id, key, reject), "rejection");
          if (state !== "completed") await denied(await decide(id.toUpperCase(), key), "acceptance");
        }
      } finally {
        await move("wire_transfer", id, foreign, local);
      }
    } finally {
      await move("account", account, foreign, local);
    }
    await settledBalance(partner, account, state === "returned" ? deposit : deposit - amount, "foreign writes moved nothing");
    if (state !== "returned") {
      assertEq(await rowById("event", "evt_" + id + "_returned"), null, "no refund event");
      assertEq(await rowById("bookkeeping_entry", "bke_" + id + "_returned"), null, "no refund entry");
    }
  }

  try {
    await foreignChecks("completed");
    for (const [seat, key] of Object.entries({ ops, bank })) {
      assertEq((await file(id, key)).status, 200, seat + " can file locally");
      assertEq((await decide(id, key, reject)).status, 200, seat + " can decline locally");
      const w = await rowById("wire_transfer", id);
      assertEq(w.status, "completed", "local decline");
      assert(w.return_reason.includes(claim.reason) && w.return_reason.includes(reject.reason), "claim and decline reasons");
      await settledBalance(partner, account, deposit - amount, "decline keeps debit");
    }
    assertEq((await file(id, partner)).status, 200, "partner files locally");
    await foreignChecks("return_requested");
    await refund(id, account, partner);
    await foreignChecks("returned");
    await evidence(id, "completed");
    await evidence(id, "returned");
  } finally {
    const del = await core().from("partner").delete().eq("id", foreign).eq("instance_id", instance).select("id").single();
    assert(!del.error && del.data?.id === foreign, "temporary partner removed");
  }
});
