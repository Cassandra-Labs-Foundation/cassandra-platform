// Read, list, simulate and control-results flows: what a partner (and
// operations) can read back after money has moved, and what those reads must
// REFUSE. Closes the user-observable gaps the stubbed unit files
// core/supabase/functions/api/{reads,happy_paths,simulate,controls}.test.ts
// left after the rail flows (see ledger/{reads,happy_paths,simulate,controls}.md).
//
// The partner onboards fresh people and accounts. For D23 only, two
// temporary archives let us read another partner's rejected instructions
// without picking up unrelated data or changing the active partner.
import { API } from "../contract/helpers.ts";
import { actor, type Any, api, assert, assertEq, core, flow, personaName, uid } from "./helpers.ts";

const RICH = 5_000_000; // $50,000
const BROKE = 10_000; // $100
const US_BENEFICIARY = { name: "Acme Corp", country: "US", routing_number: "021000021" };
const COUNTERPARTY = { name: "Acme Vendor", routing_number: "021000021", account_number: "123456789" };

const show = (r: { body: Any }) => JSON.stringify(r.body).slice(0, 300);

async function newPerson(partner: string): Promise<string> {
  const e = await api("POST", "/entities", {
    type: "person", name: personaName(), date_of_birth: "1990-03-14",
    address: "300 Elm St, Springfield, IL 62701",
  }, { key: partner });
  assertEq(e.status, 201, `create entity (${show(e)})`);
  return String(e.body.id);
}

async function onboard(partner: string, openingCents: number): Promise<string> {
  const entity = await newPerson(partner);
  const a = await api("POST", "/accounts", {
    entity_id: entity, account_type: "checking", opening_deposit_cents: openingCents,
  }, { key: partner });
  assertEq(a.status, 201, `open account (${show(a)})`);
  return String(a.body.id);
}

async function homePartner(): Promise<string> {
  const inst = await core().from("instance").select("id").limit(1).single();
  const p = await core().from("partner").select("id")
    .eq("status", "active").eq("instance_id", inst.data!.id).order("id").limit(1).single();
  assert(!p.error, `partner lookup: ${p.error?.message}`);
  return String(p.data!.id);
}

/** the partner_id the DB holds for each id (the API never echoes it) */
async function ownersOf(table: string, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const r = await core().from(table).select("partner_id").in("id", ids);
  assert(!r.error, `${table} read: ${r.error?.message}`);
  return new Set((r.data ?? []).map((x: Any) => String(x.partner_id)));
}

const idsOf = (r: { body: Any }): string[] => (r.body.data ?? []).map((x: Any) => String(x.id));

// D18 permits one active partner per instance. Seed retained records for
// this read-only exercise, never a second active owner or a ledger movement.
async function withRailArchive(instance: string, includeAch: boolean, read: (archive: {
  wire: string; ach: string; account: string; purpose: string; run: string;
}) => Promise<void>) {
  const run = uid();
  const owner = `ptnr_d23_${run}`, entity = `ent_d23_${run}`, account = `acct_d23_${run}`;
  const wire = crypto.randomUUID(), ach = crypto.randomUUID();
  const purpose = `E2E D23 Maple Parts order ${run}`;
  const label = `E2E D23 archive ${run}`;
  const rows: [string, Any][] = [
    ["partner", { id: owner, name: label, instance_id: instance, status: "offboarded" }],
    ["entity", { id: entity, partner_id: owner, name: label, type: "business", status: "archived" }],
    ["account", {
      id: account, partner_id: owner, entity_id: entity, status: "closed", account_type: "checking", balance: 0,
    }],
    ["wire_transfer", {
      id: wire, partner_id: owner, amount: 500_000, originator: { account_id: account },
      beneficiary: { ...US_BENEFICIARY, name: "Maple Parts Co." }, purpose,
      status: "rejected", dual_control_status: "rejected",
    }],
  ];
  if (includeAch) rows.push(["ach_transfer", {
    id: ach, partner_id: owner, amount: 500_000, originator: { account_id: account },
    counterparty: COUNTERPARTY, status: "rejected", dual_control_status: "unassessed",
  }]);
  const created: [string, string][] = [];
  try {
    for (const [table, row] of rows) {
      const result = await core().from(table).insert(row).select("id").single();
      assert(!result.error && result.data?.id === row.id, `seed D23 ${table} for ${owner} (${result.error?.message})`);
      created.push([table, row.id]);
    }
    await read({ wire, ach, account, purpose, run });
  } finally {
    const failures: string[] = [];
    for (const [table, id] of created.reverse()) {
      const guard = table === "partner" ? ["name", label] : ["partner_id", owner];
      const result = await core().from(table).delete().eq("id", id).eq(guard[0], guard[1]).select("id").single();
      if (result.error || result.data?.id !== id) failures.push(`${table} ${id}`);
    }
    assertEq(failures.length, 0, `D23 cleanup ${owner}: ${failures.join(", ")}`);
  }
}

