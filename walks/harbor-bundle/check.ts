import { flow } from "../../core/verifier/flows/helpers.ts";
import { actor, type Any, api, assert, assertEq, cast, uid } from "../../core/verifier/scenarios/support.ts";
import { demoOnly, officerId, pending, requestPath } from "../harbor-request/evidence.ts";
import { privateOnly, restricted } from "../harbor-review/cases.ts";
import { cases, compare, verify } from "./evidence.ts";

demoOnly();
flow("Harbor: TFE privately reconciles actual source copies and leaves incomplete full filings pending", async () => {
  const tests = await cases();
  const c = await cast();
  const investigator = officerId(c.compliance).replace("cu_admin", "pynthia_ops");
  const otherInvestigator = await actor("pynthia_ops", ["bsa_investigator"]);
  for (const test of tests) {
    const { receipt, filing, sections } = test;
    const foreign = tests.find(r => r !== test)!.receipt;
    const path = (action: string, subject = receipt.subject_ref) => "/exam-requests/" +
      encodeURIComponent(receipt.id) + "/" + action + "?subject_ref=" + encodeURIComponent(subject);
    const hidden = [...sections.support_contacts.map(row => row.message), ...sections.payments.map(row => row.id)];
    const inspect = await api("POST", path("inspect"), {}, { key: c.compliance });
    assertEq(inspect.status, 200, "inspect pending request");
    restricted(inspect.headers);
    const { manifest_id, sha256, complete, missing } = inspect.body;
    assert(inspect.body.request_id === receipt.id && manifest_id && sha256 && complete === false &&
      !inspect.body.document && missing.includes("client_file") && missing.includes("ai_conversations"), "incomplete full inspection");
    privateOnly(inspect.body, hidden);
    const proof = { manifest_id };
    const once = { key: c.compliance, idem: uid() };
    const open = async () => {
      const result = await api("POST", path("working-copy"), proof, once);
      assertEq(result.status, 200, "investigator reads the private source copy after inspection");
      restricted(result.headers);
      assertEq(result.body.manifest_id, manifest_id, "copy for inspected manifest");
      await compare(test, result.body);
      return result.body;
    };
    const copy = await open();
    hidden.push(copy.sha256, receipt.requested_for);
    const denied = async (route: string, key: string | null, body: Any, statuses: number[]) => {
      const r = await api(body ? "POST" : "GET", route, body, { key });
      assert(statuses.includes(r.status), "expected private refusal, got " + r.status);
      privateOnly(r.body, hidden);
    };
    for (const key of [null, c.client, c.bank, c.analyst, c.bankBsa]) {
      await denied(path("working-copy"), key, proof, [401, 403, 404]);
    }
    await denied(path("working-copy"), otherInvestigator, proof, [403, 404, 409]);
    await denied(path("working-copy", foreign.subject_ref), c.compliance, proof, [404]);
    await denied(path("working-copy"), c.compliance, { ...proof, exclude: ["alerts"] }, [400, 422]);
    await denied(path("working-copy"), c.compliance, { manifest_id: manifest_id + "x" }, [404, 409]);
    for (const action of ["review", "release"]) {
      for (const digest of [sha256, copy.sha256]) {
        await denied(path(action), c.compliance, { ...proof, sha256: digest }, [409]);
      }
    }
    await denied(path("download"), c.bankBsa, undefined, [403, 404, 409]);
    for (const key of [c.compliance, c.bankBsa]) {
      const r = await api("GET", requestPath(receipt.subject_ref, receipt.id), undefined, { key });
      assertEq(r.status, 200, "reopen full receipt");
      restricted(r.headers);
      pending(r.body, filing, receipt);
      privateOnly(r.body, [...hidden.filter(value => value !== receipt.requested_for), "working_copy", "document"]);
    }
    const second = await open();
    assert(second.sha256 === copy.sha256 && second.document === copy.document, "same bytes on repeat read");
    await verify(test, investigator, copy, 1);
  }
});
