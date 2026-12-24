// Scenario 4: the bank asks for a client's complete record (Harbor Analytics).
//
// Source: the RiverBank card's fourth scenario page (Notion, last edited
// 2026-12-01), added after Cynthia asked on 2026-11-24 for a compliance/audit
// scenario. Controls: TST-6, ONB-9, AI-5. Window: the last 90 days.
//
// Scored part by part. The core has no single request-and-export (G14):
// /exam-requests is a PLACEHOLDER name, to be declared in core/core-api.yaml
// first. But most of the record already exists piece by piece, so step 2
// checks each section the story lists, read with the BANK's own token: can the
// bank seat get this part today, by itself? Where the data exists but only a
// database reader sees it, that is G16 (no client-level read for the bank).
// The routes named in G16 checks (/bsa/alerts, /referrals, /support/contacts,
// /ai/conversations, ?account_id= on /wire-transfers) are placeholders too.
//
// Open question kept from the page: the flagged transaction is nine months old
// but the window is 90 days. The fixture's alert is today's, so the question is
// recorded as a decision, not measured.
import { api, assert, assertEq, business, cast, core, dollars, prepareWire, scenario, show, uid, verify } from "./support.ts";

const PAYEE = { name: "Northwind Data LLC", country: "US", routing_number: "021000021", account_number: "5512340000" };