// ===========================================================================
// 1. rail lists: partner-confined, per-rail vocabulary, 404 for the unshowable
// ===========================================================================

flow("reads: rail lists are confined to the partner, check each rail's own vocabulary, and 404 what they cannot show", async (t) => {
  const partner = await actor("partner");
  let home = "";
  let rich = "";
  let broke = "";
  let heldWire = "";
  let rejectedWire = "";
  let rejectedAch = "";
  let declinedCard = "";

  await t.step("fixtures: a partner onboards a funded and an unfunded member", async () => {
    home = await homePartner();
    rich = await onboard(partner, RICH);
    broke = await onboard(partner, BROKE);
  });

  await t.step("the partner moves money on every rail: a held wire, and NSF refusals on wire, ACH and card", async () => {
    const w = await api("POST", "/payments/wire/prepare", {
      source_account_id: rich, amount_cents: 150_000, beneficiary: US_BENEFICIARY, purpose: "reads: held wire",
    }, { key: partner });
    assertEq(w.status, 201, `held wire (${show(w)})`);
    heldWire = String(w.body.id);

    const rw = await api("POST", "/payments/wire/prepare", {
      source_account_id: broke, amount_cents: 500_000, beneficiary: US_BENEFICIARY, purpose: "reads: nsf wire",
    }, { key: partner });
    assertEq(rw.status, 422, `NSF wire (${show(rw)})`);
    rejectedWire = String(rw.body.resource_id);

    const ra = await api("POST", "/payments/ach",
      { source_account_id: broke, amount_cents: 500_000, counterparty: COUNTERPARTY }, { key: partner });
    assertEq(ra.status, 422, `NSF ach (${show(ra)})`);
    rejectedAch = String(ra.body.resource_id);

    const rc = await api("POST", "/payments/card/authorize",
      { source_account_id: broke, amount_cents: 500_000, merchant: "Acme Coffee" }, { key: partner });
    assertEq(rc.status, 422, `NSF card (${show(rc)})`);
    declinedCard = String(rc.body.resource_id);
  });

  await t.step("each rail's status filter finds this run's row and only this partner's rows", async () => {
    const cases: [string, string, string, string][] = [
      ["/wire-transfers", "wire_transfer", "rejected", rejectedWire],
      ["/ach-transfers", "ach_transfer", "rejected", rejectedAch],
      ["/cards", "card_authorization", "declined", declinedCard],
    ];
    for (const [path, table, status, mine] of cases) {
      const r = await api("GET", `${path}?status=${status}&limit=200`, undefined, { key: partner });
      assertEq(r.status, 200, `${path} list (${show(r)})`);
      const ids = idsOf(r);
      assert(ids.includes(mine), `${path}?status=${status} lists this run's ${mine}`);
      assert((r.body.data as Any[]).every((x) => x.status === status), `${path}: every row is ${status}`);
      const owners = await ownersOf(table, ids);
      assertEq(JSON.stringify([...owners]), JSON.stringify([home]), `${path}: every listed row is the partner's own`);
    }
  });

  await t.step("operations (D23) lists across partners; the partner never sees the foreign row", async (step) => {
    const opsKey = await actor("pynthia_ops"), bank = await actor("cu_admin");
    const owner = await core().from("partner").select("instance_id").eq("id", home).single();
    assert(!owner.error && owner.data?.instance_id, "active partner's instance");
    const instance = String(owner.data!.instance_id);
    const staff = { operations: opsKey, bank };
    const limited = { partner, "shared demo": undefined };

    async function hidden(role: string, key: string | undefined, wire: string, account: string) {
      const page = await api("GET", `/wire-transfers?account_id=${account}&status=rejected`, undefined, { key });
      assertEq(page.status, 200, `${role} wire list`);
      assert(!idsOf(page).includes(wire), `${role} cannot list the archived wire`);
      const detail = await api("GET", `/wire-transfers/${wire}`, undefined, { key });
      assertEq(detail.status, 404, `${role} cannot open the archived wire`);
      assertEq(detail.body.type, "not_found", `${role} sees the same result as a missing wire`);
    }

    await withRailArchive(instance, true, async ({ wire, ach, account, purpose }) => {
      const original = await core().from("wire_transfer").select("created_at").eq("id", wire).single();
      assert(!original.error && original.data?.created_at, "archive instruction time");
      const historyFields = new Set([
        "id", "account_id", "amount_cents", "beneficiary", "purpose", "status", "created_at", "dual_control_status",
      ]);
      function checkHistory(row: Any, role: string) {
        assertEq(Object.keys(row).filter((field) => !historyFields.has(field)).join(), "", `${role} only sees payment history fields`);
        assertEq(Object.keys(row.beneficiary).join(","), "name", `${role} only sees the payee name`);
        assertEq(row.id, wire, `${role} correct instruction`);
        assertEq(row.account_id, account, `${role} sending account`);
        assertEq(row.amount_cents, 500_000, `${role} attempted amount`);
        assertEq(row.beneficiary.name, "Maple Parts Co.", `${role} payee`);
        assertEq(row.purpose, purpose, `${role} purpose`);
        assertEq(row.status, "rejected", `${role} rejected attempt`);
        assertEq(Date.parse(row.created_at), Date.parse(original.data!.created_at), `${role} original time`);
        if ("dual_control_status" in row) assertEq(row.dual_control_status, "rejected", `${role} approval status`);
      }
      for (const [path, table, id] of [["/wire-transfers", "wire_transfer", wire], ["/ach-transfers", "ach_transfer", ach]]) {
        await step.step(`operations and partner ${table} lists`, async () => {
          const foreign = await core().from(table).select("id, status, created_at")
            .eq("id", id).neq("partner_id", home).order("created_at", { ascending: false }).limit(1).single();
          assert(!foreign.error && foreign.data, `a foreign ${table} exists to probe (${foreign.error?.message})`);
          const f = foreign.data as Any;
          // `after` is strictly-older: just past the foreign row puts it at the top
          const after = new Date(Date.parse(f.created_at) + 1).toISOString();
          const qs = `?status=${f.status}&after=${encodeURIComponent(after)}&limit=5`;
          const ops = await api("GET", `${path}${qs}`, undefined, { key: opsKey });
          assertEq(ops.status, 200, `ops ${path}`);
          assert(idsOf(ops).includes(String(f.id)), `operations sees the foreign ${table} ${f.id}`);
          if (id === wire) checkHistory((ops.body.data as Any[]).find((row) => row.id === wire), "operations");
          const mine = await api("GET", `${path}${qs}`, undefined, { key: partner });
          assertEq(mine.status, 200, `partner ${path}`);
          assert(!idsOf(mine).includes(String(f.id)), `the partner's list never carries the foreign ${table}`);
          const one = await api("GET", `${path}/${f.id}`, undefined, { key: partner });
          assertEq(one.status, 404, `partner reads the foreign ${table} by id`);
        });
      }
      for (const [role, key] of Object.entries(staff)) {
        await step.step(`${role} can find and reopen the same retained wire`, async () => {
          const page = await api("GET", `/wire-transfers?account_id=${account}&status=rejected`, undefined, { key });
          assertEq(page.status, 200, `${role} archived wire list`);
          const listed = (page.body.data as Any[]).find((row) => row.id === wire);
          assert(listed, `${role} finds the archived wire`);
          const detail = await api("GET", `/wire-transfers/${wire}`, undefined, { key });
          assertEq(detail.status, 200, `${role} archived wire detail`);
          checkHistory(listed, role);
          checkHistory(detail.body, role);
        });
      }
      for (const [role, key] of Object.entries(limited)) {
        await step.step(`${role} cannot read another local partner's wire`, () => hidden(role, key, wire, account));
      }
      for (const [role, key] of Object.entries({ ...staff, ...limited })) {
        await step.step(`${role} still sees the active partner's wire`, async () => {
          const page = await api("GET", `/wire-transfers?account_id=${broke}&status=rejected`, undefined, { key });
          assertEq(page.status, 200, `${role} active partner list`);
          assert(idsOf(page).includes(rejectedWire), `${role} active partner's wire`);
          const one = await api("GET", `/wire-transfers/${rejectedWire}`, undefined, { key });
          assertEq(one.status, 200, `${role} active partner detail`);
          assertEq(one.body.id, rejectedWire, `${role} correct rejected order`);
          assertEq(one.body.reservation, null, `${role} sees that no swept money is set aside for it`);
          if (role === "partner") {
            const listed = (page.body.data as Any[]).find((row) => row.id === rejectedWire);
            for (const row of [listed, one.body]) {
              assertEq(row.beneficiary.routing_number, US_BENEFICIARY.routing_number, "owner retains routing details");
              assert(Array.isArray(row.control_results), "owner retains control results");
            }
          }
        });
      }
    });
    const otherInstance = `inst_d23_${uid()}`;
    assert(instance !== otherInstance, "separate archive instance");
    await withRailArchive(otherInstance, false, async ({ wire, account }) => {
      for (const [role, key] of Object.entries({ ...staff, ...limited })) {
        await step.step(`${role} cannot read another instance's wire`, () => hidden(role, key, wire, account));
      }
    });
  });

  await t.step("each rail refuses a status from ANOTHER rail's vocabulary, naming the field", async () => {
    const wrong: [string, string][] = [
      ["/wire-transfers", "settled"], // ACH's word
      ["/ach-transfers", "completed"], // the wire's word
      ["/cards", "submitted"], // neither
    ];
    for (const [path, bad] of wrong) {
      const r = await api("GET", `${path}?status=${bad}`, undefined, { key: partner });
      assertEq(r.status, 400, `${path}?status=${bad} (${show(r)})`);
      assertEq(r.body.type, "validation_error", `${path}: typed`);
      assert((r.body.errors ?? []).some((e: Any) => e.field === "status"), `${path}: names status`);
    }
  });

  await t.step("dual_control_status is validated, and filtering on it finds the wire awaiting approval", async () => {
    const bad = await api("GET", "/wire-transfers?dual_control_status=maybe", undefined, { key: partner });
    assertEq(bad.status, 400, `unknown dual_control_status (${show(bad)})`);
    assert((bad.body.errors ?? []).some((e: Any) => e.field === "dual_control_status"), "names the field");

    const req = await api("GET", "/wire-transfers?dual_control_status=required&limit=200", undefined, { key: partner });
    assertEq(req.status, 200, `required filter (${show(req)})`);
    assert(idsOf(req).includes(heldWire), "the held wire is findable as awaiting its second approver");
    assert((req.body.data as Any[]).every((x) => x.dual_control_status === "required"), "filter honoured");
    assertEq(JSON.stringify([...await ownersOf("wire_transfer", idsOf(req))]), JSON.stringify([home]),
      "still confined to the partner");
  });

  await t.step("a malformed id and a well-formed absent uuid both 404 the same way on wire and ACH", async () => {
    for (const path of ["/wire-transfers", "/ach-transfers"]) {
      const junk = await api("GET", `${path}/does-not-exist`, undefined, { key: partner });
      assertEq(junk.status, 404, `${path} malformed id (${show(junk)})`);
      assertEq(junk.body.type, "not_found", `${path} malformed: typed not_found, never a 500 cast error`);
      const absent = await api("GET", `${path}/00000000-0000-4000-8000-000000000000`, undefined, { key: partner });
      assertEq(absent.status, 404, `${path} absent uuid (${show(absent)})`);
      assertEq(absent.body.type, junk.body.type, `${path}: shape cannot tell malformed from absent`);
    }
  });

  // Deno continues to the next step after an assertion failure.
  await t.step("withdraw only the held instruction prepared by this run", async () => {
    if (!heldWire) return;
    const canceled = await api("POST", `/payments/wire/${heldWire}/cancel`, {}, { key: partner });
    assertEq(canceled.status, 200, `cancel test hold ${heldWire}`);
    assertEq(canceled.body.status, "canceled", "test hold canceled");
    const saved = await api("GET", `/wire-transfers/${heldWire}`, undefined, { key: partner });
    assertEq(saved.status, 200, "reopen withdrawn test order");
    assertEq(saved.body.account_id, rich, "this run's sending account");
    assertEq(saved.body.status, "canceled", "test hold stayed canceled");
  });
});

