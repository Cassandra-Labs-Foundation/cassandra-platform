// The refusals around Oak's cash view that can run before Bright's account
// opens (walks/bright-cash-view). Granting, viewing and removing need an
// active administrator, so they stay with scenario 1, steps 5, 17, 17b, 5b.
import { flow } from "../flows/helpers.ts";
import { brightLogin, brightProject } from "./bright_clients.ts";
import { actor, addOwner, type Any, api, assert, assertEq, business, core, person, uid } from "./support.ts";

type Response = Awaited<ReturnType<typeof api>>;
const cashScope = "GET /entities/{id}/cash-view";

function refused(r: Response, label: string, codes = [403]) {
  assert(codes.includes(r.status), `${label}: HTTP ${r.status}`);
  assert(r.body?.status === r.status && r.body.type && r.body.title, `${label}: explicit refusal`);
  assert(!/"(?:data|balance[^"]*|monthly_spend[^"]*|runway[^"]*|token|scopes)"\s*:/i.test(JSON.stringify(r.body)),
    `${label}: no figures or permission in the refusal`);
}

flow("Bright cash view: nobody can grant, open or remove it before the bank opens the account", async () => {
  brightProject();
  const run = uid();
  const [partner, bank, ops] = [await actor("partner"), await actor("cu_admin"), await actor("pynthia_ops")];
  const bright = await business(partner, `E2E Bright Labs Inc. ${run}`);
  const logins: Awaited<ReturnType<typeof brightLogin>>[] = [];
  const sessions: string[] = [];
  const enroll = async (label: string, name: string, role: string) => {
    const id = await person(partner, `E2E ${name} ${run}`);
    const login = await brightLogin(label);
    logins.push(login);
    return { id, login, role, key: "" };
  };
  try {
    const enrolled = await Promise.allSettled([
      enroll("Ana", "Ana Cruz", "administrator"), enroll("Ben", "Ben Lee", "approver"), enroll("Kate", "Kate Hall", "viewer"),
    ]);
    const [ana, ben, kate] = enrolled.map((item) => {
      if (item.status === "rejected") throw item.reason;
      return item.value;
    });
    await addOwner(partner, bright, ana.id, 55);
    await addOwner(partner, bright, ben.id, 35);
    for (const seat of [ana, ben, kate]) {
      const r = await api("POST", `/entities/${bright}/roles`, {
        person_entity_id: seat.id, role: seat.role, auth_user_id: seat.login.user,
      }, { key: partner, headers: { "X-Client-Authorization": `Bearer ${seat.login.bearer}` } });
      assertEq(r.status, 201, "nominate " + seat.role);
      seat.key = await seat.login.bind(partner, bright, seat.id);
      sessions.push(seat.key);
    }
    const apply = await api("POST", "/accounts", { entity_id: bright, account_type: "checking" }, { key: partner });
    assertEq(apply.status, 201, "apply for checking");

    // Everyone who is not an active administrator, staff included.
    const everyone: [string, string][] = [["Ana, still pending", ana.key], ["Ben", ben.key], ["Kate", kate.key],
      ["the partner", partner], ["the bank", bank], ["operations", ops]];
    const grant = { entity_id: bright, party_id: `oak_ventures_${run}`, viewer_id: kate.id, scopes: [cashScope] };
    for (const [who, key] of everyone) {
      refused(await api("POST", "/privacy/connections", grant, { key }), `${who} cannot grant the cash view`);
      refused(await api("GET", `/entities/${bright}/cash-view`, undefined, { key }), `${who} cannot open it`, [403, 404]);
      refused(await api("POST", `/privacy/connections/conn_${crypto.randomUUID()}/revoke`, {}, { key }),
        `${who} cannot remove one`, [403, 404]);
    }
    for (const change of [{ scopes: ["*"] }, { scopes: [cashScope, "GET /accounts/{id}"] }, { viewer_id: ben.id }, { granted_by: ana.id }]) {
      refused(await api("POST", "/privacy/connections", { ...grant, ...change }, { key: partner }), "no wider permission through the partner");
    }

    // Staff can ask who may see the cash. The answer is nobody.
    for (const key of [bank, ops]) {
      const r = await api("GET", `/entities/${bright}/cash-permissions`, undefined, { key });
      assertEq(r.status, 200, "staff read the permissions");
      assertEq(JSON.stringify(r.body), '{"data":[]}', "none on file");
    }
    for (const [who, key] of everyone.slice(0, 4)) {
      refused(await api("GET", `/entities/${bright}/cash-permissions`, undefined, { key }), `${who} cannot read the staff log`, [403, 404]);
    }

    const saved = await core().from("connection").select("id").eq("entity_id", bright);
    assert(!saved.error && saved.data?.length === 0, "no permission was saved");
    const views = await core().from("event").select("id").eq("code", "connection.cash_view.viewed")
      .contains("payload", { entity_id: bright } as Any);
    assert(!views.error && views.data?.length === 0, "no refused request counts as a view");
    const roles = await core().from("entity_role").select("person_entity_id,role,status").eq("entity_id", bright);
    assert(!roles.error && roles.data?.length === 3 && roles.data.every((r: Any) => r.status === "pending"), "no role changed");

    // The bank cannot open the account without an independent identity result,
    // so no administrator becomes active and the rest cannot run.
    const decision = await api("POST", `/account-openings/${apply.body.id}/approve`, { reason: "E2E bright cash view" }, { key: bank });
    assertEq(decision.status, 409, "the bank's approval still waits for independent identity results");
    console.log("BLOCKED: grant, view and removal need an open account. No identity provider is configured.");
  } finally {
    for (const key of sessions) await api("POST", "/client-sessions/current/revoke", {}, { key }).catch(() => null);
    for (const login of logins) await login.close();
  }
});
