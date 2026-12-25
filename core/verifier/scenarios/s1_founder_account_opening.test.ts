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
// Aligned on 2026-12-25 with the identity release, client role activation and
// payee callback (walks/scenario-alignment.md). The changed checks have never
// run. Two things must come from outside this file, and it never supplies
// either: a real provider result for each person and the business, and a real
// telephone call to the payee, filed by a person before the run and named in
// BRIGHT_CALLBACK_REFERENCE.

import { brightLogin } from "./bright_clients.ts";
import {
  Blocked, type Any, addOwner, api, assert, assertEq, business, cast, core, dollars, eventCodes, person, prepareWire,
  rowById, scenario, settledBalance, show, uid,
} from "./support.ts";

const MAPLE = { name: "Maple Parts Co.", country: "US", routing_number: "021000021", account_number: "4401229911" };

scenario("s1", "scenario 1: Bright Labs opens an account, takes its round and pays a new vendor", async (s) => {
  const c = await cast();
  const run = uid();
  let bright = "", ana = "", ben = "", kate = "", disclosedVersion = "";
  let account = "";
  let connection: Any = null;
  let wire38 = "", wire120 = "";
  let release: Any = null;
  /** The first check on each subject, made before the last role was filed. */
  const earlier: Record<string, string> = {};

  const company = `Bright Labs Inc. ${run}`;
  const ratingReason = "Delaware operating company, two founders hold 90%, domestic vendor payments";
  const activity = { funding_round_cents: dollars(750_000), monthly_payroll_cents: dollars(45_000), vendors: "domestic" };
  const limit = dollars(50_000);
  const documents: Any[] = [], receipts: Any[] = [];
  const login: Record<string, Awaited<ReturnType<typeof brightLogin>>> = {};
  const keys: Record<string, string> = {};
  const validTime = (stamp: string) => typeof stamp === "string" && stamp.includes("T") && Number.isFinite(Date.parse(stamp));
  const requireClient = (who: string) => {
    if (!keys[who]) throw new Blocked(`no authenticated ${who} session`);
    return keys[who];
  };
  const denied = (r: Any, label: string) => assert([403, 404].includes(r.status), `${label}: HTTP ${r.status}`);
  const refused = (r: Any, status: number, type: string, label: string) => {
    assertEq(r.status, status, label);
    assertEq(r.body?.type, type, `${label}, stated reason`);
  };
  const verify = async (key: string, subject: string, provider = "alloy") => {
    const r = await api("POST", `/entities/${subject}/verifications`, { provider }, { key });
    assertEq(r.status, 201, "provider verification");
    const row = await rowById("verification", r.body.id);
    assertEq(row?.entity_id, subject, "verified subject");
    assertEq(row.status, "approved", "verified identity");
    assertEq(row.ofac_result, "clear", "clear screening");
    assert(validTime(row.created_at), "missing verification time");
    earlier[subject] ??= row.id;
    return row;
  };
  const requireProvider = (row: Any) => {
    const proof = typeof row.provider_result === "string" ? JSON.parse(row.provider_result) : row.provider_result;
    if (!proof || "simulated" in proof || proof.attested_by || !proof.id) throw new Blocked("real provider receipt required");
    if (!row.screening_reference) throw new Blocked("real screening reference required");
  };
  const document = async (type: string, text: string, extra: Any = {}, receipt?: Any) => {
    const key = c.client;
    const input = { type, subject_ref: bright, attached: receipt ? "checking-agreement.txt" : `${type}-${run}.txt`, content_text: text, ...extra };
    const idem = uid();
    const made = receipt
      ? await api("GET", `/documents/${receipt.document_id}`, undefined, { key })
      : await api("POST", "/documents", input, { key, idem });
    assertEq(made.status, receipt ? 200 : 201, `${type} filing`);
    if (receipt) assertEq(made.body.id, receipt.document_id, "original signed file");
    const { id, created_at } = made.body;
    assert(id && validTime(created_at) && !documents.some((d) => d.id === id), "document reference and time");
    documents.push({ ...input, id, created_at });
    const check = (d: Any) => {
      assertEq(d?.id, id, "document id");
      for (const [k, v] of Object.entries(input)) {
        if (k === "signed_at") assertEq(Date.parse(d[k]), Date.parse(String(v)), "as signed");
        else assertEq(JSON.stringify(d[k]), JSON.stringify(v), `${type} ${k}`);
      }
      assertEq(Date.parse(d.created_at), Date.parse(created_at), "document time");
    };
    check(made.body);
    check(await rowById("onboarding_document", id));
    if (type === "board_resolution" || type === "formation_document") {
      for (const seat of [c.bank, c.analyst]) denied(await api("POST", "/documents", input, { key: seat }), "staff are read-only");
      const replay = await api("POST", "/documents", input, { key, idem });
      assertEq(replay.status, 201, "safe replay");
      check(replay.body);
      const event = await rowById("event", `evt_${id}`);
      assertEq(event?.payload?.content_sha256, made.body.content_sha256, "retained original digest");
      assertEq(event?.resource_id, bright, "audit on Bright");
    }
    for (const reader of [c.client, c.analyst, c.bank]) {
      const read = await api("GET", `/documents?subject_ref=${bright}`, undefined, { key: reader });
      assertEq(read.status, 200, "reopen client file");
      check(read.body.data.find((d: Any) => d.id === id));
    }
    return id;
  };
  const role = async (who: string, name: string, extra: Any = {}, bearer?: string) => {
    const headers = bearer ? { "X-Client-Authorization": `Bearer ${bearer}` } : undefined;
    const r = await api("POST", `/entities/${bright}/roles`, { person_entity_id: who, role: name, ...extra }, { key: c.client, headers });
    assertEq(r.status, 201, `record ${name}`);
    const saved = await rowById("entity_role", r.body.id);
    assertEq(saved?.entity_id, bright, "role belongs to Bright");
    assertEq(saved.person_entity_id, who, "assignee");
    assertEq(saved.role, name, "role");
    return saved;
  };
  const cash = () => api("GET", `/entities/${bright}/cash-view`, undefined, { key: requireClient("Kate") });
  const permissionScope = "GET /entities/{id}/cash-view";
  const grantParty = `oak_ventures_${run}`;
  const openingReason = `The founders report 90% combined ownership and domestic vendor payments. Recommend approval subject to independent identity and screening checks for ${run}.`;
  const recommendation = async (id: string) => {
    const r = await api("POST", `/account-openings/${id}/recommend`, {
      recommendation: "approve", reason: openingReason,
    }, { key: c.analyst });
    assertEq(r.status, 201, "TFE opening recommendation");
    const row = await rowById("account_opening", id);
    assertEq(row?.recommendation_reason, openingReason, "written reason");
    assert(validTime(row.recommended_at) && row.recommended_by, "analyst and time");
    assertEq(row.status, "pending", "still waiting for the bank");
  };
  // The bank releases the identity hold on this application. It names one
  // current provider result and sanctions screen for the business and for
  // each person who owns it or can act on it. Filing an owner or a role after
  // a check makes that check out of date, so everyone is checked again here,
  // once the last role is on file.
  const releaseIdentity = async (stillClosed: (label: string) => Promise<void>) => {
    if (Object.keys(keys).length !== 3) {
      throw new Blocked("needs all three client roles on file with their own logins. Kate's waits for a real provider result on her");
    }
    const subjects = [bright, ana, ben, kate];
    // Stop before asking the provider again when it has never given a real result.
    for (const id of subjects) {
      if (!earlier[id]) throw new Blocked(`needs a first provider result for ${id}`);
      requireProvider(await rowById("verification", earlier[id]));
    }
    const path = `/account-openings/${account}/identity-release`;
    const reason = `Provider results and sanctions screens reviewed for Bright Labs, Ana Cruz, Ben Lee and Kate Hall, ${run}`;
    const attempt = (key: string, ids: string[]) => api("POST", path, { reason, verification_ids: ids }, { key });

    const stale = await attempt(c.bank, subjects.map((id) => earlier[id]));
    refused(stale, 409, "identity_evidence_incomplete", "checks made before the last role was filed");
    assert(/changed after the check/i.test(stale.body.detail), `the refusal does not say the checks are out of date (${show(stale)})`);

    const current: Record<string, string> = {};
    for (const id of subjects) {
      const row = await verify(c.client, id, id === bright ? "middesk" : "alloy");
      requireProvider(row);
      assert(row.id !== earlier[id], "a new check, not the earlier one");
      current[id] = row.id;
    }
    const ids = subjects.map((id) => current[id]);
    for (const [who, key] of [["analyst", c.analyst], ["compliance", c.compliance], ["partner", c.client], ["Ana", requireClient("Ana")]]) {
      denied(await attempt(key, ids), `${who} cannot release the identity hold`);
    }
    refused(await attempt(c.bank, ids.slice(0, 3)), 409, "identity_evidence_incomplete", "Kate's result left out");
    const before = await core().from("identity_release").select("id").eq("opening_id", account);
    assert(!before.error && before.data?.length === 0, "no refused attempt released the hold");

    const made = await attempt(c.bank, ids);
    assertEq(made.status, 201, `bank releases the identity hold (${show(made)})`);
    const row = await rowById("identity_release", made.body.id);
    assertEq(row?.opening_id, account, "release for this application only");
    assertEq(row.entity_id, bright, "release for Bright");
    assertEq(row.reason, reason, "written reason");
    assert(validTime(row.released_at), "release time");
    assertEq((await rowById("api_token", row.released_by))?.actor_type, "cu_admin", "released by the bank");
    assert(row.released_by !== (await rowById("account_opening", account))?.recommended_by, "not by the analyst who recommended");
    const relied = await core().from("identity_release_evidence").select("subject_id,verification_id").eq("release_id", row.id);
    assert(!relied.error && relied.data?.length === subjects.length, "one result per person and the business");
    for (const id of subjects) {
      assertEq(relied.data?.find((e: Any) => e.subject_id === id)?.verification_id, current[id], "the exact current result");
    }
    const event = await rowById("event", `evt_${row.id}`);
    assertEq(event?.code, "account.opening_identity.released", "release event");
    assertEq(event.resource_id, account, "release event on this application");
    const review = await api("GET", `/account-openings/${account}/identity-review`, undefined, { key: c.bank });
    assertEq(review.status, 200, "bank reopens the identity file");
    assertEq(review.body.identity_hold, false, "hold released");
    assertEq(review.body.releases?.find((r: Any) => r.id === row.id)?.stands, true, "release in effect");
    // Releasing the hold is not the decision to open.
    await stillClosed("identity release");
    const waiting = await core().from("entity_role").select("role").eq("entity_id", bright).eq("status", "pending");
    assert(!waiting.error && waiting.data?.length === 3, "client roles wait for the opening");
    s.fact("identityRelease", { id: row.id, released_at: row.released_at });
    return row;
  };
  try {
    await s.step("1", "eligibility: a restricted business type is refused before the application starts", ["ONB-1"], async (x) => {
      await x.check("a money services business is refused at entry", { gap: "G12" }, async () => {
        const r = await api("POST", "/entities", {
          type: "business", name: `Copper Basin Exchange LLC ${run}`, tin: "88-7654321",
          address: "1 Main St, Reno, NV 89501", business_type: "money_services_business",
        }, { key: c.client });
        assert(r.status === 400 && JSON.stringify(r.body).includes("restricted_business_type"), `a restricted type is accepted (${show(r)})`);
        const disclosure = await api("GET", "/account-openings/disclosures", undefined, { key: c.client });
        assertEq(disclosure.status, 200, "pre-application disclosure");
        disclosedVersion = disclosure.body.version;
        assert(disclosedVersion, "checking agreement version");
        assert(/TFE is not a bank/i.test(disclosure.body.statement) && /RiverBank/i.test(disclosure.body.statement), "name the bank and explain TFE");
      });
    });

    await s.step("2", "Bright Labs is created and verified (KYB + OFAC), with the time of the check kept", ["ONB-2", "ONB-4"], async (x) => {
      bright = await business(c.client, `Bright Labs Inc. ${run}`);
      let v: Any = null;
      await x.check("KYB verification is recorded against Bright Labs", {}, async () => {
        v = await verify(c.client, bright, "middesk");
        requireProvider(v);
        s.fact("companyReceipt", true);
        assertEq((await rowById("verification", v.id))?.entity_id, bright, "verification names Bright Labs");
      });
      await x.check("the OFAC result is kept", {}, async () => {
        const row = await rowById("verification", v?.id ?? "");
        requireProvider(row);
        assert(row?.ofac_result && row.ofac_result !== "hit", `OFAC result recorded (${row?.ofac_result})`);
      });
      await x.check("the time of the check is kept", {}, async () => {
        requireProvider(v);
        assert((await rowById("verification", v?.id ?? ""))?.created_at, "time of the check kept");
      });
    });

    await s.step("2b", "the certificate of incorporation is stored and linked to the file", ["ONB-2"], async (x) => {
      await x.check("the formation document is stored against Bright Labs", { gap: "G7" }, async () => {
        await document("formation_document", `Test certificate of incorporation. ${company} is incorporated in Delaware at 251 Little Falls Dr, Wilmington, DE 19808.`);
      });
    });

    await s.step("3", "owners 55% and 35% are recorded, verified and screened", ["ONB-3", "ONB-4"], async (x) => {
      ana = await person(c.client, `Ana Cruz ${run}`);
      ben = await person(c.client, `Ben Lee ${run}`);
      await x.check("both owners are recorded with their shares", {}, async () => {
        await addOwner(c.client, bright, ana, 55);
        await addOwner(c.client, bright, ben, 35);
        const owners = ((await rowById("entity", bright))?.owners ?? []) as { entity_id: string; percent: number }[];
        assertEq(owners.find((o) => o.entity_id === ana)?.percent, 55, "Ana ownership");
        assertEq(owners.find((o) => o.entity_id === ben)?.percent, 35, "Ben ownership");
        assertEq(owners.map((o) => o.percent).sort().join(","), "35,55", "both owners on the business");
      });
      await x.check("each owner is verified and screened clear", {}, async () => {
        const owners = await Promise.all([verify(c.client, ana), verify(c.client, ben)]);
        owners.forEach(requireProvider);
        s.fact("ownerReceipts", true);
      });
    });

    await s.step("3b", "Ana is recorded as the control person", ["ONB-3"], async (x) => {
      await x.check("a control person can be recorded on the business", { gap: "G4" }, async () => {
        await role(ana, "controlling_person", { title: "CEO" });
      });
    });

    await s.step("4", "users and roles: Ana administrator, Ben approver, Kate viewer; the resolution is kept", ["PAY-1", "ONB-8"], async (x) => {
      kate = await person(c.client, `Kate Hall ${run}`);
      for (const [who, name, label] of [[ana, "administrator", "Ana"], [ben, "approver", "Ben"], [kate, "viewer", "Kate"]]) {
        await x.check(`${label} is given the ${name} role`, { gap: "G4" }, async () => {
          // The independent sign-in walk covers Kate even without a receipt.
          // A pending login cannot establish the active viewer's cash-only scope.
          if (who === kate) requireProvider(await verify(c.client, kate));
          login[label] = await brightLogin(label);
          const user = login[label].user;
          assertEq(Object.values(login).filter((l) => l.user === user).length, 1, "unique client identity");
          const assignment = await role(who, name, { auth_user_id: user }, login[label].bearer);
          assertEq(assignment.auth_user_id, user, "bound login");
          assertEq(assignment.status, "pending", "no account access yet");
          keys[label] = await login[label].bind(c.client, bright, who);
          assertEq(new Set(Object.values(keys)).size, Object.keys(keys).length, "distinct clients");
        });
      }
      await x.check("the board resolution behind the roles is stored", { gap: "G7" }, async () => {
        const signature = { signed_by: ana, signed_at: new Date(Date.now() - 60000).toISOString(), signer_ids: [ana, ben] };
        const text = `Test board resolution. ${company} authorizes Ana Cruz and Ben Lee as the two account signers. Signed by Ana Cruz on ${signature.signed_at}.`;
        await document("board_resolution", text, signature);
        for (const invalid of [{ signed_by: ben }, { signed_at: null }, { signer_ids: [ana, kate] }, { signer_ids: [ana, ana] }]) {
          const r = await api("POST", "/documents", {
            type: "board_resolution", attached: "invalid.txt", subject_ref: bright,
            content_text: text, ...signature, ...invalid,
          }, { key: c.client });
          assert([400, 409].includes(r.status), "unrelated or incomplete resolution refused");
        }
      });
    });
    await s.step("5", "Ana grants Oak a cash-view permission; who, what and when are recorded", ["SEC-8"], async (x) => {
      await x.check("the permission is created with its scope", {}, async () => {
        denied(await cash(), "Kate before consent");
        const r = await api("POST", "/privacy/connections", {
          entity_id: bright, party_id: grantParty, viewer_id: kate, scopes: [permissionScope],
        }, { key: requireClient("Ana") });
        assertEq(r.status, 201, "cash permission");
        connection = r.body.data;
        const saved = await rowById("connection", connection.id);
        assertEq(saved?.entity_id, bright, "grant subject");
        assertEq(saved.party_id, grantParty, "Oak only");
        assertEq(saved.viewer_id, kate, "Kate only");
        assertEq(JSON.stringify(saved.scopes), JSON.stringify([permissionScope]), "cash only");
      });
      await x.check("the consent is recorded with its time", {}, async () => {
        x.require(connection?.id, "consent");
        const ev = await rowById("event", `ev_${connection?.id}_consent`);
        assertEq(ev?.code, "connection.consent.granted", "consent event recorded");
        assert(validTime(ev?.created_at), "the consent carries a time");
        s.fact("granted", ev.created_at);
      });
      await x.check("the consent names the person who gave it (Ana)", { gap: "G11" }, async () => {
        x.require(connection?.id, "consent");
        const ev = await rowById("event", `ev_${connection?.id}_consent`);
        assertEq(ev?.payload?.granted_by, ana, "the consent names the company only");
      });
    });

    await s.step("6", "expected activity and a LOW risk rating are recorded with reasons", ["ONB-5", "CDD-1"], async (x) => {
      await x.check("the CDD profile records the LOW rating", {}, async () => {
        const r = await api("POST", "/records/cdd-profiles", {
          id: `cdd_${bright}`, entity_id: bright, risk_tier: "low",
          expected_activity: activity, per_wire_limit_cents: limit,
          reasons: ratingReason,
        }, { key: c.analyst });
        assertEq(r.status, 201, `CDD profile (${show(r)})`);
        assertEq((await rowById("cdd_profile", `cdd_${bright}`))?.risk_tier, "low", "rating recorded");
      });
      await x.check("expected activity is stored", { gap: "G10" }, async () => {
        const saved = await rowById("cdd_profile", `cdd_${bright}`);
        for (const [k, v] of Object.entries(activity)) assertEq(saved?.expected_activity?.[k], v, k);
        assertEq(saved.per_wire_limit_cents, limit, "new account per-wire limit");
        for (const seat of [c.bank, c.analyst]) {
          const r = await api("GET", `/records/cdd-profiles?entity_id=${bright}`, undefined, { key: seat });
          assertEq(r.status, 200, "staff read CDD");
          const latest = r.body.data[0];
          assertEq(latest?.id, saved.id, "correct CDD record");
          assertEq(latest.risk_tier, "low", "staff risk tier");
          assertEq(latest.reasons, ratingReason, "staff rating rationale");
          assertEq(latest.per_wire_limit_cents, limit, "staff per-wire limit");
          for (const [k, v] of Object.entries(activity)) assertEq(latest.expected_activity?.[k], v, k);
        }
        denied(await api("GET", `/records/cdd-profiles?entity_id=${bright}`, undefined, { key: c.client }), "internal rating");
        const profile = { id: saved.id, entity_id: bright, risk_tier: "low", expected_activity: activity, per_wire_limit_cents: limit, reasons: ratingReason };
        denied(await api("POST", "/records/cdd-profiles", { ...profile, risk_tier: "high", per_wire_limit_cents: 1 }, { key: c.client }), "partner cannot rate");
        for (const invalid of [{ reasons: " " }, { per_wire_limit_cents: 0 }, { expected_activity: { ...activity, monthly_payroll_cents: -1 } }]) {
          const r = await api("POST", "/records/cdd-profiles", { ...profile, ...invalid }, { key: c.analyst });
          assertEq(r.status, 400, "incomplete CDD assessment rejected");
        }
        const unchanged = await rowById("cdd_profile", saved.id);
        for (const k of ["risk_tier", "reasons", "per_wire_limit_cents", "updated_at"]) {
          assertEq(unchanged?.[k], saved[k], `refusal preserved ${k}`);
        }
        for (const [k, v] of Object.entries(activity)) assertEq(unchanged.expected_activity?.[k], v, k);
      });
      await x.check("the reasons for the rating are stored", { gap: "G10" }, async () => {
        assertEq((await rowById("cdd_profile", `cdd_${bright}`))?.reasons, ratingReason, "recorded reasons");
      });
    });

    await s.step("7", "Ana signs the account agreement: consent and the delivery are kept with times", ["ONB-9"], async (x) => {
      const path = `/entities/${bright}/account-agreement`;
      let accepted: Any;
      await x.check("the e-sign consent is kept with its time", {}, async () => {
        const key = requireClient("Ana");
        const notice = await api("GET", path, undefined, { key });
        assertEq(notice.status, 200, "open electronic notice");
        assert(notice.body.consent_text && notice.body.access_reference, "readable electronic notice");
        assertEq(notice.body.version, disclosedVersion, "agreement offered at application");
        const e = await api("POST", path, {
          action: "consent", demonstrated_access: true, access_reference: notice.body.access_reference,
        }, { key });
        assertEq(e.status, 200, "Ana consents");
        const consent = await rowById("esign_consent", e.body.consent_id);
        assertEq(consent.entity_ref, bright, "consent for this business");
        assert(validTime(consent.started_at) && validTime(consent.captured_at), "consent time kept");
        assertEq(e.body.person_entity_id, ana, "Ana only");
        assertEq(Date.parse(consent.captured_at), Date.parse(e.body.consented_at), "consent retained");
        accepted = e.body;
        s.fact("consent", accepted.consented_at);
      });
      await x.check("the agreement's delivery is kept with its time", { gap: "G15" }, async () => {
        x.require(accepted?.consent_id, "Ana’s consent");
        const key = requireClient("Ana");
        const r = await api("POST", path, { action: "deliver" }, { key });
        assertEq(r.status, 200, "deliver to Ana");
        const delivered = await rowById("disclosure_delivery", r.body.delivery_id);
        assertEq(delivered?.member_ref, bright, "recipient");
        assertEq(delivered.kind, "account_agreement", "agreement delivered");
        assertEq(delivered.channel, "electronic", "electronic delivery");
        assertEq(delivered.entity_esign_consent_id, accepted.consent_id, "linked to Ana’s consent");
        assert(validTime(delivered.delivered_at), "delivery time");
        assert(Date.parse(delivered.delivered_at) > Date.parse(accepted.consented_at), "after consent");
        s.fact("delivered", delivered.delivered_at);
        const { version, content_text } = r.body;
        assertEq(version, disclosedVersion, "exact disclosed checking version");
        assert(content_text.includes(company) && content_text.includes("RiverBank") &&
          content_text.includes("TFE is not a bank") && content_text.includes("Ana Cruz") &&
          /accept/i.test(content_text) && /checking/i.test(content_text), "checking terms for Ana and Bright");
        const signed = await api("POST", path, { action: "sign", version, content_text }, { key });
        assertEq(signed.status, 200, "Ana signs the delivered agreement");
        const id = await document("signed_agreement", content_text, {
          signed_by: ana, agreement_version: version, signed_at: signed.body.signed_at,
        }, signed.body);
        const proof = await rowById("onboarding_document", id);
        assert(validTime(proof?.signed_at) && Date.parse(proof.signed_at) > Date.parse(delivered.delivered_at), "signature timestamp");
        s.fact("signed", proof.signed_at);
      });
    });

    await s.step("8", "the account application waits for the bank; the TFE analyst cannot open it", ["ONB-6"], async (x) => {
      await x.check("the application is accepted", { gap: "G3" }, async () => {
        const r = await api("POST", "/accounts", {
          entity_id: bright, account_type: "checking",
        }, { key: c.client });
        assertEq(r.status, 201, `account application (${show(r)})`);
        assert(r.body.id, "application id");
        account = String(r.body.id);
        assertEq((await rowById("account_opening", account))?.opening_deposit_cents, null, "unfunded application");
        await recommendation(account);
      });
      await x.check("the account is not open until the bank approves", { gap: "G3" }, async () => {
        x.require(account, "application");
        assertEq((await rowById("account_opening", account))?.status, "pending", "bank decision pending");
        assertEq(await rowById("account", account), null, "opens immediately");
        for (const who of ["Ana", "Ben", "Kate"]) {
          denied(await api("GET", `/accounts/${account}`, undefined, { key: requireClient(who) }), "pre-opening access");
        }
        denied(await cash(), "Kate before opening");
      });
      await x.check("the TFE analyst cannot open it", { gap: "G3" }, async () => {
        x.require(account, "application");
        // Only measurable while the account is still waiting: a 409 on an
        // account that is already open says nothing about who may open it.
        assert((await rowById("account", account))?.status !== "open",
          "the account opened with no approval, so this cannot be measured");
        const r = await api("POST", `/account-openings/${account}/approve`, { reason: "analyst attempted approval" }, { key: c.analyst });
        assert(r.status === 403 || r.status === 404, `the analyst was not refused for lack of authority (${show(r)})`);
      });
    });

    await s.step("9", "the bank's reviewer, a different person, approves; the account opens", ["ONB-6"], async (x) => {
      await x.check("the bank's approval is on the record", { gap: "G3" }, async () => {
        x.require(account, "application");
        x.require((await rowById("account_opening", account))?.recommended_by, "written recommendation");
        const approveOpening = () => api("POST", `/account-openings/${account}/approve`,
          { reason: "Low risk business reviewed by bank" }, { key: c.bank });
        const stillClosed = async (label: string) => {
          assertEq((await rowById("account_opening", account))?.status, "pending", `${label}: still pending`);
          assertEq(await rowById("account", account), null, `${label}: no account`);
        };
        refused(await approveOpening(), 409, "opening_conflict", "no approval before the bank releases the identity hold");
        await stillClosed("approval without a release");
        release = await releaseIdentity(stillClosed);
        const approved = await approveOpening();
        assertEq(approved.status, 200, `bank approval (${show(approved)})`);
        const saved = await rowById("account_opening", account);
        assert(saved?.approved_by && saved.recommended_by && saved.approved_by !== saved.recommended_by && validTime(saved.approved_at), "distinct reviewer and time");
        assertEq((await rowById("api_token", saved.approved_by))?.actor_type, "cu_admin", "bank approval");
        assertEq((await rowById("api_token", saved.recommended_by))?.actor_type, "pynthia_ops", "analyst recommended");
        assertEq(saved.reason, "Low risk business reviewed by bank", "saved decision");
        assert(Date.parse(saved.approved_at) >= Date.parse(release.released_at), "released before approval");
        const codes = await eventCodes(account);
        assert(codes.includes("account.opening.approved"), `no bank approval (events: ${codes.join(", ")})`);
      });
      await x.check("the account is open", {}, async () => {
        const opening = await rowById("account_opening", account);
        x.require(opening?.approved_by, "bank approval");
        x.require(release, "identity release by the bank");
        const a = await rowById("account", account);
        assertEq(a?.status, "open", "account open");
        assertEq(a.entity_id, bright, "Bright is legal owner");
        assertEq((await rowById("account_opening", account))?.entity_name, company, "filed legal name");
        await settledBalance(c.client, account, 0, "no opening funds");
        const roles = await api("GET", `/entities/${bright}/roles`, undefined, { key: c.bank });
        const active = roles.body.data.filter((r: Any) => r.status === "active");
        assertEq(active.length, 4, "control and three roles");
        for (const [who, role] of [[ana, "controlling_person"], [ana, "administrator"], [ben, "approver"], [kate, "viewer"]]) {
          const held = active.find((r: Any) => r.person_entity_id === who && r.role === role);
          assert(held, `missing active ${role}`);
          if (role === "controlling_person") continue;
          // Only this approval turned the nomination on, for the same login.
          const row = await rowById("entity_role", held.id);
          assertEq(row?.activated_by, opening.approved_by, `${role} activated by the bank's approval`);
          assertEq(row.activation_opening_id, account, `${role} activated for this account`);
          assert(validTime(row.activated_at), `${role} activation time`);
          const seat = Object.keys(login).find((k) => login[k].user === row.auth_user_id);
          assertEq(seat, who === ana ? "Ana" : who === ben ? "Ben" : "Kate", `${role} keeps its own login`);
        }
      });
    });

    // A second, empty request gives the console a fresh staff decision.
    const second = await api("POST", "/accounts", { entity_id: bright, account_type: "savings" }, { key: c.client });
    if (second.status === 201 && second.body.status === "pending") s.fact("opening", second.body.id);

    const incoming = async (from: string, amt: number, ref: string) => {
      // Only the receiving bank records the incoming instruction. A client
      // must not be able to credit its own account by asserting a receipt.
      const input = {
        account_id: account, amount_cents: dollars(amt), reference: ref,
        originator: { name: from, country: "US" },
      };
      const route = "/inbound-wires";
      denied(await api("POST", route, input, { key: c.client }), "self-funding denied");
      const posted = await api("POST", route, input, { key: c.bank });
      assertEq(posted.status, 201, "receive incoming wire");
      assert(posted.body.id, "inbound wire id");
      const row = await rowById("inbound_wire", posted.body.id);
      assertEq(row?.reference, ref, "receipt reference");
      assertEq(row.account_id, account, "credit destination");
      assertEq(row.amount_cents, dollars(amt), "wire amount");
      assertEq(row.originator.name, from, "sender");
      return row;
    };

    await s.step("10", "$500,000 from Oak and $250,000 from Pine arrive by wire, are screened and credited", ["ONB-7", "PAY-4"], async (x) => {
      for (const [from, amt] of [["Oak Ventures LP", 500_000], ["Pine Angels LLC", 250_000]] as const) {
        await x.check(`an inbound wire from ${from} is received and credited`, { gap: "G8" }, async () => {
          x.require((await rowById("account", account))?.status === "open", "open account");
          const row = await incoming(from, amt, `${run}-${amt}`);
          assertEq(row.status, "credited", "credited");
          assert(row.transaction_id && validTime(row.credited_at), "ledger reference and credit time");
          receipts.push(row);
          await settledBalance(c.client, account, dollars(amt === 500_000 ? 500_000 : 750_000), from);
        });
      }
      await x.check("the senders are screened and compared with expected activity", { gap: "G8" }, async () => {
        x.require(receipts.length === 2, "both receipts");
        assertEq(receipts.length, 2, "both receipts");
        assert(receipts[0].transaction_id !== receipts[1].transaction_id, "distinct ledger credits");
        for (const row of receipts) {
          assertEq(row.ofac_result, "clear", "sender screened clear");
          assert(row.screening_reference && validTime(row.reviewed_at) && Date.parse(row.reviewed_at) <= Date.parse(row.credited_at), "screened before posting");
          assertEq(row.cdd_profile_id, `cdd_${bright}`, "used this activity profile");
          assertEq(row.activity_result, "within_expectation", "matches round");
          assert(!row.alert_id, "unexpected alert on expected receipt");
        }
        const alerts = await core().from("event").select("id").eq("code", "bsa_alert.created")
          .in("resource_id", receipts.map((r) => `inbound_wire:${r.id}`));
        assert(!alerts.error && alerts.data?.length === 0, "unexpected funding alert or failed read");
      });
    });
    const approve = (id: string, key: string) => api("POST", `/payments/wire/${id}/approve`, {}, { key });
    const confirmAs = (id: string, key: string) => api("POST", `/payments/wire/${id}/confirm`, {}, { key });
    const confirm = (id: string) => confirmAs(id, requireClient("Ana"));
    // Only Ana sends. The partner's token and the other two people cannot.
    const onlyAna = async (id: string) => {
      refused(await confirmAs(id, c.client), 403, "personal_session_required", "partner cannot send");
      refused(await confirmAs(id, requireClient("Ben")), 403, "administrator_required", "the approver cannot send");
      assertEq((await confirmAs(id, requireClient("Kate"))).status, 403, "the viewer cannot send");
    };
    const send = async (id: string, amount: number, expected: number) => {
      if (!id) throw new Blocked("wire was not prepared");
      // The second wire goes to the payee the first one confirmed and paid.
      if (id === wire38) {
        const call = await core().from("beneficiary_callback").select("id").eq("wire_id", id);
        assert(!call.error, "callback read");
        if (!call.data?.length) throw new Blocked("needs step 11b: no real call to Maple Parts is attached to this wire");
      } else if ((await rowById("wire_transfer", wire38))?.status !== "completed") {
        throw new Blocked("needs step 12: Maple Parts has not been confirmed and paid yet");
      }
      refused(await confirm(id), 409, "dual_control_required", "Ana cannot send before Ben approves");
      const ap = await approve(id, requireClient("Ben"));
      assertEq(ap.status, 200, "Ben approves");
      assertEq(ap.body.originator_person, ana, "Ana named as preparer");
      assertEq(ap.body.approver_person, ben, "Ben named as approver");
      const saved = await rowById("payment_approval", `appr_wire_transfer_${id}`);
      assertEq(saved?.prepared_by_person, ana, "Ana prepared");
      assertEq(saved.approved_by_person, ben, "Ben approved");
      assertEq(saved.decided_by_role, "approver", "as the business's approver");
      assert(validTime(saved.approved_at), "approval time");
      if (id === wire38) {
        const callback = await core().from("beneficiary_callback").select("performed_at").eq("wire_id", id).single();
        assert(!callback.error && Date.parse(callback.data?.performed_at) <= Date.parse(saved.approved_at), "confirmation precedes release");
      }
      await onlyAna(id);
      assertEq((await rowById("wire_transfer", id))?.status, "submitted", "no refused attempt sent it");
      const cf = await confirm(id);
      assertEq(cf.status, 200, "Ana confirms");
      assertEq(cf.body.status, "completed", "wire sent");
      const posted = await rowById("wire_transfer", id);
      assertEq(posted?.amount, dollars(amount), "sent amount");
      assertEq(posted.beneficiary.name, MAPLE.name, "paid Maple");
      assertEq(posted.status, "completed", "final status");
      await settledBalance(c.client, account, dollars(expected), "settled after payment");
    };

    await s.step("11", "$38,000 to Maple Parts, under the $50,000 per-wire limit, waits for a second approver", ["PAY-2", "PAY-3"], async (x) => {
      await x.check("it goes straight to the second approver (Bright Labs' own limit covers it)", { gap: "G1" }, async () => {
        x.require((await rowById("account", account))?.status === "open", "open account");
        const prepare = (key: string) => prepareWire(key, account, dollars(38_000), MAPLE, "Prototype parts, invoice MP-1001");
        refused(await prepare(c.client), 403, "personal_session_required", "partner cannot prepare");
        refused(await prepare(requireClient("Ben")), 403, "administrator_required", "the approver cannot prepare");
        assertEq((await prepare(requireClient("Kate"))).status, 403, "the viewer cannot prepare");
        const r = await prepare(requireClient("Ana"));
        assertEq(r.status, 201, "prepare under-limit wire");
        wire38 = r.body.id;
        assertEq(r.body.status, "submitted", "no daily limit hold");
        x.require(wire38, "prepared wire");
        const w = await rowById("wire_transfer", wire38);
        assertEq(w?.prepared_by_person, ana, "prepared by Ana herself");
        assertEq(w.prepared_by_role, "administrator", "as the business's administrator");
        assertEq(w.limit_cents, limit, "Bright limit");
        assertEq(w.beneficiary_screening?.result, "clear", "Maple screened");
        assert(w.beneficiary_screening?.reference, "screening evidence");
      });
      // Preserve the original conditional 50th slot. Releasing this one
      // by exception would be a false pass even if the balance later agrees.
      await x.check("no hold or exception was needed to release the $38,000 wire", { gap: "G1" }, async () => {
        x.require(wire38, "prepared wire");
        const w = await rowById("wire_transfer", wire38);
        assertEq(w?.status, "submitted", "directly submitted");
        const codes = await eventCodes(`wire_transfer:${wire38}`);
        assert(codes.includes("wire_transfer.submitted") && !codes.some((e) => /held|limit_exception/.test(e)), "unexpected hold or exception");
      });
      await x.check("a second approver is required", {}, async () => {
        x.require(wire38, "prepared wire");
        assertEq((await rowById("wire_transfer", wire38))?.dual_control_status, "required", "second approver required");
        assertEq((await confirm(wire38)).status, 409, "premature send refused");
      });
    });

    await s.step("11b", "a callback to the number on file confirms the new payee before release", ["PAY-2"], async (x) => {
      await x.check("a beneficiary callback is recorded", { gap: "G9" }, async () => {
        x.require(wire38, "need $38,000 wire");
        const attach = (reference: string, key: string) =>
          api("POST", `/payments/wire/${wire38}/callback`, { reference }, { key });
        const early = await approve(wire38, requireClient("Ben"));
        assertEq(early.status, 409, "callback must precede second approval");
        assertEq(early.body.type, "callback_required", "callback gate");
        refused(await attach(`never-filed-${run}`, c.analyst), 409, "callback_evidence_not_found", "a reference to no filed call");
        // This test never files a contact or a call. A person verifies Maple's
        // number, rings it and files both before the run. A contact filed here
        // would also replace theirs, since the newest one for a payee counts.
        const evidence = Deno.env.get("BRIGHT_CALLBACK_REFERENCE");
        if (!evidence) {
          throw new Blocked("no real call to Maple Parts: a person must verify its number, call it, file both with operations before the run, then set BRIGHT_CALLBACK_REFERENCE. Each run needs a new call");
        }
        const filed = await core().from("beneficiary_callback").select("*").eq("reference", evidence);
        assert(!filed.error && filed.data?.length === 1, "one filed call under this reference");
        if (/simulat|synthetic|stand-?in|not a real/i.test(`${filed.data![0].evidence_text} ${filed.data![0].performed_by}`)) {
          throw new Blocked("the filed evidence says this was not a real call");
        }
        for (const [who, key] of [["partner", c.client], ["bank", c.bank], ["Ben", requireClient("Ben")]]) {
          denied(await attach(evidence, key), `${who} cannot attach the call`);
        }
        const r = await attach(evidence, c.analyst);
        assertEq(r.status, 201, `record callback (${show(r)})`);
        assertEq(r.body.id, filed.data![0].id, "the call a person filed");
        const call = await rowById("beneficiary_callback", r.body.id);
        assertEq(call?.wire_id, wire38, "callback linkage");
        assertEq(call.reference, evidence, "verified call");
        assertEq(call.outcome, "confirmed", "callback outcome");
        assert(call.performed_by && validTime(call.performed_at), "callback operator and time");
        const contact = await rowById("beneficiary_contact", call.contact_id);
        assertEq(contact?.name, MAPLE.name, "contact on file");
        assert(Date.parse(contact.verified_at) <= Date.parse(call.performed_at), "the number was verified before the call");
        assert(contact.phone && Date.parse(contact.verified_at) < Date.parse((await rowById("wire_transfer", wire38)).created_at), "contact verified before preparation");
        s.fact("callback", { performed_at: call.performed_at, phone_tail: contact.phone.slice(-4) });
      });
    });

    await s.step("11c", "Ana cannot approve her own wire", ["PAY-2"], async (x) => {
      await x.check("self-approval is refused", {}, async () => {
        x.require(wire38, "prepared wire");
        const r = await approve(wire38, requireClient("Ana"));
        assertEq(r.status, 409, "self-approval");
        assertEq(r.body.type, "dual_control_violation", "typed refusal");
        assertEq((await approve(wire38, requireClient("Kate"))).status, 403, "viewer approval");
        refused(await approve(wire38, c.analyst), 403, "personal_approval_required", "analyst cannot play Ben");
        refused(await approve(wire38, c.client), 403, "personal_approval_required", "partner cannot play Ben");
        assertEq((await rowById("wire_transfer", wire38))?.dual_control_status, "required", "still needs Ben");
      });
    });

    await s.step("12", "Ben approves and the wire is sent", ["PAY-2"], async (x) => {
      await x.check("a second person approves and the preparer sends", {}, () => send(wire38, 38_000, 712_000));
    });
    await s.step("13", "$120,000 is over the limit: held and routed to a TFE analyst, and Ana is told", ["PAY-3"], async (x) => {
      await x.check("the wire is held for review, not refused", {}, async () => {
        x.require((await rowById("account", account))?.status === "open", "open account");
        const r = await prepareWire(requireClient("Ana"), account, dollars(120_000), MAPLE, "Production order, invoice MP-1002");
        wire120 = String(r.body.id ?? "");
        assertEq(r.status, 201, `prepare (${show(r)})`);
        assertEq(r.body.status, "in_review", "held");
        assertEq((await rowById("wire_transfer", wire120))?.prepared_by_person, ana, "prepared by Ana herself");
      });
      await x.check("the hold is recorded for Ana's notice", {}, async () => {
        x.require(wire120, "prepared wire");
        const codes = await eventCodes(`wire_transfer:${wire120}`);
        assert(codes.includes("wire_transfer.held"), `events: ${codes.join(", ")}`);
        const mine = await api("GET", `/wire-transfers/${wire120}`, undefined, { key: requireClient("Ana") });
        assertEq(mine.status, 200, "Ana can see the hold");
        assertEq(mine.body.status, "in_review", "visible to Ana");
        assertEq(mine.body.limit_exception?.limit_cents, limit, "exact per-wire limit");
      });
    });

    await s.step("13b", "two client approvals alone cannot send the over-limit wire", ["PAY-3"], async (x) => {
      await x.check("approve-and-send is refused while it is held", {}, async () => {
        x.require(wire120, "need $120,000 wire");
        refused(await approve(wire120, requireClient("Ben")), 409, "review_required", "Ben waits for the bank's decision");
        const cf = await confirm(wire120);
        assert(cf.status === 409 && (await rowById("wire_transfer", wire120))?.status === "in_review", `an over-limit wire went out on client approvals alone (${show(cf)})`);
      });
    });

    await s.step("14-15", "the analyst recommends, the bank approves the exception; approver, limit and reason recorded", ["PAY-3"], async (x) => {
      await x.check("the analyst's recommendation is recorded", {}, async () => {
        x.require(wire120, "need $120,000 wire");
        const invoice = await document("invoice", `Test ${run}. Maple Parts Co. bills ${company} $120,000 for production order MP-1002.`, { wire_id: wire120 });
        const r = await api("POST", `/payments/wire/${wire120}/limit-exception`, {
          document_id: invoice,
          recommendation: "release", reason: "Invoice MP-1002 matches the production order and payment history",
        }, { key: c.analyst });
        assertEq(r.status, 201, `recommendation (${show(r)})`);
        const review = await rowById("event", `evt_${wire120}_limit_exception_reviewed`);
        assertEq(review?.payload?.document_id, invoice, "invoice linked to recommendation");
        assertEq(review.payload.reason, "Invoice MP-1002 matches the production order and payment history", "review reason");
      });
      await x.check("the analyst cannot decide their own recommendation", {}, async () => {
        x.require(wire120, "prepared wire");
        const r = await api("POST", `/payments/wire/${wire120}/limit-exception/decision`,
          { outcome: "approve", reason: "self" }, { key: c.analyst });
        assert([403, 404, 409].includes(r.status), `the analyst decided (${show(r)})`);
      });
      await x.check("the bank approves; approver, limit and reason are kept", {}, async () => {
        x.require(wire120, "prepared wire");
        const b = await api("POST", `/payments/wire/${wire120}/limit-exception/decision`,
          { outcome: "approve", reason: "Exception approved by the bank" }, { key: c.bank });
        assertEq(b.status, 200, `bank decision (${show(b)})`);
        const ex = b.body.limit_exception as Any;
        assert(ex?.decided_by && ex?.recommended_by && ex.decided_by !== ex.recommended_by, "independent bank approval");
        assertEq(ex.limit_cents, limit, "exception size");
        assertEq(ex.reason, "Exception approved by the bank", "bank decision");
        s.fact("reviewer", ex.decided_by);
        s.fact("analyst", ex.recommended_by);
        const saved = await rowById("event", `evt_${wire120}_limit_exception_decided`);
        for (const k of ["reason", "decided_by", "recommended_by", "limit_cents"]) {
          assertEq(saved?.payload?.[k], ex[k], `saved exception ${k}`);
        }
      });
      await x.check("the wire returns to the client's two-approver path", {}, async () => {
        x.require(wire120, "prepared wire");
        const w = await rowById("wire_transfer", wire120);
        assertEq(w?.status, "submitted", "submitted");
        assertEq(w?.dual_control_status, "required", "second approver still required");
      });
    });

    await s.step("15b", "after the exception, Ben approves and Ana sends the $120,000 wire", ["PAY-2", "PAY-3"], async (x) => {
      await x.check("a second person approves and the preparer sends", {}, async () => {
        x.require(s.passed("14-15"), "bank exception required");
        assertEq((await confirm(wire120)).status, 409, "bank alone cannot release funds");
        await send(wire120, 120_000, 592_000);
      });
    });
    const view = async () => {
      const read = await cash();
      assertEq(read.status, 200, "Kate cash view");
      assertEq(Object.keys(read.body).sort().join(","), "balance_cents,monthly_spend_cents,runway_months", "cash fields only");
      assertEq(read.body.balance_cents, dollars(592_000), "balance");
      assertEq(read.body.monthly_spend_cents, dollars(158_000), "spend");
      assert(Number.isFinite(read.body.runway_months) && Math.abs(read.body.runway_months - 592 / 158) < 0.01, "runway");
    };
    const views = async (count: number) => {
      if (!connection?.id) throw new Blocked("no permission");
      const events = await core().from("event").select("id, payload, created_at").eq("resource_id", connection.id)
        .eq("code", "connection.cash_view.viewed").order("created_at");
      assert(!events.error && events.data?.length === count, `need ${count} distinct successful cash reads`);
      for (const e of events.data ?? []) {
        assertEq(e.payload.viewer_id, kate, "Kate opened the view");
        assertEq(e.payload.entity_id, bright, "Bright only");
        assert(validTime(e.created_at), "view timestamp");
      }
      s.fact("views", (events.data ?? []).map((e) => e.created_at));
    };
    await s.step("17", "Kate sees only the permitted cash view; payments are outside it and she cannot move money", ["SEC-8"], async (x) => {
      await x.check("the cash view inside the permission works", {}, async () => {
        await view();
        await view();
      });
      await x.check("the viewer cannot start a payment", {}, async () => {
        const r = await prepareWire(requireClient("Kate"), account, dollars(1_000), MAPLE, "viewer tries to pay");
        assertEq(r.status, 403, "viewer cannot prepare");
      });
      await x.check("the viewer cannot read outside the cash view", {}, async () => {
        for (const path of [`/entities/${bright}`, `/accounts/${account}`, `/wire-transfers/${wire38}`, `/wire-transfers?account_id=${account}`]) {
          const r = await api("GET", path, undefined, { key: requireClient("Kate") });
          assertEq(r.status, 403, "viewer has cash scope only");
        }
      });
    });
    await s.step("17b", "each time Kate opens the view is logged", ["SEC-8"], async (x) => {
      await x.check("views through a permission are logged", { gap: "G11" }, () => views(2));
    });
    await s.step("5b", "Ana removes the permission; Kate loses access at once", ["SEC-8"], async (x) => {
      const revoke = (seat: string) => api("POST", `/privacy/connections/${connection.id}/revoke`, {}, { key: requireClient(seat) });
      const working = await x.check("a fresh permission works before it is removed", {}, async () => {
        x.require(connection?.id, "permission");
        denied(await revoke("Kate"), "viewer cannot revoke Ana's consent");
        await view();
      });
      const removed = await x.check("the client can revoke the permission", { gap: "G11" }, async () => {
        x.require(connection?.id, "permission");
        const r = await revoke("Ana");
        assertEq(r.status, 200, "revoke");
        const saved = await rowById("connection", connection.id);
        assertEq(saved?.revoked_by, ana, "revoker");
        assert(validTime(saved.revoked_at), "revocation time");
        s.fact("revoked", saved.revoked_at);
      });
      await x.check("access ends with the permission", { gap: "G11" }, async () => {
        x.require(working && removed, "need a live permission revoked by Ana");
        const r = await cash();
        assertEq(r.status, 403, "same authenticated viewer loses access");
        await views(3);
        const all = await core().from("connection").select("id").eq("entity_id", bright);
        assert(!all.error && all.data?.length === 1 && all.data[0].id === connection.id, "only the original permission exists");
      });
    });
    await s.step("end", "end state: Bright Labs $592,000, Maple Parts $158,000 over two wires, nothing left open", ["PAY-2"], async (x) => {
      await x.check("balances and wires add up", {}, async () => {
        x.require(s.passed("12") && s.passed("15b"), "need both approved outgoing wires");
        await settledBalance(c.client, account, dollars(592_000), "Bright Labs balance");
        const wires = await core().from("wire_transfer").select("id,amount,status,beneficiary").contains("originator", { account_id: account });
        assert(!wires.error && wires.data?.length === 2, "exactly two outgoing wires");
        let total = 0;
        for (const w of wires.data ?? []) {
          assert([wire38, wire120].includes(w.id) && w.status === "completed" && w.beneficiary.name === MAPLE.name, "only completed Maple wires");
          total += Number(w.amount);
        }
        assertEq(total, dollars(158_000), "paid Maple");
        // Separate what-if after reconciliation. Hold without credit, then
        // return the test receipt and resolve the linked investigation.
        const excess = await incoming("Pine Angels LLC", 750_001, `${run}-over`);
        assertEq(excess.status, "in_review", "excess held");
        assert(!excess.transaction_id && excess.alert_id, "no posted funds, linked alert required");
        const alert = await rowById("bsa_alert", excess.alert_id);
        const source = await rowById("event", alert?.event_id);
        assertEq(source?.resource_id, `inbound_wire:${excess.id}`, "alert identifies excess receipt");
        await settledBalance(c.client, account, dollars(592_000), "held funds unavailable");
        const returned = await api("POST", `/inbound-wires/${excess.id}/return`, { reason: "Test amount exceeds funding round" }, { key: c.bank });
        assertEq(returned.status, 200, "return excess receipt");
        const closed = await api("POST", `/bsa/alerts/${alert.id}/triage`, { outcome: "resolved", note: "Demo excess returned by bank" }, { key: c.compliance });
        assertEq(closed.status, 200, "resolve demo alert");
        assertEq((await rowById("inbound_wire", excess.id))?.status, "returned", "excess returned");
        assertEq((await rowById("bsa_alert", alert.id))?.status, "closed", "alert closed");
        await settledBalance(c.client, account, dollars(592_000), "returned funds never credited");
      });
    });
    // An actual request by Ana, above the new limit, for the console's
    // independent decline. Do not copy client credentials into console facts.
    if (account && keys.Ana) {
      const held = await prepareWire(keys.Ana, account, dollars(60_000), MAPLE, "Test invoice MP-1003, decline in staff console");
      if (held.status === 201 && held.body.status === "in_review") s.fact("walkWire", held.body.id);
    }
  } finally {
    for (const [k, v] of Object.entries({
      run, bright, ana, ben, kate, account, wire38, wire120, connection: connection?.id ?? null,
      documents, receipts: receipts.map(({ id, reviewed_at }) => ({ id, reviewed_at })), ratingReason, openingReason,
    })) s.fact(k, v);
    const cleanup = await Promise.allSettled(Object.entries(login).map(async ([seat, user]) => {
      try {
        if (keys[seat]) {
          const ended = await api("POST", "/client-sessions/current/revoke", {}, { key: keys[seat] });
          assert([200, 204].includes(ended.status), `end ${seat} session`);
        }
      } finally {
        await user.close();
      }
    }));
    assert(cleanup.every((r) => r.status === "fulfilled"), "client session cleanup failed");
  }
});