// Keep preparation separate. A baseline run of the other commands must
// never reserve a request key on an older deployment.
async function withRejectedArchive(check: (wire: string, account: string, staff: Record<string, string>) => Promise<void>) {
  assert(API === "https://jynsipdvrgqdkeqrlzcv.functions.supabase.co/api" &&
    Deno.env.get("SUPABASE_URL") === "https://jynsipdvrgqdkeqrlzcv.supabase.co", "D23 commands are demo only");
  const home = await homePartner();
  const owner = await core().from("partner").select("instance_id").eq("id", home).single();
  assert(!owner.error && owner.data?.instance_id, "active partner's instance");
  const instance = String(owner.data!.instance_id);
  const staff = { operations: await actor("pynthia_ops"), bank: await actor("cu_admin") };
  await withRailArchive(instance, false, async ({ wire, account, purpose, run }) => {
    const archive = `ptnr_d23_${run}`;
    const partner = await core().from("partner").select("id").eq("id", archive)
      .eq("name", `E2E D23 archive ${run}`).eq("status", "offboarded").eq("instance_id", instance).single();
    assert(archive !== home && !partner.error && partner.data?.id === archive, "only this run's offboarded test partner");

    async function snapshot() {
      const db = core();
      const [source, orders, approvals, events, records] = await Promise.all([
        db.from("account").select("*").eq("id", account).eq("partner_id", archive).single(),
        db.from("wire_transfer").select("*").eq("originator->>account_id", account).single(),
        db.from("payment_approval").select("id").eq("resource_id", wire),
        db.from("event").select("id").in("resource_id", [wire, `wire_transfer:${wire}`]),
        db.from("originator").select("id").eq("wire_ref", wire),
      ]);
      for (const result of [source, orders, approvals, events, records]) {
        assert(!result.error, `D23 fixture read (${result.error?.message})`);
      }
      const a = source.data!, w = orders.data!;
      assert(a.status === "closed" && a.balance === 0 && a.blnk_balance_id == null && a.blnk_ledger_id == null,
        "closed, unprovisioned test account");
      assert(w.id === wire && w.partner_id === archive && w.purpose === purpose && w.amount === 500_000 &&
        w.status === "rejected" && w.dual_control_status === "rejected" && w.business_prior_cents == null &&
        w.blnk_transaction_id == null && w.blnk_reference == null && w.callback == null, "one inert rejected test wire");
      assertEq(approvals.data?.length, 0, "no approval");
      assertEq(events.data?.length, 0, "no wire event");
      assertEq(records.data?.length, 0, "no retained originator");
      return JSON.stringify([a, w]);
    }

    const before = await snapshot();
    try {
      await check(wire, account, staff);
    } finally {
      assert((await snapshot()) === before, "the archived wire and account stayed unchanged");
    }
  });
}

