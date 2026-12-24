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
  type Any, addOwner, api, assert, assertEq, business, cast, eventCodes, person, rowById, scenario, show, trust, uid, verify,
} from "./support.ts";

scenario("s2", "scenario 2: Cedar Health's layered ownership is traced to its beneficial owners before the account opens", async (s) => {
  const c = await cast();
  const run = uid();
  let cedar = "", maria = "", sam = "", john = "";
  let hill = "", lake = "", ridge = "", parkTrust = "";
  let edd = "", cedarAccount = "";
  let control: Awaited<ReturnType<typeof api>> | undefined;

  const checkRole = async (
    created: Awaited<ReturnType<typeof api>> | undefined, entity: string, who: string, role: "trustee" | "controlling_person",
  ) => {
    assertEq(created?.status, 201, `${role} role (${created ? show(created) : "assignment missing"})`);
    const id = created?.body?.id;
    assert(typeof id === "string" && id.length > 0, `missing ${role} assignment id`);
    const checkRow = (row: Any, source: string) => {
      assertEq(row?.id, id, `${source} assignment`);
      assertEq(row.entity_id, entity, `${source} entity`);
      assertEq(row.person_entity_id, who, `${source} person`);
      assertEq(row.role, role, `${source} role`);
      assertEq(row.status, "active", `${source} status`);
    };
    checkRow(created?.body, "created");
    checkRow(await rowById("entity_role", id), "stored");
    for (const [seat, key] of [["client", c.client], ["analyst", c.analyst], ["bank", c.bank]]) {
      const r = await api("GET", `/entities/${entity}/roles`, undefined, { key });
      assertEq(r.status, 200, `${seat} roles (${show(r)})`);
      assert(Array.isArray(r.body?.data), `${seat} missing roles`);
      const active = r.body.data.filter((row: Any) => row.status === "active");
      assertEq(active.length, 1, `${seat} should see only this file's assignment`);
      checkRow(active[0], seat);
    }
  };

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
      await checkRole(r, parkTrust, john, "trustee");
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
    // The case does not name the control person. Record Maria separately
    // before review, then check the saved assignment again at the end.
    await verify(c.client, maria);
    control = await api("POST", `/entities/${cedar}/roles`, {
      person_entity_id: maria, role: "controlling_person",
    }, { key: c.client });
    await x.check("the direct holdings add to 100%", {}, async () => {
      const direct = (((await rowById("entity", cedar))?.owners ?? []) as { percent: number }[]).reduce((t, o) => t + o.percent, 0);
      assertEq(direct, 100, "direct holdings");
    });
    const names: Record<string, string> = {
      [cedar]: "Cedar Health Inc.", [maria]: "Maria Stone", [hill]: "Hill Holdings LLC", [lake]: "Lake Fund LP",
      [sam]: "Sam Reed", [parkTrust]: "Park Family Trust", [ridge]: "Ridge Capital LLC",
    };
    const lines = [
      [cedar, maria, 30, "cedar-maria"], [cedar, hill, 45, "cedar-hill"],
      [cedar, lake, 15, "cedar-lake"], [cedar, sam, 10, "cedar-sam"],
      [hill, parkTrust, 60, "park-trust-certification"], [hill, ridge, 40, "hill-agreement"],
      [ridge, sam, 100, "ridge-agreement"],
    ] as const;
    const saved: Any[] = [];
    const submit = async (input: Any, percent?: number) => {
      const start = Date.now();
      const r = await api("POST", "/documents", input, { key: c.client });
      assertEq(r.status, 201, `${input.attached} (${show(r)})`);
      const { id, created_at, certified_at } = r.body;
      assert(typeof id === "string" && id.length > 0 && !saved.some((d) => d.id === id), "missing or reused document id");
      const expected = { ...input, id, ...(percent === undefined ? {} : { percent }) };
      for (const [field, stamp] of Object.entries(percent === undefined ? { created_at, certified_at } : { created_at })) {
        const ms = Date.parse(stamp);
        assert(typeof stamp === "string" && stamp.includes("T") && ms >= start - 60_000 && ms <= Date.now() + 60_000,
          `${input.attached} missing or stale ${field}`);
        expected[field] = stamp;
      }
      saved.push(expected);
      checkDocument(r.body, expected, "created");
      checkDocument(await rowById("onboarding_document", id), expected, "stored");
    };
    function checkDocument(row: Any, expected: Any, source: string) {
      for (const [field, value] of Object.entries(expected)) {
        const label = `${source} ${expected.attached} ${field}`;
        if (field.endsWith("_at")) assertEq(Date.parse(row?.[field]), Date.parse(String(value)), label);
        else assertEq(row?.[field], value, label);
      }
    }
    const reread = async (count: number) => {
      assertEq(saved.length, count, "documents submitted for this chart");
      for (const [seat, key] of [["client", c.client], ["analyst", c.analyst], ["bank", c.bank]]) {
        const r = await api("GET", `/documents?subject_ref=${cedar}`, undefined, { key });
        assertEq(r.status, 200, `${seat} documents (${show(r)})`);
        assert(Array.isArray(r.body?.data), `${seat} missing documents`);
        assertEq(r.body.data.length, count, `${seat} documents on Cedar`);
        for (const doc of saved) checkDocument(r.body.data.find((d: Any) => d.id === doc.id), doc, seat);
      }
    };
    await x.check("each ownership line links to a supporting document", { gap: "G7" }, async () => {
      for (const [parent, owner, percent, exhibit] of lines) {
        const title = owner === parkTrust ? "Trust certification. John Park is the trustee of Park Family Trust."
          : parent === cedar ? "Cedar share register." : "Operating agreement.";
        await submit({
          type: owner === parkTrust ? "trust_certification" : "ownership_evidence",
          subject_ref: cedar, parent_entity_id: parent, owner_entity_id: owner, attached: `${exhibit}.txt`,
          content_text: `Test ${run}. ${title} ${names[owner]} owns ${percent}% of ${names[parent]}.`,
        }, percent);
      }
      await reread(7);
    });
    await x.check("Maria's certification is stored with who and when", { gap: "G7" }, async () => {
      const chart = lines.map(([parent, owner, percent]) => `${names[owner]} owns ${percent}% of ${names[parent]}.`).join(" ");
      await submit({
        type: "bo_certification", subject_ref: cedar, attached: "cedar-bo-certification.txt", certified_by: maria,
        content_text: `Test ${run}. I, Maria Stone, certify that this Cedar Health ownership chart is complete and accurate. ${chart}`,
      });
      await reread(8);
    });
    s.fact("cedarDocuments", saved);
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
    await x.check("only the bank can release Cedar's pending application, with a recorded decision for that account", { gap: "G3" }, async () => {
      const approvalCode = "account.opening.approved";
      const apply = async (product: string): Promise<string> => {
        const a = await api("POST", "/accounts", { entity_id: cedar, account_type: product }, { key: c.client });
        assertEq(a.status, 201, `application (${show(a)})`);
        assertEq(a.body?.status, "pending", `${product} must wait for bank approval`);
        assertEq(a.body.entity_id, cedar, "applicant");
        assertEq(a.body.account_type, product, "requested product");
        const id = a.body.id;
        assert(typeof id === "string" && id.length > 0, "missing opening id");
        assertEq(await rowById("account", id), null, "pending application already created an account");
        const read = await api("GET", `/accounts/${id}`, undefined, { key: c.client });
        assertEq(read.status, 404, "pending application is accessible as an account");
        const queue = await api("GET", `/account-openings?entity_id=${cedar}`, undefined, { key: c.bank });
        assertEq(queue.status, 200, `bank queue (${show(queue)})`);
        const request = queue.body?.data?.find((row: Any) => row.id === id);
        assertEq(request?.status, "pending", "bank queue request");
        assertEq(request.entity_id, cedar, "queued applicant");
        assertEq(request.account_type, product, "queued product");
        return id;
      };

      cedarAccount = await apply("checking");
      const approve = `/account-openings/${cedarAccount}/approve`;
      const reason = `Cedar ownership documented and officer review complete for ${run}`;
      for (const [seat, key] of [["partner", c.client], ["analyst", c.analyst]]) {
        const r = await api("POST", approve, { reason }, { key });
        assert([403, 404].includes(r.status), `${seat} must be refused (${show(r)})`);
      }
      const bypass = await api("POST", `/accounts/${cedarAccount}/transition`, { to: "open" }, { key: c.analyst });
      assert([403, 404, 409].includes(bypass.status), `direct transition must be refused (${show(bypass)})`);
      assertEq((await rowById("account_opening", cedarAccount))?.status, "pending", "request after refused decisions");
      assertEq(await rowById("account", cedarAccount), null, "refused decision created an account");
      assert(!(await eventCodes(cedarAccount)).includes(approvalCode), "approval recorded before the bank acted");

      const decision = await api("POST", approve, { reason }, { key: c.bank });
      assertEq(decision.status, 200, `bank approval (${show(decision)})`);
      const saved = await rowById("account_opening", cedarAccount);
      for (const row of [decision.body, saved]) {
        assertEq(row?.id, cedarAccount, "approved application");
        assertEq(row.entity_id, cedar, "approved applicant");
        assertEq(row.status, "open", "decision status");
        assertEq(row.reason, reason, "bank reason");
        assert(Number.isFinite(Date.parse(row.approved_at)), "missing approval time");
        assert(row.approved_by, "missing bank reviewer");
      }
      assertEq(saved.approved_by, decision.body.approved_by, "stored reviewer");
      assertEq(Date.parse(saved.approved_at), Date.parse(decision.body.approved_at), "stored decision time");
      const reviewer = await rowById("api_token", saved.approved_by);
      assertEq(reviewer?.actor_type, "cu_admin", "bank reviewer");
      assert(reviewer.token_prefix && c.bank.startsWith(reviewer.token_prefix), "different reviewer recorded");
      assertEq((await eventCodes(cedarAccount)).filter((code) => code === approvalCode).length, 1, "bank approval event");
      const read = await api("GET", `/accounts/${cedarAccount}`, undefined, { key: c.client });
      assertEq(read.status, 200, `partner reads open account (${show(read)})`);
      for (const account of [read.body, await rowById("account", cedarAccount)]) {
        assertEq(account?.id, cedarAccount, "approved account id");
        assertEq(account.entity_id, cedar, "account holder");
        assertEq(account.account_type, "checking", "opened product");
        assertEq(account.status, "open", "account status");
      }

      // Reserve a separate pending decision for the signed-in console reviewer.
      const opening = await apply("savings");
      assert(opening !== cedarAccount, "one approval reused for two products");
      s.fact("opening", opening);
    });
  });

  await s.step("end", "end state: three beneficial owners and one control person verified; nothing left open", ["ONB-3"], async (x) => {
    await x.check("three beneficial owners at 25% or more are derivable", { gap: "G5" }, async () => {
      const qualifying = ((await owners()) ?? []).filter((o) => o.effective_percent >= 25);
      assertEq(qualifying.length, 3, "three beneficial owners");
      assertEq(qualifying.find((o) => o.entity_id === maria)?.effective_percent, 30, "Maria's direct share");
      assertEq(qualifying.find((o) => o.entity_id === sam)?.effective_percent, 28, "Sam's combined share");
      const trustLine = qualifying.find((o) => o.entity_id === parkTrust);
      assertEq(trustLine?.effective_percent, 27, "Park Family Trust through Hill");
      assertEq(trustLine?.trustees?.length, 1, "one trustee on the 27% line");
      assertEq(trustLine.trustees[0].entity_id, john, "John is the trust's beneficial owner as trustee");
      assertEq(trustLine.trustees[0].name, `John Park ${run}`, "trustee's name");
    });
    await x.check("a control person is on record", {
      gap: "G4", assume: "Q3: the core stores roles. Maria Stone is the assumed control person for Cedar Health.",
    }, async () => {
      await checkRole(control, cedar, maria, "controlling_person");
    });
  });
  for (const [k, v] of Object.entries({ run, cedar, maria, sam, john, hill, lake, ridge, parkTrust, edd, account: cedarAccount })) s.fact(k, v);
});
