// Scenario 4: the bank asks for a client's complete record (Harbor Analytics).
//
// Source: the RiverBank card's fourth scenario page (Notion, last edited
// 2026-12-01), added after Cynthia asked on 2026-11-24 for a compliance/audit
// scenario. Controls: TST-6, ONB-9, AI-5. Window: the last 90 days.
//
// Intake has its own receipt. Keep all original positions, including the
// separate bank reads. These case-bound reads do not constitute a full export.
// Never call the legacy completion-only endpoint to simulate a file.
//
// Aligned on 2026-12-25 with the release API as built: inspect, private
// source copy, review, release, then a download by the officer who asked
// (walks/scenario-alignment.md). The changed checks have never run. A full
// request cannot be released today: the core reports Win history as
// unavailable and older activity as unchecked on every full file. Win stays
// off on Lorenzo's instruction, so these checks stay open.
//
// Open question kept from the page: the flagged transaction is nine months old
// but the window is 90 days. The fixture's alert is today's, so the question is
// recorded as a decision, not measured.
import { API } from "../contract/helpers.ts";
import {
  type Any, api, assert, assertEq, Blocked, business, cast, core, dollars, eventCodes, prepareWire, rowById, scenario, type Scenario,
  settledBalance, show, uid,
} from "./support.ts";
import {
  audit, demoOnly, type Filing, officerId, pending, reopen, requestPath,
} from "../../../walks/harbor-request/evidence.ts";
import { handoffs, history, movement, questions, singleRecord } from "../../../walks/harbor-acceptance/history.ts";

const PAYEE = { name: "Northwind Data LLC", country: "US", routing_number: "021000021", account_number: "5512340000" };

scenario("s4", "scenario 4: the bank seat gets Harbor Analytics' complete 90-day record, logged and released by TFE", async (s) => {
  demoOnly();
  const previous = Deno.env.get("CONTRACT_SINGLE_SEND");
  Deno.env.set("CONTRACT_SINGLE_SEND", "1");
  try {
    await examineHarbor(s);
  } finally {
    if (previous === undefined) Deno.env.delete("CONTRACT_SINGLE_SEND");
    else Deno.env.set("CONTRACT_SINGLE_SEND", previous);
  }
});