async function refusedCommand(key: string, path: string, body: Any, kind: string, id: string, idem?: string) {
  const result = await api("POST", path, body, { key, idem });
  assertEq(result.status, 404, `archive command ${path}`);
  assertEq(result.body.type, "not_found", `archive refusal ${path}`);
  assertEq(result.body.resource_type, kind, `refuse the resource before resolving state or approvals ${path}`);
  assertEq(result.body.resource_id, id, `refused reference ${path}`);
}

flow("reads: rail commands cannot change another partner's retained wire", async () => {
  await withRejectedArchive(async (wire, _account, staff) => {
    for (const [role, key] of Object.entries(staff)) {
      const refuse = (path: string, body: Any) => refusedCommand(key, path, body, "wire_transfer", wire);
      for (const base of ["/payments/wire", "/sandbox/simulate/wire"]) {
        await refuse(`${base}/${wire}/confirm`, {});
        await refuse(`${base}/${wire}/cancel`, {});
        await refuse(`${base}/${wire}/reject`, { reason: "E2E D23 archived order" });
      }
      for (const outcome of ["approve", "reject"]) {
        await refuse(`/payments/wire/${wire}/approve`, { outcome });
      }
      if (role === "operations") await refuse(`/payments/wire/${wire}/callback`, { outcome: "not_attempted" });
      // Mismatched even before the scope change, so no filing can result.
      await refuse("/bsa/travel-rule", { wire_ref: wire, amount_cents: 500_001 });
    }
  });
});

