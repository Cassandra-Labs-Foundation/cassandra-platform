// Provisional. See walks/summit-acceptance.
// Use this run's own company, sessions, receipt and postings. Never import
// evidence from the separate placements walk or issue an approval or payment.
// The prepared DR-77 order stays reserved for the staff review of this run.
import {
  type Any, api, assert, assertEq, Blocked, core, dollars, eventCodes, prepareWire, rowById, scenario, settledBalance,
} from "./support.ts";
import { brightProject } from "./bright_clients.ts";
import { exclude, makeSummit, placeOnce, read, signed, unsigned } from "../../../walks/summit-placements/check.ts";
import { paymentAccess } from "../../../walks/summit-payments/access.ts";
import { reservation } from "../../../walks/summit-payments/check.ts";

// The sweep-only mandate supplies no payment sessions. Step 6 obtains them
// separately for the same two identities, after proving sweep access fails.
type Case = Awaited<ReturnType<typeof makeSummit>> & {
  paymentSessions?: { dan: string; lily: string };
};
const initial = dollars(6_000_000), reserve = dollars(240_000), invoice = dollars(1_200_000);
const delta = { name: "Delta Research LLC", country: "US", routing_number: "021000021", account_number: "9900112233" };
const dated = (v: string) => Number.isFinite(Date.parse(v));

async function active(a: Case, seat: Case["dan"] | Case["lily"], role: string) {
  const r = await api("GET", "/client-sessions/current", undefined, { key: seat.key });
  assertEq(r.status, 200, "reopen personal session");
  assertEq(r.body.status, "active", "approved grant required");
  assertEq(r.body.entity_id, a.summit, "Summit only");
  assertEq(r.body.account_id, a.account, "approved account only");
  assertEq(r.body.person_entity_id, seat.person, "bound person");
  assertEq(r.body.role, role, "bound role");
  assert(r.body.session_id && Date.parse(r.body.expires_at) > Date.now(), "unexpired session");
  return r.body;
}

function screened(screen: Any, query: string, reference: string, wire?: string) {
  assert(screen?.query === query && dated(screen.checked_at) && !screen.simulated && !screen.attested_by &&
    Array.isArray(screen.matches) && screen.matches.length === 0, "dated name check with no matches");
  for (const [file, name] of [[screen.primary, "SDN.CSV"], [screen.aliases, "ALT.CSV"]]) {
    assert(file?.url === "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/" + name &&
      /^[a-f0-9]{64}$/.test(file.sha256) && file.records > 0, "source-backed screening");
  }
  assertEq(reference, "OFAC-SDN:" + (wire ? wire + ":" : "") + screen.primary.sha256 + ":" + screen.aliases.sha256, "same screening sources");
}

