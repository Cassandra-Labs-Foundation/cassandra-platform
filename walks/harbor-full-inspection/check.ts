import { flow } from "../../core/verifier/flows/helpers.ts";
import { api, assert, assertEq, cast } from "../../core/verifier/scenarios/support.ts";
import { history } from "../harbor-acceptance/history.ts";
import { demoOnly, officerId, pending, requestPath } from "../harbor-request/evidence.ts";
import { privateOnly, restricted } from "../harbor-review/cases.ts";
import { findings, original, verify } from "./evidence.ts";

demoOnly();
flow("Harbor: identify missing sources and withhold the original full file", async () => {
  const test = await original();
  const { f: { harbor, receipt, contacts, referrals }, filing } = test;
  const c = await cast();
  const investigator = officerId(c.compliance).replace("cu_admin", "pynthia_ops");
  const path = (action: string) => "/exam-requests/" + encodeURIComponent(receipt.id) +
    "/" + action + "?subject_ref=" + encodeURIComponent(harbor);
  const hidden = [...contacts, ...referrals].map((r) => r.message ?? r.reason);
  async function reopen(key: string) {
    const r = await api("GET", requestPath(harbor, receipt.id), undefined, { key });
    assertEq(r.status, 200, "reopen exact request");
    restricted(r.headers);
    pending(r.body, filing, receipt);
    assert(r.body.scope === "full" && !r.body.document && !r.body.reviewed_at &&
      !r.body.completeness_checked && r.body.elapsed_ms == null, "full case still pending");
    if (key === c.bankBsa) {
      privateOnly(r.body, hidden);
      assert(!r.body.sources && !r.body.findings && !r.body.missing && !r.body.sha256, "private investigator findings withheld");
    }
  }
  await reopen(c.bankBsa);
  await reopen(c.compliance);
  await history(c.compliance, harbor, receipt, "support_contact", contacts);
  await history(c.compliance, harbor, receipt, "referral", referrals);
  for (const key of [c.client, c.analyst, c.bank, c.bankBsa, null]) {
    const refused = await api("POST", path("inspect"), {}, { key });
    assert([401, 403, 404].includes(refused.status), "only compliance can inspect");
    privateOnly(refused.body, [...hidden, receipt.requested_for, "findings", "ai_conversations"]);
  }
  const inspected = await api("POST", path("inspect"), {}, { key: c.compliance });
  assertEq(inspected.status, 200, "inspect the original full filing");
  restricted(inspected.headers);
  const { body } = inspected;
  assert(body.request_id === receipt.id && body.manifest_id && (body.sha256 == null || /^[a-f0-9]{64}$/.test(body.sha256)),
    "identified inspection of this request");
  privateOnly(body, hidden);
  findings(body);
  const proof = { manifest_id: body.manifest_id, sha256: body.sha256 };
  for (const action of ["review", "release"]) {
    const r = await api("POST", path(action), proof, { key: c.compliance });
    assertEq(r.status, 409, "refuse " + action + " of this incomplete inspection");
    privateOnly(r.body, hidden);
  }
  const download = await api("GET", path("download"), undefined, { key: c.bankBsa });
  assert([403, 404, 409].includes(download.status), "bank duty cannot download pending case");
  privateOnly(download.body, body.sha256 ? [...hidden, body.sha256] : hidden);
  await reopen(c.bankBsa);
  await reopen(c.compliance);
  await verify(test, investigator, body);
});