flow("reads: archived wire preparation is refused before a reservation", async () => {
  await withRejectedArchive(async (_wire, account, staff) => {
    const keys: string[] = [];
    try {
      for (const key of Object.values(staff)) {
        for (const base of ["/payments/wire", "/sandbox/simulate/wire"]) {
          const idem = `d23_${crypto.randomUUID()}`;
          keys.push(idem);
          await refusedCommand(key, `${base}/prepare`, {
            source_account_id: account, amount_cents: 500_000, beneficiary: US_BENEFICIARY, purpose: "E2E D23",
          }, "account", account, idem);
        }
      }
    } finally {
      const reserved = await core().from("idempotency_keys").select("idempotency_key").in("idempotency_key", keys);
      assert(!reserved.error && reserved.data?.length === 0, "no preparation key reserved for a denied source");
    }
  });
});

// ===========================================================================
// 2. GET /entities/{id}/verifications
// ===========================================================================

flow("reads: a member's verification history — scoped by entity, vendor payload withheld, caveat stated", async (t) => {
  const partner = await actor("partner");
  let home = "";
  let entity = "";
  let verId = "";

  await t.step("a member never verified: an empty history that still names the pre-linkage caveat", async () => {
    home = await homePartner();
    entity = await newPerson(partner);
    const r = await api("GET", `/entities/${entity}/verifications`, undefined, { key: partner });
    assertEq(r.status, 200, `empty history (${show(r)})`);
    assertEq(r.body.entity_id, entity, "keyed on the member");
    assertEq(r.body.count, 0, "nothing run yet");
    assertEq(r.body.verifications.length, 0, "empty list");
    assert(String(r.body.unattributable_note).includes("20260727000100"),
      "an empty list says pre-migration rows cannot appear, naming the migration");
  });

  await t.step("after a KYC run the history shows it — but never the vendor's raw provider_result", async () => {
    const v = await api("POST", `/entities/${entity}/verifications`, { simulate: "approve" }, { key: partner });
    assertEq(v.status, 201, `verification (${show(v)})`);
    verId = String(v.body.id);
    const row = await core().from("verification").select("provider_result").eq("id", verId).single();
    assert(!row.error, `verification read: ${row.error?.message}`);
    assert(row.data?.provider_result != null, "the stored row DOES carry a vendor payload");

    const r = await api("GET", `/entities/${entity}/verifications`, undefined, { key: partner });
    assertEq(r.status, 200, `history (${show(r)})`);
    assertEq(r.body.count, 1, "one run");
    const got = r.body.verifications[0];
    assertEq(got.id, verId, "the run is listed");
    assertEq(got.status, "approved", "decision served");
    assert(got.ofac_result, "OFAC outcome served");
    assert(!("provider_result" in got), `provider_result withheld (keys: ${Object.keys(got).join(",")})`);
  });

  await t.step("another partner's member is a 404 — not an empty 'never verified' list", async () => {
    const foreign = await core().from("entity").select("id")
      .neq("partner_id", home).order("created_at", { ascending: false }).limit(1).single();
    assert(!foreign.error && foreign.data, `a foreign entity exists to probe (${foreign.error?.message})`);
    const r = await api("GET", `/entities/${foreign.data!.id}/verifications`, undefined, { key: partner });
    assertEq(r.status, 404, `foreign member (${show(r)})`);
    assertEq(r.body.type, "not_found", "indistinguishable from a missing member");
    const ops = await api("GET", `/entities/${foreign.data!.id}/verifications`);
    assertEq(ops.status, 200, `operations reads across partners (${show(ops)})`);
  });
});