scenario("s4", "scenario 4: the bank seat gets Harbor Analytics' complete 90-day record, logged and released by TFE", async (s) => {
  const c = await cast();
  const run = uid();
  let harbor = "", account = "", wire = "", request = "";

  await s.step("0", "fixture: Harbor Analytics with an account, a payment and a flagged movement over $10,000", [], async (x) => {
    await x.check("Harbor is verified and its account opened", {}, async () => {
      harbor = await business(c.client, `Harbor Analytics Inc. ${run}`);
      await verify(c.client, harbor, "middesk");
      const a = await api("POST", "/accounts", {
        entity_id: harbor, account_type: "checking", opening_deposit_cents: dollars(80_000),
      }, { key: c.client });
      assertEq(a.status, 201, `account (${show(a)})`);
      account = String(a.body.id);
      assertEq(a.body.status, "pending", "bank approval required before funding");
      const decision = await api("POST", `/account-openings/${account}/approve`,
        { reason: "Business verification complete, operating account approved" }, { key: c.bank });
      assertEq(decision.status, 200, `bank approval (${show(decision)})`);
      assertEq(decision.body.status, "open", "operating account available");
    });
    await x.check("a $12,000 wire is prepared and raises the large-movement alert", {}, async () => {
      const w = await prepareWire(c.client, account, dollars(12_000), PAYEE, "Data licence");
      assertEq(w.status, 201, `wire (${show(w)})`);
      wire = String(w.body.id);
      const al = await core().from("bsa_alert").select("id").ilike("details", `%${wire}%`);
      assert((al.data ?? []).length > 0, `no alert for the wire (${al.error?.message ?? "0 rows"})`);
    });
  });

  await s.step("1", "the bank's BSA officer requests Harbor's full record for the last 90 days", ["TST-6"], async (x) => {
    await x.check("the request is recorded with who asked, for what and the window", { gap: "G14" }, async () => {
      const r = await api("POST", "/exam-requests", {
        subject_ref: harbor, window_days: 90, requested_for: "sponsor bank BSA review",
      }, { key: c.bankBsa });
      assertEq(r.status, 201, `record request (${show(r)})`);
      request = String(r.body.id ?? r.body.data?.id);
    });
    await x.check("a record export can be logged with purpose and requester (today's nearest route)", {}, async () => {
      const r = await api("POST", `/members/${harbor}/records/export`, {
        purpose: "sponsor bank BSA review", requested_by: "Bank BSA Officer",
      }, { key: c.analyst });
      assertEq(r.status, 201, `export log (${show(r)})`);
    });
  });

  await s.step("2", "each part of the record is available to the bank seat", ["TST-6", "ONB-9", "AI-5"], async (x) => {
    x.require(account && wire, "Harbor's account and payment");
    await x.check("client file: the entity record", { controls: ["ONB-9"] }, async () => {
      const r = await api("GET", `/entities/${harbor}`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `entity (${show(r)})`);
    });
    await x.check("client file: the identity checks run on it", { controls: ["ONB-9"] }, async () => {
      const r = await api("GET", `/entities/${harbor}/verifications`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `verifications (${show(r)})`);
    });
    await x.check("the account itself", {}, async () => {
      const r = await api("GET", `/accounts/${account}`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `account (${show(r)})`);
    });
    await x.check("account decisions: who approved opening it, and why", { gap: "G3", controls: ["ONB-9"] }, async () => {
      const r = await api("GET", `/accounts/${account}`, undefined, { key: c.bankBsa });
      assert(r.body.approved_by ?? r.body.decision, `no opening decision on the account (${show(r)})`);
    });
    await x.check("payments: one payment read by id", {}, async () => {
      const r = await api("GET", `/wire-transfers/${wire}`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `wire (${show(r)})`);
    });
    await x.check("payments: every payment of this client listed", { gap: "G16" }, async () => {
      const r = await api("GET", `/wire-transfers?account_id=${account}`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `list (${show(r)})`);
      const rows = (r.body.data ?? []) as { id: string; account_id?: string }[];
      assert(rows.some((w) => w.id === wire), "the client's wire is not in the list");
      assert(rows.every((w) => w.account_id === account), "the list is not filtered to this client");
    });
    await x.check("alerts: the client's alerts read by the bank seat", { gap: "G16" }, async () => {
      const r = await api("GET", `/bsa/alerts?subject_ref=${account}`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `alerts (${show(r)})`);
    });
    await x.check("referrals: the client's referrals read by the bank seat", { gap: "G16" }, async () => {
      const r = await api("GET", `/referrals?subject_ref=${harbor}`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `referrals (${show(r)})`);
    });
    await x.check("support contacts: the client's support history read by the bank seat", { gap: "G16" }, async () => {
      const r = await api("GET", `/support/contacts?subject_ref=${harbor}`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `support contacts (${show(r)})`);
    });
    await x.check("Win logs: the client's AI conversations", { gap: "G14", controls: ["AI-5"] }, async () => {
      const r = await api("GET", `/ai/conversations?subject_ref=${harbor}`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `AI conversations (${show(r)})`);
    });
    await x.check("one bundled export with every section", { gap: "G14" }, async () => {
      const r = await api("GET", `/exam-requests/${request}`, undefined, { key: c.bankBsa });
      assertEq(r.status, 200, `export (${show(r)})`);
      for (const part of ["client_file", "account_decisions", "payments", "alerts", "referrals", "support_contacts", "ai_conversations"]) {
        assert(part in (r.body.export ?? {}), `export section ${part}`);
      }
    });
  });

  await s.step("3", "the request itself is logged: who asked, what for and when", ["TST-6"], async (x) => {
    await x.check("the export log names purpose and requester", {}, async () => {
      const r = await core().from("event").select("payload").eq("code", "record.bulk_export.completed")
        .eq("resource_id", `membership:${harbor}`);
      const p = (r.data ?? [])[0]?.payload as { purpose?: string; requested_by?: string } | undefined;
      assert(p?.purpose && p?.requested_by, `no export log for Harbor (${r.error?.message ?? JSON.stringify(r.data)})`);
    });
    await x.check("the bank's request is on TFE's exam request log", { gap: "G14" }, async () => {
      const r = await core().from("event").select("code").eq("resource_id", request);
      assert((r.data ?? []).some((e: { code: string }) => e.code.startsWith("exam_request.")), "no exam request log");
    });
  });

  await s.step("4", "TFE's compliance analyst checks completeness and releases it, without removing anything", ["TST-6"], async (x) => {
    await x.check("a release step with a completeness check", { gap: "G14" }, async () => {
      const r = await api("POST", `/exam-requests/${request}/release`, { completeness_checked: true }, { key: c.compliance });
      assertEq(r.status, 200, `release (${show(r)})`);
    });
  });

  await s.step("5", "the bank seat sees the full export and how long it took", ["TST-6"], async (x) => {
    await x.check("requested and fulfilled times are shown", { gap: "G14" }, async () => {
      const r = await api("GET", `/exam-requests/${request}`, undefined, { key: c.bankBsa });
      assert(r.body.fulfilled_at && r.body.requested_at, `no fulfilment time (${show(r)})`);
    });
  });
  for (const [k, v] of Object.entries({ run, harbor, account, wire })) s.fact(k, v);
});
