import { flow } from "../../core/verifier/flows/helpers.ts";
import { api, assert, assertEq, business, cast, uid } from "../../core/verifier/scenarios/support.ts";
import { audit, demoOnly, officerId, pending, reopen, requestPath } from "./evidence.ts";

demoOnly();
flow("Harbor: bank BSA files a scoped request, TFE reopens it without fulfillment", async () => {
  const c = await cast();
  const run = uid();
  const subject = await business(c.client, "E2E Harbor Analytics Inc. " + run);
  const purpose = "sponsor bank BSA review " + run;
  const body = { subject_ref: subject, requested_for: purpose, window_days: 90 };
  const bank = { key: c.bankBsa };
  console.log({ run, subject });
  const started = Date.now();
  const once = { ...bank, idem: uid() };
  const accepted = await api("POST", "/exam-requests", body, once);
  const filing = { subject, purpose, officer: officerId(c.bankBsa), started, ended: Date.now() };
  assertEq(accepted.status, 201, "officer files a record request");
  pending(accepted.body, filing);
  const { id } = accepted.body;
  console.log({ id, requested_at: accepted.body.requested_at, status: accepted.body.status });
  const replay = await api("POST", "/exam-requests", body, once);
  assertEq(replay.status, 201, "reopen successful receipt by its original key");
  assertEq(replay.headers.get("Idempotent-Replayed"), "true", "receipt is a replay");
  pending(replay.body, filing, accepted.body);
  const other = await business(c.client, "E2E unrelated business " + run);
  for (const fields of [{ requested_for: purpose + " amended" }, { subject_ref: other }]) {
    const changed = await api("POST", "/exam-requests", { ...body, ...fields }, once);
    assertEq(changed.status, 409, "a receipt cannot be reassigned to a new purpose or client");
  }
  for (const key of [c.bankBsa, c.compliance]) await reopen(key, filing, accepted.body);

  for (const key of [c.bank, c.analyst, c.compliance, c.client]) {
    const rejected = await api("POST", "/exam-requests", body, { key });
    assert([403, 404].includes(rejected.status), "only a BSA officer can file");
  }
  for (const fields of [{ requested_for: "  " }, { window_days: 91 }, { window_days: 0 }]) {
    const rejected = await api("POST", "/exam-requests", { ...body, ...fields }, bank);
    assert([400, 422].includes(rejected.status), "require a purpose and fixed period");
  }
  for (const key of [c.bank, c.analyst, c.client]) {
    for (const path of [requestPath(subject), requestPath(subject, id)]) {
      const r = await api("GET", path, undefined, { key });
      assert([403, 404].includes(r.status) && !JSON.stringify(r.body).includes(purpose), "restricted case");
    }
  }
  for (const key of [c.bankBsa, c.compliance]) {
    const list = await api("GET", requestPath(other), undefined, { key });
    assertEq(list.status, 200, "open other business queue");
    assert(Array.isArray(list.body.data) && !list.body.data.length, "no requests for other business");
    const wrong = await api("GET", requestPath(other, id), undefined, { key });
    assertEq(wrong.status, 404, "different business cannot open the request");
    assert(!JSON.stringify(wrong.body).includes(purpose), "purpose stays private");
  }
  const saved = await audit(id, filing);
  pending(saved, filing, accepted.body);
  console.log("Both authorized roles reopened the original pending case. Filing audit confirmed.");
});