// ===========================================================================
// 3. GET /control-results: ordering, bounds, empty results
// ===========================================================================

flow("reads: control-results — newest first, bounded pages, and no match is an empty list", async (t) => {
  const partner = await actor("partner");

  await t.step("the default page is newest-first and capped at 50", async () => {
    const r = await api("GET", "/control-results", undefined, { key: partner });
    assertEq(r.status, 200, `default page (${show(r)})`);
    assert(Array.isArray(r.body.data), "rows wrapped in data");
    assertEq(r.body.pagination?.limit, 50, "default limit");
    assert(r.body.data.length <= 50, `at most 50 rows (got ${r.body.data.length})`);
    const ts = (r.body.data as Any[]).map((x) => Date.parse(x.created_at));
    assert(ts.every((v, i) => i === 0 || ts[i - 1] >= v), "newest first");
  });

  await t.step("limit is honoured within bounds and refused outside them", async () => {
    const r = await api("GET", "/control-results?limit=10", undefined, { key: partner });
    assertEq(r.status, 200, `limit=10 (${show(r)})`);
    assert(r.body.data.length <= 10, `at most 10 rows (got ${r.body.data.length})`);
    assertEq(r.body.pagination?.limit, 10, "limit echoed");
    for (const bad of ["0", "-5", "201", "ten", "2.5"]) {
      const b = await api("GET", `/control-results?limit=${bad}`, undefined, { key: partner });
      assertEq(b.status, 400, `limit=${bad} refused (${show(b)})`);
      assert((b.body.errors ?? []).some((e: Any) => e.field === "limit"), `limit=${bad}: names limit`);
    }
  });

  await t.step("a control that never fired is an empty data array, not an error", async () => {
    const r = await api("GET", `/control-results?control_id=CG-NOPE-${uid()}`, undefined, { key: partner });
    assertEq(r.status, 200, `no matches (${show(r)})`);
    assertEq(JSON.stringify(r.body.data), "[]", "empty data");
  });
});