async function funded(a: Case) {
  const { c, account, summit, receipt, dan, lily } = a;
  assert(account && summit && receipt && dan.person && lily.person && dan.person !== lily.person, "separate client identities");
  assertEq(new Set([c.client, c.bank, c.analyst, dan.key, lily.key]).size, 5, "distinct credentials");
  const opening = await rowById("account_opening", account);
  const saved = await rowById("account", account);
  for (const item of [opening, saved]) {
    assertEq(item?.status, "open", "approved checking");
    assertEq(item.entity_id, summit, "legal owner");
    assertEq(item.account_type, "checking", "operating product");
  }
  assertEq(opening.opening_deposit_cents, null, "no seeded funds");
  assert(!opening.identity_hold && opening.approved_by && dated(opening.approved_at), "saved bank decision");
  assertEq((await rowById("api_token", opening.approved_by))?.actor_type, "cu_admin", "bank approval");
  assert((await eventCodes(account)).includes("account.opening.approved"), "approval event");
  const one = await core().from("inbound_wire").select("*").eq("account_id", account).single();
  const credit = one.data;
  assert(!one.error && credit?.id === receipt && credit.provenance === "demo", "one demo bank receipt");
  assertEq(credit!.status, "credited", "posted separately");
  assertEq(credit!.amount_cents, initial, "entire round");
  assertEq(credit!.activity_result, "within_expectation", "expected funding");
  assert(credit!.transaction_id && !credit!.alert_id &&
    Date.parse(opening.approved_at) <= Date.parse(credit!.reviewed_at) &&
    Date.parse(credit!.reviewed_at) <= Date.parse(credit!.credited_at), "reviewed and funded after approval");
  assert(credit!.ofac_result === "clear" && !credit!.simulated && !credit!.attested_by, "sender screening");
  screened(credit!.screening, "E2ESUMMITSERIESAINVESTOR", credit!.screening_reference);
  const audit = await core().from("event").select("payload,provenance").eq("resource_id", "inbound_wire:" + receipt)
    .eq("code", "inbound_wire.credited").single();
  const p = audit.data?.payload;
  assert(!audit.error && audit.data?.provenance === "demo" && p?.amount_cents === initial &&
    (p.transaction_id ?? p.blnk_transaction_id) === credit!.transaction_id, "one independently linked credit event");
  await settledBalance(c.client, account, initial, "funded operating balance");
  const first = await active(a, dan, "administrator");
  const second = await active(a, lily, "approver");
  assert(first.session_id !== second.session_id, "independent sessions");
  assertEq(first.scope, "sweep", "Dan's sweep grant");
  assertEq(second.scope, "sweep", "Lily's sweep grant");
  return {
    id: receipt, sender: credit!.originator.name, reviewed: credit!.reviewed_at,
    approved: opening.approved_at, credited: credit!.credited_at, posting: credit!.transaction_id,
    amount_cents: credit!.amount_cents,
  };
}

// A retained company check must precede bank approval. Never invoke the
// simulated adapter or interpret the sweep mandate as a KYB decision.
async function companyReceipt(summit: string, approved: string) {
  const { data: row, error } = await core().from("verification").select("*")
    .eq("entity_id", summit).eq("provider", "middesk").lte("created_at", approved)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  assert(!error, "read Summit's corporate verification history");
  const proof = typeof row?.provider_result === "string" ? JSON.parse(row.provider_result) : row?.provider_result;
  if (!row?.id || !proof?.id || "simulated" in proof || "attested_by" in proof || !row.screening_reference) {
    throw new Blocked("No independent company verification and screening receipt before approval");
  }
  assertEq(row.status, "approved", "company verification");
  assertEq(row.ofac_result, "clear", "company screening");
  return row.id;
}

function positions(body: Any, count: number) {
  assert(Array.isArray(body.placements) && body.placements.length === count, "exact number of program banks");
  const banks = new Set<string>();
  for (const p of body.placements) {
    assert(/^program_bank_([1-9]|1[0-9]|2[0-5])$/.test(p.program_bank) &&
      p.program_bank !== "program_bank_7" && !banks.has(p.program_bank), "distinct eligible bank");
    assertEq(p.amount_cents, reserve, "exact placement");
    banks.add(p.program_bank);
  }
  assertEq(body.operating_balance_cents, reserve, "operating balance");
  assertEq(body.sweep_balance_cents, count * reserve, "sweep balance");
  assertEq(body.total_balance_cents, (count + 1) * reserve, "combined balance");
  return banks;
}

async function noWire(account: string) {
  const rows = await core().from("wire_transfer").select("id").eq("originator->>account_id", account);
  assert(!rows.error && rows.data?.length === 0, "no prior or unauthorized order on this account");
}

