// Provisional supplement to 11b. No approval, call, client activation or payment.
// The partner uses its own separate, approved demo business. See walks/bright-callback.
import { deepStrictEqual } from "node:assert/strict";
import { flow } from "../flows/helpers.ts";
import { brightProject } from "./bright_clients.ts";
import {
  addOwner, type Any, api, assert, assertEq, business, cast, core, dollars, eventCodes, person,
  prepareWire, rowById, settledBalance, uid,
} from "./support.ts";

function screened(s: Any) {
  assertEq(s?.result, "clear", "payee screened before callback");
  assertEq(s.query, "MAPLEPARTSCO", "screened the requested beneficiary");
  assert(typeof s.reference === "string" && s.reference.trim() && !s.simulated && !s.attested_by,
    "need a source-backed payee screening reference");
  assert(Number.isFinite(Date.parse(s.checked_at)), "dated screening");
  deepStrictEqual(s.matches, []);
  for (const [file, name] of [[s.primary, "SDN.CSV"], [s.aliases, "ALT.CSV"]]) {
    assertEq(file?.url, "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/" + name,
      "Treasury list used");
    assert(/^[a-f0-9]{64}$/.test(file.sha256) && file.records > 0, "publication evidence");
  }
}

flow("Bright callback: no number on file for a new payee or changed account", async () => {
  brightProject();
  const c = await cast(), label = "E2E independent callback demo " + uid();
  const entity = await business(c.client, label);
  for (const pct of [60, 40]) {
    await addOwner(c.client, entity, await person(c.client, label + " owner " + pct), pct);
  }
  const profile = await api("POST", "/records/cdd-profiles", {
    id: "cdd_" + entity, entity_id: entity, risk_tier: "low", per_wire_limit_cents: dollars(50_000),
    expected_activity: {
      funding_round_cents: dollars(750_000), monthly_payroll_cents: dollars(45_000), vendors: "domestic",
    },
    reasons: "E2E domestic prototype parts business receiving a single round",
  }, { key: c.analyst });
  assertEq(profile.status, 201, "file business activity");
  const application = await api("POST", "/accounts", { entity_id: entity, account_type: "checking" }, { key: c.client });
  assertEq(application.status, 201, "apply for business checking");
  assertEq(application.body.status, "pending", "bank approval required");
  const account = application.body.id;
  const decision = await api("POST", `/account-openings/${account}/approve`, { reason: label }, { key: c.bank });
  assertEq(decision.status, 200, "bank approves the separate demo account");
  assertEq((await rowById("account", account))?.entity_id, entity, "separate business");
  const opening = await rowById("account_opening", account);
  assert(opening?.approved_by && !opening.identity_hold && opening.opening_deposit_cents == null, "unfunded approval");
  await settledBalance(c.client, account, 0, "zero at opening");
  const funds = dollars(500_000), amount = dollars(38_000);
  const oak = await api("POST", "/inbound-wires", {
    account_id: account, reference: "E2E-Oak-" + uid(), amount_cents: funds,
    originator: { name: "Oak Ventures LP", country: "US" },
  }, { key: c.bank });
  assertEq(oak.status, 201, "bank receipt");
  assertEq(oak.body.status, "credited", "Oak posted");
  await settledBalance(c.client, account, funds, "funded by bank receipt");

  const read = async (id: string, key: string) => {
    const result = await api("GET", "/wire-transfers/" + id, undefined, { key });
    assertEq(result.status, 200, "reopen wire");
    assertEq(result.body.id, id, "right instruction");
    assertEq(result.body.account_id, account, "right business");
    assertEq(result.body.amount_cents, amount, "invoice amount");
    return result.body;
  };
  const stillBlocked = (wire: Any) => {
    assertEq(wire.status, "submitted", "no release or limit review");
    assert(!wire.limit_exception, "no limit exception");
    assertEq(wire.dual_control_status, "required", "second approval still required");
    assertEq(wire.callback_required, true, "independent confirmation still required");
  };
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(c.analyst));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const author = await core().from("api_token").select("id").eq("token_hash", hash).eq("actor_type", "pynthia_ops").single();
  assert(author.data?.id && !author.error, "identify the authenticated analyst");
  const key = uid(), history = [];
  const noCall = { outcome: "not_attempted" };
  for (const account_number of ["4401229911", "4401229912"]) {
    const beneficiary = { name: "Maple Parts Co.", country: "US", routing_number: "021000021", account_number };
    const made = await prepareWire(c.client, account, amount, beneficiary, "Prototype parts, invoice MP-1001");
    assertEq(made.status, 201, "prepare MP-1001");
    const id = made.body.id;
    assert(id && id !== history[0]?.wire_id, "distinct instruction for changed destination");
    console.log({ account, wire: id, status: made.body.status });
    assertEq(made.body.status, "submitted", "under the per-wire limit");
    const route = `/payments/wire/${id}`;
    try {
      const row = await rowById("wire_transfer", id);
      deepStrictEqual(row.beneficiary, beneficiary);
      screened(row.beneficiary_screening);
      // The database holds the same line against a direct write by the service.
      for (const [change, message] of [
        [{ created_at: new Date(Date.now() + 86_400_000).toISOString() }, "wire_created_at_is_final"],
        [{ dual_control_status: "rejected" }, "approval_record_required"],
        [{ release_by: author.data!.id, release_amount_cents: amount, release_at: new Date().toISOString() }, "dual_control_required"],
      ] as const) {
        const direct = await core().from("wire_transfer").update(change).eq("id", id);
        assertEq(direct.error?.message, message, "direct write refused");
      }
      const initial = await read(id, c.analyst);
      stillBlocked(initial);
      assert(initial.callback == null, "no inherited confirmation or receipt");
      const record = (token: string, body: unknown, idem = uid()) =>
        api("POST", route + "/callback", body, { key: token, idem });
      for (const token of [c.client, c.bank]) {
        const denied = await record(token, noCall);
        assert([403, 404].includes(denied.status), "only TFE operations may file this record");
      }
      // These references are real, but neither proves a phone conversation.
      const attempts: unknown[] = [
        { reference: row.beneficiary_screening.reference },
        { ...noCall, phone: null }, { ...noCall, callback_required: false },
      ];
      if (history.length) {
        attempts.push({ reference: history[0].id });
        const reused = await record(c.analyst, noCall, key);
        assertEq(reused.status, 409, "old receipt key cannot be moved to a changed destination");
        assertEq(reused.body.type, "idempotency_key_reused", "cross-wire conflict");
      }
      for (const body of attempts) {
        const refused = await record(c.analyst, body);
        assert([400, 409, 422].includes(refused.status), "reject unsupported callback evidence or overrides");
      }
      const after = await read(id, c.bank);
      stillBlocked(after);
      assert(after.callback == null, "rejected evidence left no receipt");
      const idem = history.length ? uid() : key;
      const filed = await record(c.analyst, noCall, idem);
      assertEq(filed.status, 201, "analyst records absence of a verified number");
      const receipt = filed.body;
      assert(receipt.id && receipt.id !== history[0]?.id, "independent receipt");
      assertEq(receipt.wire_id, id, "bound to exact instruction");
      assertEq(receipt.outcome, "not_attempted", "no call made");
      assertEq(receipt.reason, "no_verified_contact", "missing number documented");
      assert(Date.parse(receipt.recorded_at) >= Math.max(Date.parse(row.created_at),
        Date.parse(row.beneficiary_screening.checked_at)), "dated filing after preparation and screen");
      assertEq(receipt.recorded_by, author.data?.id, "record attributed to this authenticated analyst");
      for (const field of ["performed_at", "performed_by", "contact_id", "phone", "reference"]) {
        assert(receipt[field] == null, "absence of a call cannot supply " + field);
      }
      const replay = await record(c.analyst, noCall, idem);
      assertEq(replay.status, 201, "same filing on retry");
      deepStrictEqual(replay.body, receipt);
      const misuse = await record(c.analyst, { reference: row.beneficiary_screening.reference }, idem);
      assert([400, 409, 422].includes(misuse.status), "cannot replace a no-call receipt with a screening reference");
      const saved = await read(id, c.bank);
      stillBlocked(saved);
      deepStrictEqual(saved.callback, receipt);
      const stored = await rowById("wire_transfer", id);
      assert(!stored.approved_at && !stored.approved_by, "no approval granted");
      assertEq(stored.dual_control_status, "required", "stored approval requirement");
      deepStrictEqual(stored.beneficiary_screening, row.beneficiary_screening);
      history.push(receipt);
    } finally {
      const cancel = await api("POST", route + "/cancel", {}, { key: c.client });
      assertEq(cancel.status, 200, "withdraw unverified instruction");
      assertEq(cancel.body.status, "canceled", "unpaid");
      await settledBalance(c.client, account, funds, "no debit after withdrawal");
    }
  }
  for (const receipt of history) {
    const saved = await read(receipt.wire_id, c.bank);
    assertEq(saved.status, "canceled", "instruction remains withdrawn");
    deepStrictEqual(saved.callback, receipt);
    const codes = await eventCodes("wire_transfer:" + receipt.wire_id);
    assert(codes.includes("wire_transfer.submitted") && !codes.includes("wire_transfer.completed"), "no payment");
    assertEq(codes.filter((code) => code.includes("callback")).length, 1, "one audit record per filing");
  }
});