// ===========================================================================
// 4. submission edges the rail flows did not walk
// ===========================================================================

flow("reads: submission edges — a retried wire replays, a reused key conflicts, unknown sources 404, ACH window defaults, a card needs a merchant", async (t) => {
  const partner = await actor("partner");
  let src = "";
  const KEY = uid();
  const WIRE = { amount_cents: 200_000, beneficiary: US_BENEFICIARY, purpose: "reads: retried wire" };
  let wireId = "";

  const wiresFrom = async (acct: string) => {
    const r = await core().from("wire_transfer").select("id").contains("originator", { account_id: acct });
    assert(!r.error, `wire_transfer read: ${r.error?.message}`);
    return (r.data ?? []).map((x: Any) => String(x.id));
  };

  await t.step("fixtures: a funded member", async () => {
    src = await onboard(partner, RICH);
  });

  await t.step("a retried wire prepare replays the same wire — one row, one hold", async () => {
    const first = await api("POST", "/payments/wire/prepare", { source_account_id: src, ...WIRE }, { key: partner, idem: KEY });
    assertEq(first.status, 201, `prepare (${show(first)})`);
    assertEq(first.body.status, "submitted", "held");
    wireId = String(first.body.id);
    const again = await api("POST", "/payments/wire/prepare", { source_account_id: src, ...WIRE }, { key: partner, idem: KEY });
    assertEq(again.status, 201, `retry (${show(again)})`);
    assertEq(again.headers.get("Idempotent-Replayed"), "true", "replay header");
    assertEq(String(again.body.id), wireId, "same wire");
    assertEq(JSON.stringify(await wiresFrom(src)), JSON.stringify([wireId]), "exactly one wire row");
  });

  await t.step("the same key with a different body is 409 idempotency_key_reused — no second wire", async () => {
    const r = await api("POST", "/payments/wire/prepare",
      { source_account_id: src, ...WIRE, amount_cents: 300_000 }, { key: partner, idem: KEY });
    assertEq(r.status, 409, `reused key (${show(r)})`);
    assertEq(r.body.type, "idempotency_key_reused", "typed");
    assertEq((await wiresFrom(src)).length, 1, "still one wire row");
  });

  await t.step("a wire from an account that does not exist is a 404 and writes nothing", async () => {
    const ghost = `acct_ghost_${uid()}`;
    const r = await api("POST", "/payments/wire/prepare", { source_account_id: ghost, ...WIRE }, { key: partner });
    assertEq(r.status, 404, `unknown source (${show(r)})`);
    assertEq(r.body.type, "not_found", "typed");
    assertEq((await wiresFrom(ghost)).length, 0, "no row for the ghost account");
  });

  await t.step("an ACH with no window settles next_day by default", async () => {
    const r = await api("POST", "/payments/ach",
      { source_account_id: src, amount_cents: 25_000, counterparty: COUNTERPARTY }, { key: partner });
    assertEq(r.status, 201, `ach (${show(r)})`);
    assertEq(r.body.status, "submitted", "held");
    assertEq(r.body.window, "next_day", "default window on the response");
    const row = await core().from("ach_transfer").select("window").eq("id", r.body.id).single();
    assertEq(row.data?.window, "next_day", "default window stored");
  });

  await t.step("a card authorization without a merchant is refused by field and leaves no row", async () => {
    const before = await core().from("card_authorization").select("id", { count: "exact", head: true })
      .contains("originator", { account_id: src });
    const r = await api("POST", "/payments/card/authorize",
      { source_account_id: src, amount_cents: 10_000 }, { key: partner });
    assertEq(r.status, 400, `no merchant (${show(r)})`);
    assert((r.body.errors ?? []).some((e: Any) => e.field === "merchant"), "names merchant");
    const after = await core().from("card_authorization").select("id", { count: "exact", head: true })
      .contains("originator", { account_id: src });
    assertEq(after.count, before.count, "no authorization row written");
  });
});

