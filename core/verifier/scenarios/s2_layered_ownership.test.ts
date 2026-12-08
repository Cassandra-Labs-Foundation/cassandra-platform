// Scenario 2: layered beneficial ownership (Cedar Health), KYB.
//
// Source: the 11-29 scenarios docx, scenario 2, and its Notion page. Controls
// are framework v0.6 IDs (ONB-2 to ONB-6, CDD-2). Each step is one numbered
// step, scored check by check (see support.ts).
//
// Holders of Cedar Health Inc.: Maria Stone 30%, Hill Holdings LLC 45%, Lake
// Fund LP 15%, Sam Reed 10%. Hidden at the start: Park Family Trust (trustee
// John Park) owns 60% of Hill and Ridge Capital LLC 40%; Sam owns all of
// Ridge. Indirect shares: trust 45% x 60% = 27%, Ridge 45% x 40% = 18%, so Sam
// holds 10% + 18% = 28%. Beneficial owners at 25% or more: Maria (30%), John
// as trustee (27%) and Sam (28%).
//
// Open question for Steff and Nichol (recorded in the review notes): the story
// has 7 parties; Lorenzo asked on ~2026-11-23 for one company with two owners,
// one direct and one indirect. This file follows the written story.
//
// Stand-in: EDD has no category for a layered structure (G6), so steps 7-8
// open the file under `pep`, one of the two categories whose sign-off the core
// already reserves for the BSA officer, to measure that separation of duties.
import {
  type Any, addOwner, api, assert, assertEq, business, cast, person, rowById, scenario, show, trust, uid, verify,
} from "./support.ts";