async function examineHarbor(s: Scenario) {
  const c = await cast();
  const run = uid();
  const name = `Harbor Analytics Inc. ${run}`;
  const purpose = "sponsor bank BSA review";
  const reason = "Business verification complete, operating account approved";
  let harbor = "", account = "", wire = "", alert = "", verification = "";
  let receipt: Any, filing: Filing;
  let intake: { row?: Any; error?: unknown } = {};
  let contacts: Awaited<ReturnType<typeof questions>> = [];
  let referrals: Awaited<ReturnType<typeof handoffs>> = [];
  let sourceError: unknown;
  let win: string[] = [];
  let order: Awaited<ReturnType<typeof movement>> | undefined;
  const bank = { key: c.bankBsa };

  async function readWin() {
    const query = new URLSearchParams({ subject_ref: harbor, request_ref: receipt.id });
    const r = await api("GET", "/ai/conversations?" + query, undefined, bank);
    assertEq(r.status, 200, `AI conversations (${show(r)})`);
    assert(Array.isArray(r.body.data) && r.body.data.length &&
      r.body.data.every((row: Any) => row.id && row.subject_ref === harbor &&
        Date.parse(row.created_at) >= Date.parse(receipt.window_start) &&
        Date.parse(row.created_at) <= Date.parse(receipt.window_end)), "Harbor conversation evidence");
    win = r.body.data.map((row: Any) => row.id);
  }

  // Reject a narrower filing, empty section or unrelated case before any
  // release attempt, and repeat these checks on the bank's retrieved copy.
  function requireFullRecord(file: Any) {
    const record = file.request;
    assertEq(record?.id, receipt.id, "same request");
    assertEq(record.subject_ref, harbor, "same business");
    assertEq(record.scope, "full", "full-file scope");
    assertEq(record.requested_by, filing.officer, "original requesting officer");
    assertEq(record.requested_for, purpose, "original purpose");
    for (const field of ["requested_at", "window_start", "window_end"]) {
      assertEq(Date.parse(record[field]), Date.parse(receipt[field]), "fixed " + field);
    }
    assert(file.complete === true && Array.isArray(file.missing) && !file.missing.length, "nothing reported missing");
    assert(verification && account && wire && alert && contacts.length === 3 && referrals.length === 2,
      "complete Harbor sources required");
    for (const section of ["client_file", "account_decisions", "payments", "alerts", "referrals", "support_contacts", "ai_conversations"]) {
      assert(file[section] && typeof file[section] === "object" && Object.keys(file[section]).length,
        "missing export section " + section);
    }
    assert(file.client_file.entity_id === harbor &&
      file.client_file.verifications?.some((row: Any) => row.id === verification), "actual Harbor file and verification");
    assert(file.account_decisions.some((row: Any) => row.account_id === account &&
      row.approved_by === officerId(c.bank) && row.reason === reason), "original opening decision");
    assert(file.payments.length === 1 && file.payments[0].id === wire && file.payments[0].account_id === account &&
      file.payments[0].amount_cents === dollars(12_000), "requested payment");
    assert(file.alerts.length === 1 && file.alerts[0].id === alert && file.alerts[0].wire_id === wire, "related alert");
    assert(win.length && file.ai_conversations.length === win.length &&
      win.every((id) => file.ai_conversations.some((row: Any) => row.id === id && row.subject_ref === harbor)),
      "original Win history");
    for (const [section, sources] of [["support_contacts", contacts], ["referrals", referrals]] as const) {
      const rows = file[section];
      assert(Array.isArray(rows) && rows.length === sources.length, "all requested " + section);
      for (const source of sources) {
        const row = rows.find((entry: Any) => entry.id === source.id);
        for (const [key, value] of Object.entries(source)) {
          if (key === "created_at") assertEq(Date.parse(row?.[key]), Date.parse(value), "original receipt time");
          else assertEq(row?.[key], value, "original " + section + " " + key);
        }
      }
    }
  }

  const investigator = officerId(c.compliance).replace("cu_admin", "pynthia_ops");
  const examPath = (action: string) =>
    `/exam-requests/${encodeURIComponent(receipt.id)}/${action}?subject_ref=${encodeURIComponent(harbor)}`;
  const act = (action: string, body: unknown, key = c.compliance) => api("POST", examPath(action), body, { key });
  // The file is raw JSON. Keep its exact bytes, which api() would parse away.
  const download = async (key: string) => {
    const r = await fetch(API + examPath("download"), {
      headers: { "X-Api-Key": key }, signal: AbortSignal.timeout(30_000),
    });
    return { status: r.status, headers: r.headers, text: await r.text() };
  };
  const digest = async (text: string) =>
    [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))]
      .map((b) => b.toString(16).padStart(2, "0")).join("");
  const notAllowed = (r: { status: number }, label: string) =>
    assert([403, 404].includes(r.status), `${label}: HTTP ${r.status}`);
  const accessLog = async () => {
    const r = await core().from("exam_access").select("*").eq("request_id", receipt.id);
    assert(!r.error && r.data, "exam access log");
    return r.data as Any[];
  };

  // The bank's direct reads work only while the request is pending, so take
  // them before any release and report each at its own original position.
  const directReads = {
    payments: async () => {
      const accounts = await core().from("account").select("id").eq("entity_id", harbor).single();
      assert(!accounts.error && accounts.data?.id === account, "all accounts covered by this single-account case");
      const saved = await rowById("wire_transfer", wire);
      await singleRecord(c.bankBsa, `/wire-transfers?account_id=${encodeURIComponent(account)}`, receipt, {
        id: wire, account_id: account, amount_cents: dollars(12_000), status: "submitted", created_at: saved.created_at,
      });
    },
    alerts: async () => {
      for (const date of [order!.ordered, order!.eventAt]) {
        assert(Date.parse(date) >= Date.parse(receipt.window_start) && Date.parse(date) <= Date.parse(receipt.window_end),
          "causing wire and alert event in the filed period");
      }
      await singleRecord(c.bankBsa, `/bsa/alerts?subject_ref=${encodeURIComponent(account)}`, receipt, {
        id: alert, wire_id: wire, alert_type: "ctr_threshold", status: "open", created_at: order!.raised,
      });
    },
    referrals: () => history(c.bankBsa, harbor, receipt, "referral", referrals),
    support: () => history(c.bankBsa, harbor, receipt, "support_contact", contacts),
  };
  const readsTaken = new Map<string, { error?: unknown }>();
  async function directRead(name: keyof typeof directReads) {
    if (!readsTaken.has(name)) {
      readsTaken.set(name, await directReads[name]().then(() => ({}), (error: unknown) => ({ error })));
    }
    const taken = readsTaken.get(name)!;
    if ("error" in taken) throw taken.error;
  }

  // The pending receipt is never an export. One delivery serves every check
  // that needs the released file. The log checks stay separate, and nothing
  // here emits a completion event to satisfy them.
  async function deliver() {
    const inspection = await act("inspect", {});
    assertEq(inspection.status, 200, `TFE inspects the request (${show(inspection)})`);
    const { manifest_id, sha256, complete, missing, document } = inspection.body;
    assertEq(inspection.body.request_id, receipt.id, "same request");
    assert(manifest_id && /^[a-f0-9]{64}$/.test(sha256), "identified inspection");
    const proof = { manifest_id, sha256 };
    if (complete !== true) {
      // Prove the core holds an incomplete file back, then stop here.
      assert(Array.isArray(missing) && missing.length, "an incomplete file names what is missing");
      assertEq((await act("review", proof)).status, 409, "an incomplete file cannot be marked complete");
      assertEq((await act("release", proof)).status, 409, "an incomplete file cannot be released");
      assert([403, 404, 409].includes((await download(c.bankBsa)).status), "the bank cannot download it");
      const waiting = await api("GET", requestPath(harbor, receipt.id), undefined, bank);
      assertEq(waiting.status, 200, "bank reopens the request");
      pending(waiting.body, filing, receipt);
      throw new Blocked(`requires reviewed, released, retrievable export. The core holds this file back: missing ${missing.join(", ")}`);
    }
    assertEq(await digest(document), sha256, "inspected bytes match their digest");
    const copy = await act("working-copy", { manifest_id });
    assertEq(copy.status, 200, "TFE opens the private source copy");
    assert(copy.body.manifest_id === manifest_id && copy.body.sha256 === sha256 && copy.body.document === document,
      "source copy matches the inspected file");
    if (!win.length) await readWin();
    requireFullRecord(JSON.parse(document));
    for (const name of Object.keys(directReads) as (keyof typeof directReads)[]) await directRead(name).catch(() => {});

    const altered = { ...proof, sha256: (sha256[0] === "0" ? "1" : "0") + sha256.slice(1) };
    assertEq((await act("release", proof)).status, 409, "no release before the completeness review");
    for (const action of ["review", "release"]) {
      for (const key of [c.bankBsa, c.bank, c.analyst, c.client]) notAllowed(await act(action, proof, key), `another seat tries to ${action}`);
      assertEq((await act(action, altered)).status, 409, `${action} refuses a file that differs from the inspected one`);
      assertEq((await act(action, { completeness_checked: true })).status, 400, `${action} needs the exact file, not a tick box`);
      assertEq((await download(c.bankBsa)).status, 409, `no download before ${action}`);
      const done = await act(action, proof);
      assertEq(done.status, 200, `${action} (${show(done)})`);
      assert(done.body.request_id === receipt.id && done.body.manifest_id === manifest_id && done.body.sha256 === sha256,
        `${action} names the inspected file`);
      assertEq(done.body.status, action === "review" ? "reviewed" : "released", `${action} recorded`);
      if (action === "release") s.fact("released", true);
    }

    const saved = await api("GET", requestPath(harbor, receipt.id), undefined, bank);
    assertEq(saved.status, 200, "bank reopens the released request");
    const request = saved.body;
    assertEq(request.id, receipt.id, "same request");
    assertEq(request.subject_ref, harbor, "same business");
    assertEq(request.status, "released", "released to bank");
    assert(request.fulfilled_at && request.released_at && request.can_download === true, "available to the officer who asked");
    assert(request.manifest_id === manifest_id && request.sha256 === sha256, "the reviewed file and no other");
    for (const key of [c.bank, c.analyst, c.compliance, c.client]) notAllowed(await download(key), "only the requesting officer downloads");
    const received = await download(c.bankBsa);
    assertEq(received.status, 200, "bank retrieves released bundle");
    assert(/^attachment\b/i.test(received.headers.get("content-disposition") ?? "") &&
      /\bno-store\b/i.test(received.headers.get("cache-control") ?? ""), "a private file to keep");
    assertEq(await digest(received.text), sha256, "the bank's bytes match the reviewed digest");
    requireFullRecord(JSON.parse(received.text));
    return { request, proof, reviewed: document as string, received: received.text };
  }
  let delivery: ReturnType<typeof deliver> | undefined;
  const releasedBundle = () => delivery ??= deliver();

  try {
    await s.step("0", "fixture: Harbor Analytics with an account, a payment and a flagged movement over $10,000", [], async (x) => {
      await x.check("Harbor is verified and its account opened", {}, async () => {
        harbor = await business(c.client, name);
        const v = await api("POST", `/entities/${harbor}/verifications`, { provider: "middesk" }, { key: c.client });
        assertEq(v.status, 201, "verification recorded");
        const row = await rowById("verification", v.body.id);
        assertEq(row?.entity_id, harbor, "Harbor verification");
        const proof = typeof row.provider_result === "string" ? JSON.parse(row.provider_result) : row.provider_result;
        x.require(proof?.id && !("simulated" in proof) && !proof.attested_by && row.screening_reference,
          "independent company verification and screening receipt");
        assertEq(row.status, "approved", "company verification approved");
        assertEq(row.ofac_result, "clear", "company screening clear");
        verification = row.id;
        s.fact("companyReceipt", true);
        const a = await api("POST", "/accounts", {
          entity_id: harbor, account_type: "checking", opening_deposit_cents: dollars(80_000),
        }, { key: c.client });
        assertEq(a.status, 201, `account (${show(a)})`);
        const application = a.body.id;
        assertEq(a.body.status, "pending", "bank approval required before funding");
        const decision = await api("POST", `/account-openings/${application}/approve`,
          { reason }, { key: c.bank });
        assertEq(decision.status, 200, `bank approval (${show(decision)})`);
        assertEq(decision.body.status, "open", "operating account available");
        assertEq(decision.body.id, application, "approved Harbor application");
        assertEq((await rowById("account", application))?.entity_id, harbor, "opened account belongs to Harbor");
        account = application;
      });
      await x.check("a $12,000 wire is prepared and raises the large-movement alert", {}, async () => {
        x.require(account, "approved Harbor checking");
        const w = await prepareWire(c.client, account, dollars(12_000), PAYEE, "Data licence");
        if (w.status === 201 || w.status === 202) wire = w.body.id;
        assertEq(w.status, 201, `wire (${show(w)})`);
        assert(typeof w.body.id === "string" && w.body.id, "prepared instruction ID");
        console.log({ run, harbor, account, wire });
        order = await movement(account, wire);
        alert = order.alert;
      });
    });

    // Source activity must predate the filing. Surface failures against the
    // corresponding original obligations, without inventing another check.
    if (harbor) {
      try {
        contacts = await questions(c, harbor, run);
        referrals = await handoffs(c, { name, subject: harbor }, run, contacts);
      } catch (error) {
        sourceError = error;
      }
    }

    await s.step("1", "the bank's BSA officer requests Harbor's full record for the last 90 days", ["TST-6"], async (x) => {
      await x.check("the request is recorded with who asked, for what and the window", { gap: "G14" }, async () => {
        x.require(harbor, "Harbor Analytics");
        const started = Date.now();
        const r = await api("POST", "/exam-requests", {
          subject_ref: harbor, window_days: 90, requested_for: purpose,
        }, bank);
        assertEq(r.status, 201, "BSA record request");
        filing = { subject: harbor, purpose, officer: officerId(c.bankBsa), started, ended: Date.now() };
        pending(r.body, filing);
        if ("scope" in r.body) assertEq(r.body.scope, "full", "never narrow the original request");
        await reopen(c.bankBsa, filing, r.body);
        await reopen(c.compliance, filing, r.body);
        receipt = r.body;
        // Position 17 reports this. Read it now, before anyone can release.
        intake = await audit(receipt.id, filing).then((row) => ({ row }), (error: unknown) => ({ error }));
      });
      await x.check("a record export can be logged with purpose and requester (today's nearest route)", { gap: "G14" }, async () => {
        x.require(receipt, "scoped exam request");
        const bundle = await releasedBundle();
        assertEq(bundle.request.requested_for, purpose, "export purpose");
        assertEq(bundle.request.requested_by, filing.officer, "export requester");
        const releases = (await accessLog()).filter((row) => row.action === "release");
        assertEq(releases.length, 1, "one logged release");
        assertEq(releases[0].purpose, purpose, "logged purpose");
        assertEq(releases[0].requested_by, filing.officer, "logged requester");
        assertEq(releases[0].actor_id, investigator, "logged releaser");
        assert(releases[0].manifest_id === bundle.proof.manifest_id && releases[0].sha256 === bundle.proof.sha256, "logged file");
        // The old route writes this event and exports nothing. It never counts.
        assert(!(await eventCodes("membership:" + harbor)).includes("record.bulk_export.completed"), "no empty legacy export");
      });
    });

    await s.step("2", "each part of the record is available to the bank seat", ["TST-6", "ONB-9", "AI-5"], async (x) => {
      await x.check("client file: the entity record", { controls: ["ONB-9"] }, async () => {
        x.require(harbor, "Harbor entity");
        const r = await api("GET", `/entities/${harbor}`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, `entity (${show(r)})`);
        assertEq(r.body.id, harbor, "entity ID");
      });
      await x.check("client file: the identity checks run on it", { controls: ["ONB-9"] }, async () => {
        x.require(harbor, "Harbor entity");
        const r = await api("GET", `/entities/${harbor}/verifications`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, `verifications (${show(r)})`);
        x.require(verification, "independent provider receipt");
        assertEq(r.body.entity_id, harbor, "Harbor history");
        assert(r.body.verifications?.some((v: Any) => v.id === verification), "actual verification");
      });
      await x.check("the account itself", {}, async () => {
        x.require(account, "Harbor account");
        const r = await api("GET", `/accounts/${account}`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, `account (${show(r)})`);
        assertEq(r.body.entity_id, harbor, "account holder");
      });
      await x.check("account decisions: who approved opening it, and why", { gap: "G3", controls: ["ONB-9"] }, async () => {
        x.require(account, "Harbor account");
        const r = await api("GET", `/accounts/${account}`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, "bank retrieves account decision");
        const decision = r.body.decision ?? r.body;
        assertEq(decision.approved_by, officerId(c.bank), "bank reviewer");
        assertEq(decision.reason, reason, "opening reason");
      });
      await x.check("payments: one payment read by id", {}, async () => {
        x.require(wire, "Harbor wire");
        const r = await api("GET", `/wire-transfers/${wire}`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, `wire (${show(r)})`);
        assertEq(r.body.id, wire, "specific instruction");
        assertEq(r.body.account_id, account, "Harbor checking");
        assertEq(r.body.amount_cents, dollars(12_000), "instruction amount");
        assertEq(r.body.beneficiary?.name, PAYEE.name, "Northwind beneficiary");
      });
      await x.check("payments: every payment of this client listed", { gap: "G16" }, async () => {
        x.require(wire, "Harbor wire");
        x.require(receipt, "scoped exam request");
        await directRead("payments");
      });
      await x.check("alerts: the client's alerts read by the bank seat", { gap: "G16" }, async () => {
        x.require(alert, "Harbor alert");
        x.require(receipt, "scoped exam request");
        await directRead("alerts");
      });
      await x.check("referrals: the client's referrals read by the bank seat", { gap: "G16" }, async () => {
        x.require(harbor, "Harbor entity");
        if (sourceError) throw sourceError;
        x.require(receipt, "scoped exam request");
        await directRead("referrals");
      });
      await x.check("support contacts: the client's support history read by the bank seat", { gap: "G16" }, async () => {
        x.require(harbor, "Harbor entity");
        if (!contacts.length && sourceError) throw sourceError;
        x.require(receipt, "scoped exam request");
        await directRead("support");
      });
      await x.check("Win logs: the client's AI conversations", { gap: "G14", controls: ["AI-5"] }, async () => {
        x.require(harbor, "Harbor entity");
        x.require(receipt, "scoped exam request");
        await readWin();
      });
      await x.check("one bundled export with every section", { gap: "G14" }, async () => {
        x.require(receipt && account && wire && alert, "request and complete Harbor fixture");
        await releasedBundle();
      });
    });

    await s.step("3", "the request itself is logged: who asked, what for and when", ["TST-6"], async (x) => {
      await x.check("the export log names purpose and requester", { gap: "G14" }, async () => {
        x.require(receipt, "scoped exam request");
        const bundle = await releasedBundle();
        const log = await accessLog();
        for (const [action, actor] of [["inspect", investigator], ["working_copy", investigator], ["review", investigator],
          ["release", investigator], ["download", filing.officer]]) {
          const rows = log.filter((row) => row.action === action);
          assertEq(rows.length, 1, `one logged ${action}`);
          assertEq(rows[0].actor_id, actor, `who did the ${action}`);
          assertEq(rows[0].purpose, purpose, "recorded purpose");
          assertEq(rows[0].requested_by, filing.officer, "recorded requester");
          assertEq(rows[0].manifest_id, bundle.proof.manifest_id, "recorded file");
          assert(Date.parse(rows[0].created_at) >= Date.parse(receipt.requested_at), "recorded time");
        }
        assertEq(log.length, 5, "no other access to this file");
      });
      await x.check("the bank's request is on TFE's exam request log", { gap: "G14" }, async () => {
        x.require(receipt, "scoped exam request");
        if (intake.error) throw intake.error;
        pending(intake.row, filing, receipt);
        // The filing must read the same now, whatever happened to it since.
        const now = await rowById("exam_request", receipt.id);
        for (const field of ["id", "subject_ref", "requested_by", "requested_for", "window_days"]) {
          assertEq(now?.[field], receipt[field], `unchanged ${field}`);
        }
        for (const field of ["requested_at", "window_start", "window_end"]) {
          assertEq(Date.parse(now[field]), Date.parse(receipt[field]), `unchanged ${field}`);
        }
        const asked = await core().from("event").select("payload").eq("resource_id", receipt.id)
          .eq("code", "exam_request.requested").single();
        assert(!asked.error && asked.data?.payload.requested_by === filing.officer, "one request audit event");
        if (now.status === "pending") pending(await audit(receipt.id, filing), filing, receipt);
      });
    });

    await s.step("4", "TFE's compliance analyst checks completeness and releases it, without removing anything", ["TST-6"], async (x) => {
      await x.check("a release step with a completeness check", { gap: "G14" }, async () => {
        x.require(receipt && account && wire && alert, "request and complete Harbor fixture");
        const { request, reviewed, received } = await releasedBundle();
        x.require(win.length && contacts.length === 3 && referrals.length === 2, "complete Win and support sources");
        assertEq(request.reviewed_by, investigator, "TFE compliance checked completeness");
        assertEq(request.released_by, investigator, "the same analyst released it");
        assert(Date.parse(request.reviewed_at) <= Date.parse(request.released_at), "checked before release");
        requireFullRecord(JSON.parse(reviewed));
        assertEq(received, reviewed, "original reviewed export, nothing removed");
      });
    });

    await s.step("5", "the bank seat sees the full export and how long it took", ["TST-6"], async (x) => {
      await x.check("requested and fulfilled times are shown", { gap: "G14" }, async () => {
        x.require(receipt, "scoped exam request");
        const { request } = await releasedBundle();
        assertEq(Date.parse(request.requested_at), Date.parse(receipt.requested_at), "original filing date");
        assert(Date.parse(request.fulfilled_at) >= Date.parse(request.requested_at), "fulfilment after filing");
        assertEq(Date.parse(request.released_at), Date.parse(request.fulfilled_at), "fulfilled at release");
        assertEq(request.elapsed_ms, Date.parse(request.fulfilled_at) - Date.parse(request.requested_at), "how long it took");
      });
    });
  } finally {
    const facts = { run, name, harbor, account, wire, alert, order, receipt, contacts, referrals };
    for (const [k, v] of Object.entries(facts)) s.fact(k, v);
    if (wire) {
      const row = await rowById("wire_transfer", wire);
      assertEq(row?.originator?.account_id, account, "cleanup limited to this run's checking account");
      assertEq(row.amount, dollars(12_000), "cleanup limited to the prepared amount");
      if (row.status === "in_review") {
        const path = `/payments/wire/${wire}/limit-exception`;
        const note = await api("POST", path, { recommendation: "decline", reason: "E2E Harbor teardown" }, { key: c.analyst });
        assertEq(note.status, 201, "close unexpected test review");
        const decision = await api("POST", path + "/decision", { outcome: "decline", reason: "E2E test only" }, { key: c.bank });
        assertEq(decision.status, 200, "bank declines test instruction");
      } else if (row.status === "submitted") {
        const cancel = await api("POST", `/payments/wire/${wire}/cancel`, {}, { key: c.client });
        assertEq(cancel.body.status, "canceled", "withdraw the prepared wire");
      }
      assert(["canceled", "rejected"].includes((await rowById("wire_transfer", wire))?.status), "no open wire");
      assertEq(await rowById("bookkeeping_entry", "bke_" + wire + "_completed"), null, "no payment");
      await settledBalance(c.client, account, dollars(80_000), "original balance");
    }
  }
}