// ===========================================================================
// 5. the sandbox simulator routes to the real writers
// ===========================================================================

flow("reads: sandbox simulate — every terminal step is routed, resolve is not shadowed, a gate block still blocks", async (t) => {
  const partner = await actor("partner");
  const SIM = "/sandbox/simulate";
  let broke = "";
  let nsfId = "";

  await t.step("every rail's lifecycle step is simulated — none answers 501", async () => {
    const ghost = "00000000-0000-4000-8000-000000000000";
    const paths = [
      "/ach", `/ach/${ghost}/settle`, `/ach/${ghost}/return`, `/ach/${ghost}/noc`,
      "/wire/prepare", `/wire/${ghost}/confirm`, `/wire/${ghost}/cancel`, `/wire/${ghost}/reject`,
      `/wire/${ghost}/return`, `/wire/${ghost}/return/resolve`,
      "/card/authorize", "/card/x/capture", "/card/x/settle", "/card/x/reverse", "/card/x/expire",
    ];
    for (const p of paths) {
      const r = await api("POST", `${SIM}${p}`, {}, { key: partner });
      assert(r.status !== 501, `${p} must be simulated, got 501 (${show(r)})`);
      assert(r.status < 500, `${p} answered ${r.status} (${show(r)})`);
    }
  });

  await t.step("wire return/resolve reaches the RESOLVE writer, not the bare return route", async () => {
    const ghost = "00000000-0000-4000-8000-000000000000";
    const resolve = await api("POST", `${SIM}/wire/${ghost}/return/resolve`, {}, { key: partner });
    assertEq(resolve.status, 400, `resolve without outcome (${show(resolve)})`);
    assertEq(resolve.body.errors?.[0]?.field, "outcome", "refused for a missing OUTCOME, not a missing reason");
  });

  await t.step("a simulated ACH the member cannot fund is blocked exactly like a real one", async () => {
    broke = await onboard(partner, BROKE);
    const r = await api("POST", `${SIM}/ach`,
      { source_account_id: broke, amount_cents: 500_000, counterparty: COUNTERPARTY }, { key: partner });
    assertEq(r.status, 422, `simulated NSF (${show(r)})`);
    assertEq(r.body.type, "insufficient_funds", "typed");
    nsfId = String(r.body.resource_id);
    const cr = await core().from("control_result").select("control_id, decision")
      .eq("event", nsfId).eq("control_id", "CG-NSF-01");
    assert(!cr.error, `control_result read: ${cr.error?.message}`);
    assertEq(cr.data?.[0]?.decision, "reject", "control evidence written for the simulated entry");
    const row = await core().from("ach_transfer").select("status, blnk_transaction_id").eq("id", nsfId).single();
    assertEq(row.data?.status, "rejected", "row rejected");
    assertEq(row.data?.blnk_transaction_id ?? null, null, "a blocked entry never reaches the ledger");
  });
});
