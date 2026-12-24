// Scenario 1: startup founder account opening and payments (Bright Labs).
//
// Source: "Built-out scenarios 3_11.29.2026_Nichol and Steff.docx", scenario 1,
// and the RiverBank card's scenario page in Notion (TFE tracker). Controls are
// the IDs of Steff's framework v0.6 (2026-12-07). Amounts are the story's
// examples. Each step is one numbered step of the story, scored check by check
// (see support.ts); a check that fails names its gap in README.md's ledger.
//
// Cast: Ana Cruz (CEO, 55%), Ben Lee (CTO, 35%), Kate Hall (Oak Ventures,
// read-only viewer), Maple Parts Co. (new payee), Oak Ventures and Pine Angels
// (investors who wire the round). The story's 10% holder is unnamed.
//
// Not measured here: Win's answers (step 16) are the app's AI layer, and
// framework v0.6 keeps Win and investor sharing off in the pilot. Step 17
// still checks what the core owns under them: the viewer's data boundary.
//
// Stand-ins, each labelled on its check:
//   - the round is deposited at opening (G8: no inbound wire yet);
//   - Ben is played by a TFE analyst token (G4: no client users yet);
//   - the $38,000 wire is released through the limit exception when the fixed
//     $25,000 limit holds it (G1), so steps 11c-12 still measure dual control.
import {
  type Any, addOwner, api, assert, assertEq, business, cast, core, dollars, eventCodes, person, prepareWire,
  releaseHeld, rowById, scenario, settledBalance, show, uid, verify,
} from "./support.ts";

const MAPLE = { name: "Maple Parts Co.", country: "US", routing_number: "021000021", account_number: "4401229911" };

