import { api, assert, assertEq, core, flow, uid } from "./helpers.ts";
import { business, cast, eventCodes, rowById, verify } from "../scenarios/support.ts";

flow("Business opening: bank decision, EDD and exactly one funded account", async () => {
  const { client: key, analyst, bank, bankBsa, compliance } = await cast();
  const entity = await business(key, "E2E openings " + uid());
  await verify(key, entity, "middesk");
  const opts = { key, idem: uid() };
  const submit = () => api("POST", "/accounts", {
    entity_id: entity, account_type: "checking", opening_deposit_cents: 500,
  }, opts);
  const a = await submit();
  assertEq(a.status, 201, "application accepted");
  assertEq(a.body.status, "pending", "no access before decision");
  const id = a.body.id;
  assertEq((await submit()).body.id, id, "retry reuses application");
  const decide = (reason: string) => api("POST", `/account-openings/${id}/approve`, { reason }, { key: bank });
  assertEq((await decide("  ")).status, 400, "reason required");
  const file = await api("POST", "/bsa/edd", {
    entity_ref: entity, category: "pep", trigger_reason: "E2E bank approval review",
  }, { key: compliance });
  assertEq(file.status, 201, "diligence opened");
  assertEq((await decide("still pending")).status, 409, "no release with pending EDD");
  assertEq(await rowById("account", id), null, "pending is outside the ledger");
  assertEq((await api("POST", `/bsa/edd/${file.body.data.id}/complete`, {
    findings: "E2E documented review", approved_by: "Bank officer",
  }, { key: bankBsa })).status, 200, "EDD completed");
  const reason = "Officer signed the file";
  assertEq((await decide(reason)).status, 200, "bank approves");
  const late = await api("POST", `/account-openings/${id}/recommend`, {
    recommendation: "approve", reason: "E2E attempted recommendation after bank approval",
  }, { key: analyst });
  assertEq(late.status, 409, "cannot recommend after approval");
  assert(!(await eventCodes(id)).includes("account.opening.reviewed"), "no late recommendation event");
  const decided = await rowById("account_opening", id);
  assert(decided?.status === "open" && decided.recommended_by == null && decided.recommended_at == null &&
    decided.recommendation == null && decided.recommendation_reason == null, "approval remains final");
  assertEq((await decide(reason)).status, 200, "retry returns same decision");
  assertEq((await decide("replaced")).status, 409, "no changing a decision");
  const account = await api("GET", `/accounts/${id}`, undefined, { key });
  assertEq(account.body.balance, 500, "exactly one opening deposit");
  const byBank = await api("GET", `/accounts/${id}`, undefined, { key: bank });
  assertEq(byBank.body.decision?.reason, reason, "bank can retrieve approval reason");
  assert(!account.body.decision, "partner must not see the bank's internal notes");
  const application = await rowById("account_opening", id);
  assertEq(application.reason, reason, "original reason");
  assertEq((await eventCodes(id)).filter(code => code === "account.opening.approved").length, 1, "one audit record");
  const audit = await core().from("event").select("payload").eq("resource_id", id).eq("code", "account.opening.approved").single();
  assert(!audit.error, "audit read failed");
  assertEq(audit.data?.payload.approved_by, application.approved_by, "recorded credential");
  assertEq(audit.data?.payload.reason, reason, "recorded reason");
});