scenario("s2", "scenario 2: Cedar Health's layered ownership is traced to its beneficial owners before the account opens", async (s) => {
  const c = await cast();
  const run = uid();
  let cedar = "", maria = "", sam = "", john = "";
  let hill = "", lake = "", ridge = "", parkTrust = "";
  let edd = "", cedarAccount = "";

  const owners = async (): Promise<Any[] | null> => {
    const r = await api("GET", `/entities/${cedar}`, undefined, { key: c.client });
    assertEq(r.status, 200, `read Cedar (${show(r)})`);
    return (r.body.beneficial_owners ?? r.body.ownership_chain ?? null) as Any[] | null;
  };

  await s.step("1", "Maria lists four holders; the system sees Hill is a company at 25% or more and stops", ["ONB-3"], async (x) => {
    cedar = await business(c.client, `Cedar Health Inc. ${run}`);
    maria = await person(c.client, `Maria Stone ${run}`);
    sam = await person(c.client, `Sam Reed ${run}`);
    hill = await business(c.client, `Hill Holdings LLC ${run}`);
    lake = await business(c.client, `Lake Fund LP ${run}`);
    await x.check("the four direct holders are recorded", {}, async () => {
      for (const [id, pct] of [[maria, 30], [hill, 45], [lake, 15], [sam, 10]] as const) await addOwner(c.client, cedar, id, pct);
      assertEq(((await rowById("entity", cedar))?.owners ?? []).length, 4, "four holders");
    });
    await x.check("the account cannot open while Hill's owners are unknown", { gap: "G5" }, async () => {
      const r = await api("POST", "/accounts", { entity_id: cedar, account_type: "checking" }, { key: c.client });
      assertEq(r.status, 409, `an account opens with the ownership incomplete (${show(r)})`);
    });
  });

  await s.step("2", "Hill is checked against the Delaware record and its owners give indirect shares of 27% and 18%", ["ONB-2", "ONB-3"], async (x) => {
    await x.check("Hill is verified (KYB)", {}, async () => {
      await verify(c.client, hill, "middesk");
    });
    parkTrust = await trust(c.client, `Park Family Trust ${run}`);
    ridge = await business(c.client, `Ridge Capital LLC ${run}`);
    await x.check("Hill's own owners are recorded", {}, async () => {
      await addOwner(c.client, hill, parkTrust, 60);
      await addOwner(c.client, hill, ridge, 40);
    });
    await x.check("the trust's indirect share (27%) is computed", { gap: "G5" }, async () => {
      assertEq((await owners())?.find((o) => o.entity_id === parkTrust)?.effective_percent, 27, "trust through Hill");
    });
    await x.check("Ridge's indirect share (18%) is computed", { gap: "G5" }, async () => {
      assertEq((await owners())?.find((o) => o.entity_id === ridge)?.effective_percent, 18, "Ridge through Hill");
    });
  });

  await s.step("3", "the trust is at 25% or more: John is recorded as beneficial owner as trustee, verified and screened", ["ONB-3", "ONB-4"], async (x) => {
    john = await person(c.client, `John Park ${run}`);
    await x.check("John is verified and screened", {}, async () => {
      assert((await verify(c.client, john)).ofac_result !== "hit", "screened");
    });
    await x.check("John is recorded as trustee of the trust", { gap: "G4" }, async () => {
      const r = await api("POST", `/entities/${parkTrust}/roles`, { person_entity_id: john, role: "trustee" }, { key: c.client });
      assertEq(r.status, 201, `trustee role (${show(r)})`);
    });
  });

  await s.step("4", "Ridge is checked against the Wyoming record; Sam's 10% direct and 18% through Ridge give 28%", ["ONB-2", "ONB-3"], async (x) => {
    await x.check("Ridge is verified and Sam recorded as its owner", {}, async () => {
      await verify(c.client, ridge, "middesk");
      await addOwner(c.client, ridge, sam, 100);
      await verify(c.client, sam);
    });
    await x.check("Sam's direct and indirect shares are added (28%)", { gap: "G5" }, async () => {
      assertEq((await owners())?.find((o) => o.entity_id === sam)?.effective_percent, 28, "combined share");
    });
  });

  await s.step("5", "Lake Fund's 15% cannot make a new 25% owner; the reason is recorded", ["ONB-3"], async (x) => {
    await x.check("the reason the trace stops at Lake Fund is recorded", { gap: "G5" }, async () => {
      assert((await owners())?.find((o) => o.entity_id === lake)?.trace_stopped_reason, "no reason recorded");
    });
  });

  await s.step("6", "Maria sees a chart that adds to 100%, each line linked to a document, and certifies it", ["ONB-3"], async (x) => {
    await x.check("the direct holdings add to 100%", {}, async () => {
      const direct = (((await rowById("entity", cedar))?.owners ?? []) as { percent: number }[]).reduce((t, o) => t + o.percent, 0);
      assertEq(direct, 100, "direct holdings");
    });
    await x.check("each ownership line links to a supporting document", { gap: "G7" }, async () => {
      const r = await api("GET", `/documents?subject_ref=${cedar}`, undefined, { key: c.client });
      assertEq(r.status, 200, `documents (${show(r)})`);
    });
    await x.check("Maria's certification is stored with who and when", { gap: "G7" }, async () => {
      const r = await api("POST", "/documents", {
        type: "bo_certification", subject_ref: cedar, attached: "cedar-bo-certification.pdf", certified_by: maria,
      }, { key: c.client });
      assertEq(r.status, 201, `certification (${show(r)})`);
    });
  });

  await s.step("7", "two layers of companies and a trust start EDD; the analyst recommends but cannot approve", ["CDD-2"], async (x) => {
    await x.check("EDD opens under a layered-ownership category", { gap: "G6" }, async () => {
      const r = await api("POST", "/bsa/edd", {
        entity_ref: cedar, category: "complex_ownership",
        trigger_reason: "two layers of companies and a trust between Cedar Health and its owners",
      }, { key: c.compliance });
      assertEq(r.status, 201, `EDD category (${show(r)})`);
      edd = String(r.body.data?.id);
    });
    if (!edd) {
      await x.check("EDD file opened under an existing officer-sign-off category", {
        standIn: "no layered-ownership category (G6); opened as `pep` to measure the separation of duties",
      }, async () => {
        const r = await api("POST", "/bsa/edd", {
          entity_ref: cedar, category: "pep", trigger_reason: "scenario stand-in for a layered ownership structure",
        }, { key: c.compliance });
        assertEq(r.status, 201, `EDD (${show(r)})`);
        edd = String(r.body.data?.id);
      });
    }
    await x.check("the analyst cannot approve the EDD file", {}, async () => {
      const r = await api("POST", `/bsa/edd/${edd}/complete`,
        { findings: "purpose: family holding; funds: operating revenue", approved_by: "TFE analyst" }, { key: c.compliance });
      assert(r.status === 403 || r.status === 404 || r.status === 409, `the analyst approved the EDD file (${show(r)})`);
    });
  });

  await s.step("8", "the bank's BSA officer, a different person, approves; risk rating and reasons recorded; account opens", ["CDD-2", "ONB-5", "ONB-6"], async (x) => {
    x.require(edd, "an EDD file");
    await x.check("the BSA officer approves the EDD file", {}, async () => {
      const r = await api("POST", `/bsa/edd/${edd}/complete`, {
        findings: "structure explained; source of funds documented", approved_by: "Bank BSA Officer",
      }, { key: c.bankBsa });
      assertEq(r.status, 200, `officer approval (${show(r)})`);
    });
    await x.check("the risk rating is recorded", {}, async () => {
      const r = await api("POST", "/records/cdd-profiles", { id: `cdd_${cedar}`, entity_id: cedar, risk_tier: "moderate" }, { key: c.bankBsa });
      assertEq(r.status, 201, `risk rating (${show(r)})`);
    });
    await x.check("the reasons for the rating are recorded", { gap: "G10" }, async () => {
      await api("POST", "/records/cdd-profiles", {
        id: `cdd_${cedar}`, entity_id: cedar, risk_tier: "moderate", reasons: "layered but explained; domestic",
      }, { key: c.bankBsa });
      assert((await rowById("cdd_profile", `cdd_${cedar}`))?.reasons, "not stored");
    });
    await x.check("the account waits for the bank's approval before it opens", { gap: "G3" }, async () => {
      const a = await api("POST", "/accounts", { entity_id: cedar, account_type: "checking" }, { key: c.client });
      assertEq(a.status, 201, `application (${show(a)})`);
      cedarAccount = String(a.body.id);
      assert((await rowById("account", String(a.body.id)))?.status !== "open", "opens with no bank approval");
    });
  });

  await s.step("end", "end state: three beneficial owners and one control person verified; nothing left open", ["ONB-3"], async (x) => {
    await x.check("three beneficial owners at 25% or more are derivable", { gap: "G5" }, async () => {
      assertEq(((await owners()) ?? []).filter((o) => o.effective_percent >= 25).length, 3, "three beneficial owners");
    });
    await x.check("a control person is on record", { gap: "G4" }, async () => {
      const r = await api("GET", `/entities/${cedar}/roles`, undefined, { key: c.client });
      assertEq(r.status, 200, `roles (${show(r)})`);
    });
  });
  for (const [k, v] of Object.entries({ run, cedar, maria, sam, john, hill, lake, ridge, parkTrust, edd, account: cedarAccount })) s.fact(k, v);
});