scenario("s1", "scenario 1: Bright Labs opens an account, takes its round and pays a new vendor", async (s) => {
  const c = await cast();
  const run = uid();
  let bright = "", ana = "", ben = "", kate = "";
  let account = "";
  let connection: Any = null;
  let wire38 = "", wire120 = "";

  await s.step("1", "eligibility: a restricted business type is refused before the application starts", ["ONB-1"], async (x) => {
    await x.check("a money services business is refused at entry", { gap: "G12" }, async () => {
      const r = await api("POST", "/entities", {
        type: "business", name: `Copper Basin Exchange LLC ${run}`, tin: "88-7654321",
        address: "1 Main St, Reno, NV 89501", business_type: "money_services_business",
      }, { key: c.client });
      assert(r.status >= 400 && r.status < 500, `a restricted type is accepted (${show(r)})`);
    });
  });

  await s.step("2", "Bright Labs is created and verified (KYB + OFAC), with the time of the check kept", ["ONB-2", "ONB-4"], async (x) => {
    bright = await business(c.client, `Bright Labs Inc. ${run}`);
    let v: Any = null;
    await x.check("KYB verification is recorded against Bright Labs", {}, async () => {
      v = await verify(c.client, bright, "middesk");
      assertEq((await rowById("verification", v.id))?.entity_id, bright, "verification names Bright Labs");
    });
    await x.check("the OFAC result is kept", {}, async () => {
      const row = await rowById("verification", v?.id ?? "");
      assert(row?.ofac_result && row.ofac_result !== "hit", `OFAC result recorded (${row?.ofac_result})`);
    });
    await x.check("the time of the check is kept", {}, async () => {
      assert((await rowById("verification", v?.id ?? ""))?.created_at, "time of the check kept");
    });
  });

  await s.step("2b", "the certificate of incorporation is stored and linked to the file", ["ONB-2"], async (x) => {
    await x.check("the formation document is stored against Bright Labs", { gap: "G7" }, async () => {
      const r = await api("POST", "/documents", {
        type: "formation_document", subject_ref: bright, attached: "certificate-of-incorporation.pdf",
      }, { key: c.client });
      assertEq(r.status, 201, `document store (${show(r)})`);
    });
  });

  await s.step("3", "owners 55% and 35% are recorded, verified and screened", ["ONB-3", "ONB-4"], async (x) => {
    ana = await person(c.client, `Ana Cruz ${run}`);
    ben = await person(c.client, `Ben Lee ${run}`);
    await x.check("both owners are recorded with their shares", {}, async () => {
      await addOwner(c.client, bright, ana, 55);
      await addOwner(c.client, bright, ben, 35);
      const owners = ((await rowById("entity", bright))?.owners ?? []) as { percent: number }[];
      assertEq(owners.map((o) => o.percent).sort().join(","), "35,55", "both owners on the business");
    });
    await x.check("each owner is verified and screened clear", {}, async () => {
      for (const p of [ana, ben]) assert((await verify(c.client, p)).ofac_result !== "hit", `owner ${p} screened`);
    });
  });

  await s.step("3b", "Ana is recorded as the control person", ["ONB-3"], async (x) => {
    await x.check("a control person can be recorded on the business", { gap: "G4" }, async () => {
      const r = await api("POST", `/entities/${bright}/roles`, {
        person_entity_id: ana, role: "controlling_person", title: "CEO",
      }, { key: c.client });
      assertEq(r.status, 201, `control person (${show(r)})`);
    });
  });

  await s.step("4", "users and roles: Ana administrator, Ben approver, Kate viewer; the resolution is kept", ["PAY-1", "ONB-8"], async (x) => {
    kate = await person(c.client, `Kate Hall ${run}`);
    for (const [who, role, label] of [[ana, "administrator", "Ana"], [ben, "approver", "Ben"], [kate, "viewer", "Kate"]]) {
      await x.check(`${label} is given the ${role} role`, { gap: "G4" }, async () => {
        const r = await api("POST", `/entities/${bright}/roles`, { person_entity_id: who, role }, { key: c.client });
        assertEq(r.status, 201, `client user role (${show(r)})`);
      });
    }
    await x.check("the board resolution behind the roles is stored", { gap: "G7" }, async () => {
      const r = await api("POST", "/documents", {
        type: "board_resolution", subject_ref: bright, attached: "board-resolution-signers.pdf",
      }, { key: c.client });
      assertEq(r.status, 201, `document store (${show(r)})`);
    });
  });

  await s.step("5", "Ana grants Oak a cash-view permission; who, what and when are recorded", ["SEC-8"], async (x) => {
    await x.check("the permission is created with its scope", {}, async () => {
      const r = await api("POST", "/privacy/connections", {
        entity_id: bright, party_id: `oak_ventures_${run}`, scopes: ["GET /accounts/{id}"],
      }, { key: c.client });
      assertEq(r.status, 201, `connection (${show(r)})`);
      connection = r.body.data;
      assert(await rowById("connection", String(connection.id)), "the permission is on record");
    });
    await x.check("the consent is recorded with its time", {}, async () => {
      const ev = await rowById("event", `ev_${connection?.id}_consent`);
      assertEq(ev?.code, "connection.consent.granted", "consent event recorded");
      assert(ev?.created_at, "the consent carries a time");
    });
    await x.check("the consent names the person who gave it (Ana)", { gap: "G11" }, async () => {
      const ev = await rowById("event", `ev_${connection?.id}_consent`);
      assert(ev?.payload?.granted_by, "the consent names the company only");
    });
  });

  await s.step("6", "expected activity and a LOW risk rating are recorded with reasons", ["ONB-5", "CDD-1"], async (x) => {
    await x.check("the CDD profile records the LOW rating", {}, async () => {
      const r = await api("POST", "/records/cdd-profiles", {
        id: `cdd_${bright}`, entity_id: bright, risk_tier: "low",
        expected_activity: "$750,000 seed round; ~$45,000/month payroll; domestic vendor payments",
        reasons: "Delaware operating company, two verified US founders, domestic activity only",
      }, { key: c.analyst });
      assertEq(r.status, 201, `CDD profile (${show(r)})`);
      assertEq((await rowById("cdd_profile", `cdd_${bright}`))?.risk_tier, "low", "rating recorded");
    });
    await x.check("expected activity is stored", { gap: "G10" }, async () => {
      assert((await rowById("cdd_profile", `cdd_${bright}`))?.expected_activity, "not stored");
    });
    await x.check("the reasons for the rating are stored", { gap: "G10" }, async () => {
      assert((await rowById("cdd_profile", `cdd_${bright}`))?.reasons, "not stored");
    });
  });

  await s.step("7", "Ana signs the account agreement: consent and the delivery are kept with times", ["ONB-9"], async (x) => {
    // E-sign consent is an internal route: TFE operations records the consent
    // the client gave in the app (a partner token gets a 404 there).
    await x.check("the e-sign consent is kept with its time", {}, async () => {
      const e = await api("POST", "/privacy/esign-consents", { entity_ref: bright, demonstrated_access: true }, { key: c.analyst });
      assertEq(e.status, 201, `e-sign consent (${show(e)})`);
      assert((await rowById("esign_consent", `esign_${bright}`))?.started_at, "consent time kept");
    });
    await x.check("the agreement's delivery is kept with its time", { gap: "G15" }, async () => {
      const r = await api("POST", "/deposits/disclosures/deliver", {
        member_ref: bright, kind: "account_agreement", channel: "electronic",
        esign_consent_id: `esign_${bright}`, delivered: true,
      }, { key: c.analyst });
      assert(r.status === 200 || r.status === 201, `delivery (${show(r)})`);
    });
  });

  await s.step("8", "the account application waits for the bank; the TFE analyst cannot open it", ["ONB-6"], async (x) => {
    await x.check("the application is accepted", { standIn: "the $750,000 round is deposited at opening (G8)" }, async () => {
      const r = await api("POST", "/accounts", {
        entity_id: bright, account_type: "checking", opening_deposit_cents: dollars(750_000),
      }, { key: c.client });
      assertEq(r.status, 201, `account application (${show(r)})`);
      account = String(r.body.id);
    });
    await x.check("the account is not open until the bank approves", { gap: "G3" }, async () => {
      assertEq((await rowById("account_opening", account))?.status, "pending", "bank decision pending");
      assertEq(await rowById("account", account), null, "opens immediately");
    });
    await x.check("the TFE analyst cannot open it", { gap: "G3" }, async () => {
      // Only measurable while the account is still waiting: a 409 on an
      // account that is already open says nothing about who may open it.
      assert((await rowById("account", account))?.status !== "open",
        "the account opened with no approval, so this cannot be measured");
      const r = await api("POST", `/account-openings/${account}/approve`, { reason: "analyst attempted approval" }, { key: c.analyst });
      assert(r.status === 403 || r.status === 404, `the analyst was not refused for lack of authority (${show(r)})`);
    });
  });

  await s.step("9", "the bank's reviewer, a different person, approves; the account opens", ["ONB-6"], async (x) => {
    x.require(account, "an account application");
    await x.check("the bank's approval is on the record", { gap: "G3" }, async () => {
      const approved = await api("POST", `/account-openings/${account}/approve`,
        { reason: "Low risk business reviewed by bank" }, { key: c.bank });
      assertEq(approved.status, 200, `bank approval (${show(approved)})`);
      const codes = await eventCodes(account);
      assert(codes.includes("account.opening.approved"), `no bank approval (events: ${codes.join(", ")})`);
    });
    await x.check("the account is open", {}, async () => {
      assertEq((await rowById("account", account))?.status, "open", "account open");
    });
  });

  await s.step("10", "$500,000 from Oak and $250,000 from Pine arrive by wire, are screened and credited", ["ONB-7", "PAY-4"], async (x) => {
    for (const [from, amt] of [["Oak Ventures LP", 500_000], ["Pine Angels LLC", 250_000]] as const) {
      await x.check(`an inbound wire from ${from} is received and credited`, { gap: "G8" }, async () => {
        const r = await api("POST", "/sandbox/simulate/wire/receive", {
          account_id: account, amount_cents: dollars(amt), originator: { name: from, country: "US" },
        }, { key: c.client });
        assertEq(r.status, 201, `inbound wire (${show(r)})`);
      });
    }
    await x.check("the senders are screened and compared with expected activity", { gap: "G8" }, async () => {
      const codes = await eventCodes(`account:${account}`);
      assert(codes.some((e) => e.includes("inbound")), `no inbound screening (events: ${codes.join(", ") || "none"})`);
    });
  });

  await s.step("11", "$38,000 to Maple Parts, under the $50,000 per-wire limit, waits for a second approver", ["PAY-2", "PAY-3"], async (x) => {
    x.require(account, "an account");
    const r = await prepareWire(c.client, account, dollars(38_000), MAPLE, "Prototype parts, invoice MP-1001");
    assertEq(r.status, 201, `prepare (${show(r)})`);
    wire38 = String(r.body.id);
    await x.check("it goes straight to the second approver (Bright Labs' own limit covers it)", { gap: "G1" }, async () => {
      assertEq(r.body.status, "submitted", "held by the fixed $25,000 daily limit");
    });
    if (r.body.status === "in_review") {
      await x.check("held wire released through the limit exception", {
        standIn: "the fixed $25,000 limit held it (G1); released so steps 11c-12 can measure dual control",
      }, async () => {
        await releaseHeld(c, wire38);
      });
    }
    await x.check("a second approver is required", {}, async () => {
      assertEq((await rowById("wire_transfer", wire38))?.dual_control_status, "required", "second approver required");
    });
  });

  await s.step("11b", "a callback to the number on file confirms the new payee before release", ["PAY-2"], async (x) => {
    await x.check("a beneficiary callback is recorded", { gap: "G9" }, async () => {
      const codes = await eventCodes(`wire_transfer:${wire38}`);
      assert(codes.some((e) => e.includes("callback")), `no callback (events: ${codes.join(", ") || "none"})`);
    });
  });

  await s.step("11c", "Ana cannot approve her own wire", ["PAY-2"], async (x) => {
    x.require(wire38, "the $38,000 wire");
    await x.check("self-approval is refused", {}, async () => {
      const r = await api("POST", `/payments/wire/${wire38}/approve`, {}, { key: c.client });
      assertEq(r.status, 409, `self-approval (${show(r)})`);
      assertEq(r.body.type, "dual_control_violation", "typed refusal");
    });
  });

  await s.step("12", "Ben approves and the wire is sent", ["PAY-2"], async (x) => {
    x.require(wire38, "the $38,000 wire");
    await x.check("a second person approves and the preparer sends", { standIn: "a TFE analyst token plays Ben (G4)" }, async () => {
      const ap = await api("POST", `/payments/wire/${wire38}/approve`, {}, { key: c.analyst });
      assertEq(ap.status, 200, `second approval (${show(ap)})`);
      const cf = await api("POST", `/payments/wire/${wire38}/confirm`, {}, { key: c.client });
      assertEq(cf.status, 200, `send (${show(cf)})`);
      assertEq(cf.body.status, "completed", "wire sent");
    });
  });

  await s.step("13", "$120,000 is over the limit: held and routed to a TFE analyst, and Ana is told", ["PAY-3"], async (x) => {
    x.require(account, "an account");
    const r = await prepareWire(c.client, account, dollars(120_000), MAPLE, "Production order, invoice MP-1002");
    wire120 = String(r.body.id ?? "");
    await x.check("the wire is held for review, not refused", {}, async () => {
      assertEq(r.status, 201, `prepare (${show(r)})`);
      assertEq(r.body.status, "in_review", "held");
    });
    await x.check("the hold is recorded for Ana's notice", {}, async () => {
      const codes = await eventCodes(`wire_transfer:${wire120}`);
      assert(codes.includes("wire_transfer.held"), `events: ${codes.join(", ")}`);
    });
  });

  await s.step("13b", "two client approvals alone cannot send the over-limit wire", ["PAY-3"], async (x) => {
    x.require(wire120, "the $120,000 wire");
    await x.check("approve-and-send is refused while it is held", {}, async () => {
      await api("POST", `/payments/wire/${wire120}/approve`, {}, { key: c.analyst });
      const cf = await api("POST", `/payments/wire/${wire120}/confirm`, {}, { key: c.client });
      assert(cf.status >= 400, `an over-limit wire went out on client approvals alone (${show(cf)})`);
    });
  });

  await s.step("14-15", "the analyst recommends, the bank approves the exception; approver, limit and reason recorded", ["PAY-3"], async (x) => {
    x.require(wire120, "the $120,000 wire");
    await x.check("the analyst's recommendation is recorded", {}, async () => {
      const r = await api("POST", `/payments/wire/${wire120}/limit-exception`, {
        recommendation: "release", reason: "Invoice MP-1002 matches the production order and payment history",
      }, { key: c.analyst });
      assertEq(r.status, 201, `recommendation (${show(r)})`);
    });
    await x.check("the analyst cannot decide their own recommendation", {}, async () => {
      const r = await api("POST", `/payments/wire/${wire120}/limit-exception/decision`,
        { outcome: "approve", reason: "self" }, { key: c.analyst });
      assert(r.status >= 400, `the analyst decided (${show(r)})`);
    });
    await x.check("the bank approves; approver, limit and reason are kept", {}, async () => {
      const b = await api("POST", `/payments/wire/${wire120}/limit-exception/decision`,
        { outcome: "approve", reason: "Exception approved by the bank" }, { key: c.bank });
      assertEq(b.status, 200, `bank decision (${show(b)})`);
      const ex = b.body.limit_exception as Any;
      assert(ex?.decided_by && ex?.recommended_by && ex?.limit_cents && ex?.reason, `kept (${show(b)})`);
    });
    await x.check("the wire returns to the client's two-approver path", {}, async () => {
      const w = await rowById("wire_transfer", wire120);
      assertEq(w?.status, "submitted", "submitted");
      assertEq(w?.dual_control_status, "required", "second approver still required");
    });
  });

  await s.step("15b", "after the exception, Ben approves and Ana sends the $120,000 wire", ["PAY-2", "PAY-3"], async (x) => {
    x.need("14-15");
    await x.check("a second person approves and the preparer sends", { standIn: "a TFE analyst token plays Ben (G4)" }, async () => {
      const ap = await api("POST", `/payments/wire/${wire120}/approve`, {}, { key: c.analyst });
      assertEq(ap.status, 200, `second approval (${show(ap)})`);
      const cf = await api("POST", `/payments/wire/${wire120}/confirm`, {}, { key: c.client });
      assertEq(cf.status, 200, `send (${show(cf)})`);
      assertEq(cf.body.status, "completed", "wire sent");
    });
  });

  // A scope violation revokes a permission token at once (privacy.ts), so
  // every check that tries something outside the scope uses a fresh one;
  // otherwise later checks would pass against a dead token.
  const viewer = async (): Promise<{ id: string; token: string }> => {
    const r = await api("POST", "/privacy/connections", {
      entity_id: bright, party_id: `oak_ventures_${run}`, scopes: ["GET /accounts/{id}"],
    }, { key: c.client });
    assertEq(r.status, 201, `connection (${show(r)})`);
    return { id: String(r.body.data.id), token: String(r.body.data.token) };
  };

  await s.step("17", "Kate sees only the permitted cash view; payments are outside it and she cannot move money", ["SEC-8"], async (x) => {
    x.require(account, "an account");
    x.require(connection?.token, "the cash-view permission");
    await x.check("the cash view inside the permission works", {}, async () => {
      const r = await api("GET", `/accounts/${account}`, undefined, { key: connection.token });
      assertEq(r.status, 200, `cash view (${show(r)})`);
    });
    await x.check("the viewer cannot start a payment", {}, async () => {
      const v = await viewer();
      const r = await prepareWire(v.token, account, dollars(1_000), MAPLE, "viewer tries to pay");
      assertEq(r.status, 403, `the viewer was not refused by scope (${show(r)})`);
    });
    await x.check("the viewer cannot read outside the cash view", {}, async () => {
      const v = await viewer();
      const r = await api("GET", `/entities/${bright}`, undefined, { key: v.token });
      assertEq(r.status, 403, `the viewer was not refused by scope (${show(r)})`);
    });
  });

  await s.step("17b", "each time Kate opens the view is logged", ["SEC-8"], async (x) => {
    await x.check("views through a permission are logged", { gap: "G11" }, async () => {
      const r = await core().from("event").select("code").eq("resource_id", String(connection?.id ?? "")).like("code", "%view%");
      assert((r.data ?? []).length > 0, "not logged");
    });
  });

  await s.step("5b", "Ana removes the permission; Kate loses access at once", ["SEC-8"], async (x) => {
    x.require(account, "an account");
    let v: { id: string; token: string } | null = null;
    await x.check("a fresh permission works before it is removed", {}, async () => {
      v = await viewer();
      const r = await api("GET", `/accounts/${account}`, undefined, { key: v.token });
      assertEq(r.status, 200, `cash view (${show(r)})`);
    });
    x.require(v, "a working permission");
    await x.check("the client can revoke the permission", { gap: "G11" }, async () => {
      const r = await api("POST", `/privacy/connections/${v!.id}/revoke`, {}, { key: c.client });
      assertEq(r.status, 200, `revoke (${show(r)})`);
    });
    await x.check("access ends with the permission", { gap: "G11" }, async () => {
      const r = await api("GET", `/accounts/${account}`, undefined, { key: v!.token });
      assert(r.status === 401 || r.status === 403, `the viewer still has access (${show(r)})`);
    });
  });

  await s.step("end", "end state: Bright Labs $592,000, Maple Parts $158,000 over two wires, nothing left open", ["PAY-2"], async (x) => {
    x.need("12", "15b");
    await x.check("balances and wires add up", {}, async () => {
      await settledBalance(c.client, account, dollars(592_000), "Bright Labs balance");
      const w = await core().from("wire_transfer").select("amount, status").contains("originator", { account_id: account });
      const sent = (w.data ?? []).filter((r: Any) => r.status === "completed");
      assertEq(sent.reduce((t: number, r: Any) => t + Number(r.amount), 0), dollars(158_000), "Maple Parts received $158,000");
      assertEq((w.data ?? []).filter((r: Any) => ["submitted", "in_review"].includes(r.status)).length, 0, "no wire left open");
    });
  });
  for (const [k, v] of Object.entries({ run, bright, ana, ben, kate, account, wire38, wire120, connection: connection?.id ?? null })) s.fact(k, v);
});
