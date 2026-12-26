import { deepStrictEqual } from "node:assert/strict";
// Companion to the independent reviewer's two-receipt retry walk at 863a238.
import { flow } from "../flows/helpers.ts";
import { brightProject } from "./bright_clients.ts";
import {
  addOwner,
  api,
  assert,
  assertEq,
  business,
  cast,
  core,
  person,
  rowById,
  settledBalance,
  uid,
} from "./support.ts";
flow("Review bank return retry on two independent unposted demo exceptions", async () => {
  brightProject();
  const c = await cast(), run = uid(), tag = "E2E independent demo return key review " + run;
  const entity_id = await business(c.client, tag);
  for (const pct of [60, 40]) {
    await addOwner(c.client, entity_id, await person(c.client, tag + " owner " + pct), pct);
  }
  const prof = await api("POST", "/records/cdd-profiles", {
    id: "cdd_" + entity_id,
    entity_id,
    risk_tier: "low",
    expected_activity: { funding_round_cents: 75000000, monthly_payroll_cents: 4500000, vendors: "domestic" },
    per_wire_limit_cents: 5000000,
    reasons: "E2E small domestic business receiving one funding round",
  }, { key: c.analyst });
  assertEq(prof.status, 201, "profile");
  const opening = await api("POST", "/accounts", { entity_id, account_type: "checking" }, { key: c.client });
  assertEq(opening.body.status, "pending", "pending");
  const account_id = opening.body.id;
  assertEq(
    (await api("POST", "/account-openings/" + account_id + "/approve", { reason: tag }, { key: c.bank })).status,
    200,
    "bank approval",
  );
  await settledBalance(c.client, account_id, 0, "zero balance");
  const wire = "/inbound-wires",
    returnKey = uid(),
    reason = "E2E return unposted above-round instruction for retry review";
  const held = [];
  for (const n of [1, 2]) {
    const body = {
      account_id,
      reference: "E2E-review-" + run + "-" + n,
      amount_cents: 75000000 + n,
      originator: { name: "Pine Angels LLC", country: "US" },
    };
    const idem = uid(), request = await api("POST", wire, body, { key: c.bank, idem });
    assertEq(request.status, 201, "record excess receipt");
    assertEq(request.body.status, "in_review", "held");
    assert(!request.body.transaction_id && request.body.alert_id, "held linked");
    const mismatch = await api("POST", wire, { ...body, amount_cents: body.amount_cents + 1 }, {
      key: c.bank,
      idem,
    });
    assertEq(mismatch.status, 409, "same-key receive mismatch refused");
    console.log({
      account_id,
      id: request.body.id,
      alert: request.body.alert_id,
      sameKeyReceiveMismatch: mismatch.status,
    });
    held.push({ receipt: request.body, body, idem });
  }
  await settledBalance(c.client, account_id, 0, "both held");
  const post = (id: string, idem: string | null, why = reason) =>
    api("POST", wire + "/" + id + "/return", { reason: why }, { key: c.bank, idem });
  const [first, second] = held;
  const one = await post(first.receipt.id, returnKey);
  assertEq(one.status, 200, "bank return");
  const replay = await post(first.receipt.id, returnKey);
  const otherBank = await api("POST", wire + "/" + first.receipt.id + "/return", { reason }, {
    key: c.bankBsa,
    idem: returnKey,
  });
  assertEq(otherBank.status, 409, "another credential cannot replay this return");
  assertEq(otherBank.body.type, "wire_not_returnable", "independent bank keyspace");
  const mismatch = await post(first.receipt.id, returnKey, reason + " different");
  const collision = await post(second.receipt.id, returnKey);
  const saved = await rowById("inbound_wire", second.receipt.id);
  console.log({ second: collision.status, type: collision.body.type, saved: saved.status });
  const receiveAfterReturn = await api("POST", wire, first.body, { key: c.bank, idem: returnKey });
  const returnAfterReceive = await post(second.receipt.id, second.idem);
  const missing = await post(second.receipt.id, null);
  const before = await rowById("inbound_wire", second.receipt.id);
  const key2 = uid();
  const race = await Promise.all([post(second.receipt.id, key2), post(second.receipt.id, key2)]);
  const again = await post(second.receipt.id, key2);
  console.log({
    missing: missing.status,
    collision: collision.status,
    changedReason: mismatch.status,
    crossOperation: [receiveAfterReturn.status, returnAfterReceive.status],
    race: race.map((r) => r.status),
    replayed: again.headers.get("Idempotent-Replayed"),
  });
  for (const { receipt } of held) {
    const row = await rowById("inbound_wire", receipt.id);
    assertEq(row.status, "returned", "independent returns");
    assert(!row.transaction_id && row.return_reason === reason, "unposted with original reason");
    const history = await core().from("event").select("id").eq("resource_id", "inbound_wire:" + row.id).eq(
      "code",
      "inbound_wire.returned",
    );
    assertEq(history.data?.length, 1, "one saved return event");
    assertEq(
      (await api("POST", "/bsa/alerts/" + receipt.alert_id + "/triage", {
        outcome: "resolved",
        note: "E2E unposted excess returned by bank in separate retry review",
      }, { key: c.compliance })).status,
      200,
      "investigator closes returned receipt",
    );
    assertEq((await rowById("bsa_alert", receipt.alert_id))?.status, "closed", "alert closed");
  }
  await settledBalance(c.client, account_id, 0, "still zero");
  for (const result of [collision, mismatch, receiveAfterReturn, returnAfterReceive]) {
    assertEq(result.status, 409, "same key with changed receipt, reason or operation");
    assertEq(result.body.type, "idempotency_key_reused", "specific conflict");
  }
  assertEq(saved.status, "in_review", "receipt unchanged after key reuse");
  assertEq(missing.status, 400, "header required");
  assertEq(before.status, "in_review", "receipt unchanged before separate key");
  assertEq(replay.status, 200, "same response");
  assertEq(replay.headers.get("Idempotent-Replayed"), "true", "replayed header");
  deepStrictEqual(replay.body, one.body, "unchanged first response");
  assert(race.some((r) => r.status === 200), "second return with its own key");
  for (const r of race) {
    if (r.status === 409) assertEq(r.body.type, "idempotency_request_in_progress", "concurrent claim");
    else {
      assertEq(r.status, 200, "concurrent return");
      deepStrictEqual(r.body, again.body, "recovered second response");
    }
  }
  assertEq(again.status, 200, "same argument replay");
  assertEq(again.headers.get("Idempotent-Replayed"), "true", "recovered header");

  // The reviewer reproduced this on an already returned receipt. Reuse
  // this run's first return so that no pre-existing test records are needed.
  const receive = (idem: string | null, delta = 0) =>
    api("POST", wire, {
      ...first.body,
      amount_cents: first.body.amount_cents + delta,
    }, { key: c.bank, idem });
  assertEq((await receive(null)).status, 400, "intake header required");
  const successKey = uid(), badKey = uid();
  const original = await receive(successKey), duplicate = await receive(successKey);
  assertEq(original.status, 201, "existing reference");
  assertEq(original.body.id, first.receipt.id, "same receipt");
  assertEq(original.body.status, "returned", "original return remains final");
  deepStrictEqual(duplicate.body, original.body);
  assertEq(duplicate.headers.get("Idempotent-Replayed"), "true", "cached intake success");
  const refused = await receive(badKey, 1), repeated = await receive(badKey, 1);
  console.log({
    first: refused.body.type,
    repeated: repeated.body.type,
    replay: repeated.headers.get("Idempotent-Replayed"),
  });
  assertEq(refused.status, 409, "intake conflict");
  assertEq(refused.body.type, "wire_reference_conflict", "same reference and different amount");
  assertEq(repeated.status, 409, "repeated conflict");
  assertEq(repeated.body.type, "wire_reference_conflict", "same refusal on retry");
  deepStrictEqual(repeated.body, refused.body, "cached conflict including the original request id");
  assertEq(repeated.headers.get("Idempotent-Replayed"), "true", "cached intake refusal");
  const changed = await receive(badKey);
  assertEq(changed.status, 409, "cannot reuse refused key with a different amount");
  assertEq(changed.body.type, "idempotency_key_reused", "changed arguments preserve the original claim");
  const events = await core().from("event").select("code").eq("resource_id", "inbound_wire:" + first.receipt.id);
  deepStrictEqual(events.data?.map((e) => e.code).sort(), [
    "bsa_alert.created",
    "inbound_wire.held",
    "inbound_wire.returned",
  ]);
  const pendingKey = uid();
  const unavailable = () =>
    api("POST", wire, {
      ...first.body,
      account_id: "unopened_" + run,
      reference: "E2E-unopened-" + run,
    }, { key: c.bank, idem: pendingKey });
  const denied = await unavailable(), retryDenied = await unavailable();
  assertEq(denied.status, 409, "unopened destination");
  assertEq(denied.body.type, "ineligible_destination", "declined before posting");
  deepStrictEqual(retryDenied.body, denied.body, "same completed refusal");
  assertEq(retryDenied.headers.get("Idempotent-Replayed"), "true", "cached destination refusal");
  await settledBalance(c.client, account_id, 0, "intake conflicts leave the balance unchanged");
});
