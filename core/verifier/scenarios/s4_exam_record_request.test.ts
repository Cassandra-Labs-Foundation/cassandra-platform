// Scenario 4: the bank asks for a client's complete record (Harbor Analytics).
//
// Source: the RiverBank card's fourth scenario page (Notion, last edited
// 2026-12-01), added after Cynthia asked on 2026-11-24 for a compliance/audit
// scenario. Controls: TST-6, ONB-9, AI-5. Window: the last 90 days.
//
// Intake has its own receipt. Keep all original positions, including the
// separate bank reads. The export and G16 placeholders still require proof.
// Never call the legacy completion-only endpoint to simulate a file.
//
// Open question kept from the page: the flagged transaction is nine months old
// but the window is 90 days. The fixture's alert is today's, so the question is
// recorded as a decision, not measured.
import {
  type Any, api, assert, assertEq, Blocked, business, cast, core, dollars, eventCodes, prepareWire, rowById, scenario,
  settledBalance, show, uid,
} from "./support.ts";
import {
  audit, demoOnly, type Filing, officerId, pending, reopen, requestPath,
} from "../../../walks/harbor-request/evidence.ts";

const PAYEE = { name: "Northwind Data LLC", country: "US", routing_number: "021000021", account_number: "5512340000" };

scenario("s4", "scenario 4: the bank seat gets Harbor Analytics' complete 90-day record, logged and released by TFE", async (s) => {
  demoOnly();
  const c = await cast();
  const run = uid();
  const name = `Harbor Analytics Inc. ${run}`;
  const purpose = "sponsor bank BSA review";
  const reason = "Business verification complete, operating account approved";
  let harbor = "", account = "", wire = "", alert = "", verification = "";
  let receipt: Any, filing: Filing;
  const bank = { key: c.bankBsa };

  // The pending receipt is never an export. Keep the two original log
  // checks separate and never emit a completion event to satisfy either.
  async function releasedBundle() {
    const r = await api("GET", requestPath(harbor, receipt.id), undefined, bank);
    assertEq(r.status, 200, "bank retrieves released bundle");
    assertEq(r.body.id, receipt.id, "same request");
    assertEq(r.body.subject_ref, harbor, "same business");
    if (r.body.status === "pending") throw new Blocked("requires reviewed, released, retrievable export");
    assert(r.body.fulfilled_at && r.body.released_at && r.body.export, "no released artifact");
    for (const section of ["client_file", "account_decisions", "payments", "alerts", "referrals", "support_contacts", "ai_conversations"]) {
      assert(r.body.export[section] != null, "missing export section " + section);
    }
    return r.body;
  }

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
        account = application;
      });
      await x.check("a $12,000 wire is prepared and raises the large-movement alert", {}, async () => {
        x.require(account, "approved Harbor checking");
        const w = await prepareWire(c.client, account, dollars(12_000), PAYEE, "Data licence");
        if (w.status === 201 || w.status === 202) wire = w.body.id;
        assertEq(w.status, 201, `wire (${show(w)})`);
        assert(typeof w.body.id === "string" && w.body.id, "prepared instruction ID");
        console.log({ run, harbor, account, wire });
        const al = await core().from("bsa_alert").select("id").ilike("details", `%${wire}%`);
        assert(!al.error && al.data?.length, "no alert for the wire");
        alert = al.data![0].id;
      });
    });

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
        receipt = r.body;
        await reopen(c.bankBsa, filing, receipt);
        await reopen(c.compliance, filing, receipt);
      });
      await x.check("a record export can be logged with purpose and requester (today's nearest route)", { gap: "G14" }, async () => {
        x.require(receipt, "scoped exam request");
        const bundle = await releasedBundle();
        assertEq(bundle.requested_for, purpose, "export purpose");
        assertEq(bundle.requested_by, filing.officer, "export requester");
        assert((await eventCodes("membership:" + harbor)).includes("record.bulk_export.completed"), "export log");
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
      });
      await x.check("payments: every payment of this client listed", { gap: "G16" }, async () => {
        x.require(wire, "Harbor wire");
        const r = await api("GET", `/wire-transfers?account_id=${account}`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, `list (${show(r)})`);
        const rows = (r.body.data ?? []) as { id: string; account_id?: string }[];
        assert(rows.some((w) => w.id === wire), "the client's wire is not in the list");
        assert(rows.every((w) => w.account_id === account), "the list is not filtered to this client");
      });
      await x.check("alerts: the client's alerts read by the bank seat", { gap: "G16" }, async () => {
        x.require(alert, "Harbor alert");
        const r = await api("GET", `/bsa/alerts?subject_ref=${account}`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, `alerts (${show(r)})`);
        assert(r.body.data?.some((row: Any) => row.id === alert), "alert raised on the Harbor payment");
      });
      await x.check("referrals: the client's referrals read by the bank seat", { gap: "G16" }, async () => {
        x.require(harbor, "Harbor entity");
        const r = await api("GET", `/referrals?subject_ref=${harbor}`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, `referrals (${show(r)})`);
      });
      await x.check("support contacts: the client's support history read by the bank seat", { gap: "G16" }, async () => {
        x.require(harbor, "Harbor entity");
        const r = await api("GET", `/support/contacts?subject_ref=${harbor}`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, `support contacts (${show(r)})`);
      });
      await x.check("Win logs: the client's AI conversations", { gap: "G14", controls: ["AI-5"] }, async () => {
        x.require(harbor, "Harbor entity");
        const r = await api("GET", `/ai/conversations?subject_ref=${harbor}`, undefined, { key: c.bankBsa });
        assertEq(r.status, 200, `AI conversations (${show(r)})`);
      });
      await x.check("one bundled export with every section", { gap: "G14" }, async () => {
        x.require(receipt && account && wire && alert, "request and complete Harbor fixture");
        const bundle = await releasedBundle();
        assert(bundle.export.payments.some((p: Any) => p.id === wire), "requested payment");
        assert(bundle.export.alerts.some((a: Any) => a.id === alert), "related alert");
      });
    });

    await s.step("3", "the request itself is logged: who asked, what for and when", ["TST-6"], async (x) => {
      await x.check("the export log names purpose and requester", { gap: "G14" }, async () => {
        x.require(receipt, "scoped exam request");
        await releasedBundle();
        const event = await core().from("event").select("payload").eq("code", "record.bulk_export.completed")
          .eq("resource_id", `membership:${harbor}`).single();
        assert(!event.error && event.data, "one Harbor export log");
        assertEq(event.data!.payload.purpose, purpose, "recorded purpose");
        assertEq(event.data!.payload.requested_by, filing.officer, "recorded requester");
      });
      await x.check("the bank's request is on TFE's exam request log", { gap: "G14" }, async () => {
        x.require(receipt, "scoped exam request");
        pending(await audit(receipt.id, filing), filing, receipt);
      });
    });

    await s.step("4", "TFE's compliance analyst checks completeness and releases it, without removing anything", ["TST-6"], async (x) => {
      await x.check("a release step with a completeness check", { gap: "G14" }, async () => {
        x.require(receipt && account && wire && alert, "request and complete Harbor fixture");
        const review = await api("GET", requestPath(harbor, receipt.id), undefined, { key: c.compliance });
        assertEq(review.status, 200, "TFE reopens the request");
        x.require(review.body.completeness_checked && review.body.export, "TFE's reviewed complete artifact");
        const r = await api("POST", `/exam-requests/${receipt.id}/release`, { completeness_checked: true }, { key: c.compliance });
        assertEq(r.status, 200, `release (${show(r)})`);
      });
    });

    await s.step("5", "the bank seat sees the full export and how long it took", ["TST-6"], async (x) => {
      await x.check("requested and fulfilled times are shown", { gap: "G14" }, async () => {
        x.require(receipt, "scoped exam request");
        const bundle = await releasedBundle();
        assertEq(Date.parse(bundle.requested_at), Date.parse(receipt.requested_at), "original filing date");
        assert(Date.parse(bundle.fulfilled_at) >= Date.parse(bundle.requested_at), "fulfilment after filing");
      });
    });
  } finally {
    for (const [k, v] of Object.entries({ run, name, harbor, account, wire, alert, receipt })) s.fact(k, v);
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
});