async function pending(a: Case, id: string) {
  const saved = await rowById("wire_transfer", id);
  assertEq(saved?.originator?.account_id, a.account, "Summit's operating account");
  assertEq(saved.amount, invoice, "Delta principal");
  assertEq(saved.beneficiary?.name, delta.name, "correct vendor");
  assertEq(saved.status, "submitted", "awaiting second person");
  assertEq(saved.dual_control_status, "required", "dual control required");
  const approval = await rowById("payment_approval", "appr_wire_transfer_" + id);
  assertEq(approval?.prepared_by_person, a.dan.person, "Dan prepared it");
  assert(!approval.approved_by_person && !approval.approved_by && !approval.approved_at, "unapproved");
  const screen = saved.beneficiary_screening;
  assertEq(screen?.result, "clear", "screened Delta");
  screened(screen, "DELTARESEARCHLLC", screen.reference, id);
  assertEq(await rowById("bookkeeping_entry", "bke_" + id + "_completed"), null, "no completed posting");
  const codes = await eventCodes("wire_transfer:" + id);
  assert(codes.includes("wire_transfer.submitted") && !codes.includes("wire_transfer.completed"), "submitted only");
  return { saved, codes };
}

scenario("s3", "scenario 3 (post-pilot): Summit Bio sweeps above $240,000 across 24 program banks and pays from it", async (s) => {
  const previous = Deno.env.get("CONTRACT_SINGLE_SEND");
  Deno.env.set("CONTRACT_SINGLE_SEND", "1");
  let a!: Case;
  let enrollment = "", runId = "", wire = "";
  let before = new Set<string>();
  let fundingVerified = false, routed = false;
  try {
    await s.step("0", "existing approved Summit Bio operating account funded separately", [], async (x) => {
      await x.check("Summit Bio is verified, bank-approved, funded once for $6M and accessible to both sweep users", {
        assume: "Existing demo customer. Approved access and funding do not prove independent company verification.",
      }, async () => {
        if (Deno.env.get("SUMMIT_POST_PILOT_DEMO") !== "1") throw new Blocked("Explicit post-pilot demo opt-in required");
        brightProject();
        a = await makeSummit();
        const receipt = await funded(a);
        const { run, name, summit, account } = a;
        for (const [k, v] of Object.entries({ run, name, summit, account, receipt })) s.fact(k, v);
        fundingVerified = true;
        s.fact("companyReceipt", await companyReceipt(summit, receipt.approved));
      });
    });

    await s.step("1", "Dan reviews the disclosure before signing", ["MKT-2", "MKT-3"], async (x) => {
      const refused = await x.check("enrolment without the signed disclosure is refused", { gap: "G13" }, async () => {
        x.require(fundingVerified, "independently approved, funded checking and active signer grants");
        await unsigned(a);
      });
      await x.check("enrolment with Dan's signed disclosure and $240,000 reserve is persisted", { gap: "G13" }, async () => {
        x.require(refused, "unsigned refusal");
        enrollment = await signed(a);
        assert(enrollment, "saved enrollment");
        s.fact("enrollment", enrollment);
      });
    });
    await s.step("2", "Dan excludes Program Bank 7", ["MKT-3"], async (x) => {
      await x.check("the exclusion remains on this enrollment", { gap: "G13" }, async () => {
        x.need("1");
        await exclude(a, enrollment);
      });
    });
    await s.step("3", "end of day, the bank moves $5,760,000 in the demo ledger", ["REC-2"], async (x) => {
      await x.check("bank-only posting to 24 different eligible banks at $240,000 each", { gap: "G13" }, async () => {
        x.need("2");
        runId = await placeOnce(a);
        assert(runId, "posted run id");
        s.fact("sweepRun", runId);
        s.fact("asOf", a.asOf);
      });
    });
    await s.step("4", "Dan reopens the $6M total and each placement", ["MKT-3"], async (x) => {
      await x.check("Dan reads $240,000 operating, $5,760,000 swept and all 24 positions", { gap: "G13" }, async () => {
        x.need("3");
        const body = await read(a, runId);
        assertEq(body.account_id, a.account, "same account");
        assertEq(body.run_id, runId, "same posted run");
        assertEq(body.enrollment?.id, enrollment, "same enrollment");
        before = positions(body, 24);
        s.fact("version", body.enrollment.disclosure_version);
      });
    });
    await s.step("5", "daily reconciliation by program bank", ["REC-2", "REC-3"], async (x) => {
      await x.check("compare core, network and TFE and assign each discrepancy", { gap: "G13" }, () => {
        x.need("3");
        throw new Blocked("No independent network report, TFE source and owned-difference evidence for this posted run");
      });
    });

    // Reconciliation is a parallel obligation. Never substitute the partner,
    // a staff token or the opening funds for Dan and the posted sweep.
    await s.step("6", "Dan requests $1.2M for Delta Research", ["PAY-2", "PAY-3"], async (x) => {
      const waiting = await x.check("screened Delta wire waits for a second person", {}, async () => {
        x.need("4");
        assertEq((await active(a, a.dan, "administrator")).scope, "sweep", "no implicit payment authority");
        await noWire(a.account);
        // A sweep-only permission can prove a denial, never a successful order.
        const purpose = "Research contract, invoice DR-77";
        const refused = await prepareWire(a.dan.key, a.account, invoice, delta, purpose);
        assert([403, 404].includes(refused.status), "sweep-only user must be denied wire preparation");
        await noWire(a.account);
        await read(a, runId);
        s.fact("sweepOnlyDenial", { status: refused.status, unchangedRun: runId, orders: 0 });
        // Blocked while the core has no separate payment grant to give.
        a.paymentSessions = await paymentAccess(a);
        const { dan, lily } = a.paymentSessions;
        assert(dan && lily && new Set([a.dan.key, a.lily.key, a.c.bank, a.c.analyst, a.c.client, dan, lily]).size === 7,
          "distinct customer payment sessions");
        const session = await active(a, { ...a.dan, key: dan }, "administrator");
        assertEq(session.scope, "wire_prepare", "independent payment authority");
        const r = await prepareWire(dan, a.account, invoice, delta, purpose);
        assertEq(r.status, 201, "prepare only");
        assert(r.body.id && r.body.status === "submitted", "saved request");
        await pending(a, r.body.id);
        wire = r.body.id;
        s.fact("wire", wire);
      });
      routed = await x.check("Summit's own limit routes the request directly to Lily", { gap: "G1" }, async () => {
        x.require(waiting, "screened order prepared by Dan");
        const { saved } = await pending(a, wire);
        const profile = await api("GET", "/records/cdd-profiles?entity_id=" + a.summit, undefined, { key: a.c.bank });
        assertEq(profile.status, 200, "bank reads client limit");
        assertEq(profile.body.data?.[0]?.per_wire_limit_cents, invoice, "authorized amount");
        assertEq(saved.limit_cents, invoice, "same limit on order");
        if (!a.paymentSessions) throw new Blocked("separate payment authority missing");
        const key = a.paymentSessions.lily;
        const lily = await active(a, { ...a.lily, key }, "approver");
        x.require(lily.scope === "wire_approve", "separate client payment grant for Lily");
        const view = await api("GET", "/wire-transfers/" + wire, undefined, { key });
        assertEq(view.status, 200, "Lily's own payment access");
        assert(view.body.account_id === a.account && view.body.amount_cents === invoice &&
          view.body.status === "submitted" && view.body.dual_control_status === "required" && !view.body.limit_exception,
          "exact unexceptional payment in Lily's approval queue");
      });
      await x.check("the $1.2M reservation actually draws on this sweep", { gap: "G13" }, async () => {
        x.require(waiting, "screened order prepared by Dan");
        const { saved } = await pending(a, wire);
        assert(saved.blnk_transaction_id, "saved reservation");
        x.require(a.paymentSessions, "separate payment sessions");
        const held = await reservation(a, runId, wire, a.paymentSessions!);
        assert(held.placements.length > 0, "beyond the $240,000 operating balance");
        s.fact("reservation", held);
      });
    });
    await s.step("7", "Lily approves, the wire goes out and five placements return", ["PAY-2"], async (x) => {
      const direct = await x.check("no limit hold or release override in the submitted wire history", {}, async () => {
        x.require(routed && wire, "Dan's order routed directly under the applicable limit");
        const { codes } = await pending(a, wire);
        assert(!codes.some((e) => /held|limit_exception/.test(e)), "unexpected hold or override");
        assertEq(await rowById("event", "evt_" + wire + "_held"), null, "no held event");
      });
      const paid = await x.check("Lily independently approves before release and Delta receives $1.2M", {}, async () => {
        x.need("6");
        x.require(direct, "direct submission without a limit override");
        const approval = await rowById("payment_approval", "appr_wire_transfer_" + wire);
        if (!approval?.approved_at) {
          const order = await api("GET", "/wire-transfers/" + wire, undefined, { key: a.paymentSessions!.lily });
          if (order.body.callback_required) {
            throw new Blocked("Lily cannot approve a first wire to Delta until operations file a real callback. None exists");
          }
        }
        x.require(approval?.approved_at, "independent demo approval by Lily");
        assertEq(approval.prepared_by_person, a.dan.person, "Dan prepared");
        assertEq(approval.approved_by_person, a.lily.person, "Lily approved");
        assert(dated(approval.approved_at), "approval time");
        const saved = await rowById("wire_transfer", wire);
        assertEq(saved?.status, "completed", "completed wire");
        assertEq(saved.beneficiary?.name, delta.name, "Delta beneficiary");
        assertEq(saved.amount, invoice, "amount sent");
        throw new Blocked("No independent demo release, ordered posting and recipient settlement evidence. No dispatch permitted here");
      });
      await x.check("five linked $240,000 returns leave $4.8M and 19 eligible positions", { gap: "G13" }, async () => {
        x.require(paid, "Lily's approval and Delta settlement");
        const after = await api("GET", "/accounts/" + a.account + "/sweep", undefined, { key: a.dan.key });
        assertEq(after.status, 200, "Dan reopens sweep");
        assertEq(after.body.account_id, a.account, "Debited Summit account");
        const remaining = positions(after.body, 19);
        assertEq([...before].filter((bank) => !remaining.has(bank)).length, 5, "five original placements returned");
        throw new Blocked("Need five individually linked return postings under the signed allocation convention");
      });
    });
    await s.step("8", "credited interest and issued statement", ["MKT-3"], async (x) => {
      const issued = await x.check("month-end statement comes from the actual closed period", {}, async () => {
        x.need("7");
        const paid = await rowById("wire_transfer", wire);
        x.require(paid?.status === "completed" && dated(paid.created_at), "dated settled order");
        const period = new Date(paid.created_at).toISOString().slice(0, 7);
        const id = "stmt_" + a.account + "_" + period;
        const statement = await rowById("statement", id);
        x.require(statement?.issued_at, "bank-issued statement for the actual month");
        assert(dated(statement.issued_at) && Date.parse(statement.issued_at) > Date.parse(paid.created_at), "after order");
        const event = await rowById("event", "ev_" + id + "_iss");
        assertEq(event?.code, "statement.issued", "saved issuance");
        const interest = Number(statement.interest_paid_cents);
        assert(Number.isSafeInteger(interest) && interest > 0, "positive monthly interest");
        assertEq(Number(statement.closing_balance_cents), initial - invoice + interest, "statement closing balance");
        throw new Blocked("Require bank source and closed-period ledger provenance. Caller-supplied totals are insufficient");
      });
      await x.check("per-bank interest and principal agree with the approved rate and credited ledger", { gap: "G13" }, () => {
        x.require(issued, "issued statement for this period");
        x.need("5");
        throw new Blocked("Missing bank-approved rate history, per-bank accruals and credits, final reconciliation and closure");
      });
    });
  } finally {
    try {
      if (a) await a.close();
    } finally {
      if (previous === undefined) Deno.env.delete("CONTRACT_SINGLE_SEND");
      else Deno.env.set("CONTRACT_SINGLE_SEND", previous);
    }
  }
});
