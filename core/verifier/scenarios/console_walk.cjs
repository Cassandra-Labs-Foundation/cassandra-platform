// Console walk: the TFE scenarios again, as a staff user in the banking console.
//
// scripts/scenarios.sh first runs the scenarios against the core API; each run
// keeps the ids it created (`facts` in .cache/scenario-coverage/<slug>.json).
// This walk then opens the deployed staff console (CONSOLE_URL, default the
// Vercel deployment, bank charter) in a real headless Chromium and goes
// through the same steps from the staff side: find the client, read the
// record, look for the queue, and act where staff act.
//
// The walk signs in as real staff accounts, one per seat (TFE analyst, bank
// reviewer, ...): labelled test logins made by `node ui/scripts/staff.mjs add
// --test`, with passwords in ui/.env.e2e. Where the console has a staff action
// the walk takes it through the UI as that person: it holds one fresh wire
// over the daily limit on Bright Labs' account (through the core API, as test
// setup), then the analyst recommends declining it and the bank declines it,
// from the console. Declining leaves no money moving. Nothing is faked.
//
// Each check says what the core offers for it:
//   core: "has"       the core stores it and staff could read or act on it
//                     through a route that exists today
//   core: "G<n>"      the core check for it is a gap (see README.md's ledger)
//   core: "no read"   the core stores it but has no route to read it back
// so a failure here is a console gap ("has") or core and console together.
//
// Run: scripts/scenarios.sh runs it after the API scenarios. Alone:
//   PW=<path to playwright> node core/verifier/scenarios/console_walk.cjs
// Writes .cache/scenario-coverage/console.json.

const fs = require("fs");
const path = require("path");
const { chromium } = require(process.env.PW || "playwright");

const BASE = (process.env.CONSOLE_URL || "https://cassandra-platform.vercel.app").replace(/\/$/, "");

function readEnv(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^'(.*)'$/, "$1").replace(/^"(.*)"$/, "$1");
  }
  return out;
}
const E2E = readEnv("ui/.env.e2e");
const UI_ENV = readEnv("ui/.env.local");
const OUT = ".cache/scenario-coverage";
const Q = "charter=bank";

const facts = {};
for (const f of fs.readdirSync(OUT).filter((f) => /^s\d+\.json$/.test(f))) {
  const d = JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8"));
  facts[d.slug] = d.facts || {};
}

const checks = [];
let page;
let browser;
const seats = {};

/** Sign in as the test login for `seat` (once), and make its page current. */
async function as(seat) {
  if (!seats[seat]) {
    const key = seat.toUpperCase();
    const email = E2E[`CONSOLE_E2E_${key}_EMAIL`];
    const password = E2E[`CONSOLE_E2E_${key}_PASSWORD`];
    if (!email || !password) throw new Error(`no ${seat} test login in ui/.env.e2e (node ui/scripts/staff.mjs add --test)`);
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 90000 });
    await p.fill("#email", email);
    await p.fill("#password", password);
    await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 }), p.click("button[type=submit]")]);
    seats[seat] = { page: p, email };
  }
  page = seats[seat].page;
  return page;
}

async function open(p) {
  const [where, hash] = p.split("#");
  await page.goto(`${BASE}${where}${where.includes("?") ? "&" : "?"}${Q}${hash ? `#${hash}` : ""}`, { waitUntil: "networkidle", timeout: 90000 });
  if (new URL(page.url()).pathname === "/login") throw new Error("the console sent the walk to sign in");
  // the record pages render after their own reads; wait for the loader to go
  await page.waitForFunction(() => !/Loading/.test(document.querySelector("main")?.innerText ?? document.body.innerText),
    null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  return page.evaluate(() => (document.querySelector("main") ?? document.body).innerText);
}

/**
 * Test setup through the core API, not the console: a wire over the daily
 * limit from `account`, which the core holds for review. The console's staff
 * then decide it.
 */
async function holdWire(account) {
  const url = UI_ENV.CORE_API_URL;
  const key = UI_ENV.CORE_API_KEY;
  if (!url || !key) throw new Error("CORE_API_URL / CORE_API_KEY missing from ui/.env.local");
  const r = await fetch(`${url.replace(/\/$/, "")}/payments/wire/prepare`, {
    method: "POST",
    headers: { "X-Api-Key": key, "content-type": "application/json", "Idempotency-Key": `walk-${Date.now()}-${Math.random()}` },
    body: JSON.stringify({
      source_account_id: account,
      amount_cents: 3_000_000,
      beneficiary: { name: "Maple Parts Co.", country: "US", routing_number: "021000021", account_number: "4401229911" },
      purpose: "Console walk: a wire held for staff review (declined by the walk)",
    }),
  });
  const body = await r.json().catch(() => null);
  if (!r.ok || body?.status !== "in_review") throw new Error(`the core did not hold the wire (${r.status} ${JSON.stringify(body).slice(0, 200)})`);
  return body.id;
}

/**
 * Test setup through the core API: an open EDD file for a layered ownership
 * structure on `entityRef`, which only the bank's BSA officer can sign off.
 */
async function openEdd(entityRef) {
  const url = UI_ENV.CORE_API_URL;
  const key = UI_ENV.CORE_API_KEY;
  if (!url || !key) throw new Error("CORE_API_URL / CORE_API_KEY missing from ui/.env.local");
  const r = await fetch(`${url.replace(/\/$/, "")}/bsa/edd`, {
    method: "POST",
    headers: { "X-Api-Key": key, "content-type": "application/json" },
    body: JSON.stringify({
      entity_ref: entityRef, category: "complex_ownership",
      trigger_reason: "Console walk: a company owned through a trust and another company",
    }),
  });
  const body = await r.json().catch(() => null);
  if (r.status !== 201) throw new Error(`the core did not open the EDD file (${r.status} ${JSON.stringify(body).slice(0, 200)})`);
  return body.data.id;
}

/** A control whose visible text matches, on the current page. */
async function control(re) {
  const labels = await page.evaluate(() =>
    [...document.querySelectorAll("button, a, [role=button], input[type=submit]")]
      .map((e) => (e.innerText || e.value || e.getAttribute("aria-label") || "").trim()).filter(Boolean));
  return labels.find((l) => re.test(l)) ?? null;
}

const money = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2 });

async function check(scenario, step, label, opts, fn) {
  const rec = { scenario, step, label, item: opts.item || null, kind: opts.kind || "see", core: opts.core || "has", page: null, result: "pass", finding: "" };
  try {
    if (!opts.needs || opts.needs.every(Boolean)) {
      await fn(rec);
    } else {
      throw new Error("the API run did not produce the record this needs");
    }
  } catch (e) {
    rec.result = "gap";
    rec.finding = String(e.message || e).slice(0, 300);
  }
  rec.page = rec.page || page.url().replace(BASE, "");
  checks.push(rec);
  console.log(`${rec.result === "pass" ? "ok  " : "GAP "} ${scenario} ${step} ${label}${rec.finding ? " - " + rec.finding : ""}`);
}

function must(cond, msg) { if (!cond) throw new Error(msg); }

// ------------------------------------------------------------------ the walk

async function s1() {
  const f = facts.s1 || {};
  const S = "s1";
  let rec = "";
  await as("tfe_analyst").catch((e) => console.log(`GAP  sign-in failed: ${e.message}`));
  // The search reads the cached book (/api/book: fresh 30 s on the CDN, then
  // served stale while a new read runs), so a client created minutes ago can
  // be missing. Measured twice: at once, and again after the cache refreshes.
  const search = async () => {
    await open("/business");
    await page.getByRole('textbox', { name: /^find a (member|customer)$/i }).first().fill(`Bright Labs Inc. ${f.run}`);
    return page.locator(`a[href*="${f.bright}"]`).first().waitFor({ timeout: 15000 }).then(() => true, () => false);
  };
  const first = f.bright ? await search() : false;
  await check(S, "2", "staff find Bright Labs with the console search", { item: "K10", needs: [f.bright] }, async (r) => {
    let found = first, waited = 0;
    while (!found && waited < 120) { await page.waitForTimeout(30000); waited += 30; found = await search(); }
    must(found, `the search did not return Bright Labs within ${waited} s`);
    if (waited) r.note = `found after about ${waited} s`;
  });
  await check(S, "2", "the search finds a client created minutes ago without waiting for the cache", { item: "K10", needs: [f.bright] }, async () => {
    must(first, "the search reads the cached book, so a client created minutes ago was missing at first");
  });
  rec = await open(`/members/${f.bright}`).catch(() => "");
  await check(S, "2", "the record shows Bright Labs as verified", {}, async () => {
    must(/Verified/.test(rec), "no verification status on the record");
  });
  await check(S, "2", "the record shows the OFAC result and when the check ran", { item: "K6",}, async () => {
    must(/OFAC: (No sanctions match|Possible sanctions match)/.test(rec), "no OFAC or sanctions result on the record (the core serves it: GET /entities/{id}/verifications)");
    must(/Checked [A-Z][a-z]{2} \d/.test(rec), "the OFAC result does not say when the check ran");
  });
  await check(S, "2b", "the record shows the certificate of incorporation", { item: "T6", core: "G7" }, async () => {
    must(/certificate|formation|document/i.test(rec), "no documents section on the record");
  });
  await check(S, "3", "the record lists Ana at 55% and Ben at 35%", {}, async () => {
    must(/55% ownership/.test(rec) && /35% ownership/.test(rec), "owners or shares missing");
  });
  await check(S, "3", "each owner's own record shows them verified", { needs: [f.ana] }, async () => {
    const t = await open(`/members/${f.ana}`);
    must(/Verified/.test(t), "Ana's record has no verification status");
    rec = await open(`/members/${f.bright}`);
  });
  await check(S, "4", "who can act lists Ana (administrator), Ben (approver), Kate (viewer)", { item: "T3", core: "G4" }, async () => {
    must(!/Service not connected/.test(rec) && /Kate Hall/.test(rec), "\"Who can act: Service not connected\"");
  });
  await check(S, "5", "staff can see Oak's cash-view permission: scope, who granted it, when", { item: "T10", core: "no read" }, async () => {
    must(/Oak|permission|data sharing|connection/i.test(rec), "no permissions or data-sharing section on the record");
  });
  await check(S, "6", "the record shows the LOW risk rating, expected activity and reasons", { item: "T9", core: "no read" }, async () => {
    must(/risk/i.test(rec) && /low/i.test(rec), "no risk rating on the record");
  });
  await check(S, "7", "the record shows the e-sign consent and the agreement's delivery", { item: "K8", core: "no read" }, async () => {
    must(/e-sign|agreement|disclosure/i.test(rec), "no consent or disclosure section on the record");
  });
  await check(S, "8", "the pending application is in a bank approval queue", { item: "T2", core: "G3" }, async () => {
    // the account id is on Approvals already, as the subject of the wire
    // holds; an opening queue must say it is one and name the client
    const t = await open("/approvals");
    must(/account opening|application/i.test(t) && /Bright Labs/.test(t), "the Approvals page has no account-opening queue");
  });
  await check(S, "9", "the bank reviewer can approve the opening from the console", { item: "T2", kind: "act", core: "G3" }, async () => {
    await open(`/members/${f.bright}`);
    must(await control(/approve|open account/i), "no approve control on the record");
  });
  await check(S, "9", "a browser that has not signed in cannot act as staff", { item: "K5",}, async () => {
    // Since 2026-12-09 the console opens without a sign-in for demos unless the
    // host sets CONSOLE_SIGN_IN=required: an anonymous visitor reads as a demo
    // viewer. Either way, no staff action may go through without a session.
    const ctx = await browser.newContext();
    try {
      for (const route of ["wire-decision", "wire-review", "edd-approval"]) {
        const r = await ctx.request.post(`${BASE}/api/staff/${route}`, { data: { wire_id: "x", edd_id: "x" } });
        must(r.status() === 401, `an anonymous POST to /api/staff/${route} answered ${r.status()}`);
      }
      const anon = await ctx.newPage();
      await anon.goto(`${BASE}/members/${f.bright}?${Q}`, { waitUntil: "networkidle", timeout: 60000 });
      if (new URL(anon.url()).pathname !== "/login") {
        const t = await anon.evaluate(() => document.body.innerText);
        must(/Demo viewer/.test(t), "an anonymous browser opened the record without being shown as a demo viewer");
      }
    } finally {
      await ctx.close();
    }
  });
  await check(S, "9", "the console knows who is signed in, so the TFE analyst and the bank reviewer are different people", { item: "K5",}, async () => {
    const names = {};
    for (const seat of ["tfe_analyst", "bank_reviewer"]) {
      await as(seat);
      await open("/approvals");
      names[seat] = (await page.locator("[data-testid=signed-in-name]").first().innerText()).trim();
    }
    await as("tfe_analyst");
    must(names.tfe_analyst && names.bank_reviewer && names.tfe_analyst !== names.bank_reviewer,
      `both seats show the same user (${JSON.stringify(names)})`);
  });
  await check(S, "10", "the inbound wires from Oak and Pine are on Bright Labs' activity", { item: "T7", core: "G8" }, async () => {
    const t = await open(`/accounts/${f.account}`);
    must(/Oak Ventures|Pine Angels/.test(t), "no inbound wires on the account");
  });
  const acct = await open(`/accounts/${f.account}`).catch(() => "");
  await check(S, "11", "the $38,000 wire to Maple Parts is on the account's activity", { item: "K1", needs: [f.wire38] }, async () => {
    must(acct.includes(money(38000)) || acct.includes(f.wire38), "the account page shows no wires (\"No transfers recorded\"), though the core serves them: GET /wire-transfers?account_id=");
  });
  await check(S, "11", "the wire shows it waited for a second approver", { item: "K1",}, async () => {
    must(/second approver/i.test(acct), "no dual-control status for the wire");
  });
  await check(S, "11b", "the callback to Maple Parts' number on file is shown before release", { item: "T8", core: "G9" }, async () => {
    must(/callback/i.test(acct), "no callback record");
  });
  // A fresh held wire for the staff steps: the scenario's own $120,000 wire
  // was already decided through the API by the time the walk runs.
  let held = "";
  try { held = f.account ? await holdWire(f.account) : ""; } catch (e) { console.log(`GAP  could not hold a wire for the walk: ${e.message}`); }
  if (held) facts.s1.walkWire = held;
  await as("tfe_analyst");
  const appr = await open("/approvals").catch(() => "");
  const row = held ? (await page.locator(`tr[data-wire-id="${held}"]`).first().innerText().catch(() => "")) : "";
  await check(S, "13", "a wire held over the limit is in a staff review queue", { item: "K2", needs: [held] }, async () => {
    must(appr.includes(held), "the held wire is not on the Approvals page");
  });
  await check(S, "13", "the queue row says who, how much and why (over Bright Labs' limit)", { item: "K2", needs: [held] }, async () => {
    must(row.includes(money(30000)) && /Bright Labs/.test(row) && /limit/i.test(row),
      `the row does not name the client, the amount and the limit (${row.replace(/\s+/g, " ").slice(0, 160)})`);
  });
  await check(S, "14-15", "the TFE analyst can record a recommendation from the console (decline, so no money moves)", { item: "K3", kind: "act", needs: [held] }, async () => {
    await open(`/wires/${held}`);
    await page.getByText("Recommend decline", { exact: true }).click();
    await page.locator("textarea").fill("Console walk: the analyst recommends declining this test wire");
    await page.getByRole("button", { name: "Record recommendation" }).click();
    await page.getByText("Waiting for the bank").waitFor({ timeout: 30000 });
    const t = await page.locator("[data-testid=limit-exception]").innerText();
    must(/Decline/.test(t) && t.includes("(TFE analyst)"), `the recommendation is not on the wire (${t.slice(0, 200)})`);
  });
  await check(S, "14-15", "the analyst who recommended cannot decide", { item: "K3", needs: [held] }, async () => {
    const t = await open(`/wires/${held}`);
    must(!(await control(/Record decision/)) && /Next: the bank decides/.test(t), "the analyst is offered the bank's decision");
  });
  await check(S, "14-15", "the bank can decide the exception from the console", { item: "K3", kind: "act", needs: [held] }, async () => {
    await as("bank_reviewer");
    await open(`/wires/${held}`);
    await page.getByText("Decline wire", { exact: true }).click();
    await page.locator("textarea").fill("Console walk: the bank declines this test wire");
    await page.getByRole("button", { name: "Record decision" }).click();
    await page.getByText("Declined", { exact: true }).waitFor({ timeout: 30000 });
    const t = await open(`/wires/${held}`);
    must(/Rejected/.test(t) && t.includes("(Bank reviewer)") && t.includes("(TFE analyst)"),
      `the wire does not show the decision and both people (${t.replace(/\s+/g, " ").slice(0, 200)})`);
    await as("tfe_analyst");
  });
  await check(S, "14-15", "the wire's record shows the recommender, the bank approver, the limit and the reason", { item: "K1", needs: [f.wire120] }, async () => {
    const t = await open(`/wires/${f.wire120}`);
    must(/Limit exception/.test(t) && /Release/.test(t) && /Exception approved/.test(t) && /Daily sending limit/.test(t) && /Reason:/.test(t),
      "no exception record on the wire");
  });
  await check(S, "17b", "staff can see each time Kate opened the cash view", { item: "T10", core: "G11" }, async () => {
    must(/\b(Kate|Oak)\b[^\n]*\bviewed\b|\baccess log\b/i.test(rec), "no view log");
  });
  await check(S, "end", "the record shows $592,000 after the two wires", {}, async () => {
    must(rec.includes(money(592000)), "balance not shown");
  });
  await check(S, "end", "the record shows the two wires to Maple Parts, $158,000 in all", { item: "K1",}, async () => {
    const t = await open(`/members/${f.bright}#activity`);
    must(/Maple Parts/.test(t) && t.includes(`${money(158000)} prepared in completed wires`), "the record's Activity tab does not show the wires sent");
  });
}

async function s2() {
  const f = facts.s2 || {};
  const S = "s2";
  async function staffSeeRole(entityId, entityName, personName, role) {
    const previous = page;
    try {
      for (const seat of ["tfe_analyst", "bank_reviewer"]) {
        await as(seat);
        const record = await open(`/members/${entityId}`);
        must(record.includes(`${entityName} ${f.run}`), `${seat} did not open this run's ${entityName} record`);
        const panel = page.getByRole("region", { name: "Recorded roles", exact: true });
        must(await panel.isVisible(), `${seat} cannot see recorded roles on ${entityName}`);
        const rows = panel.getByRole("listitem");
        must(await rows.count() === 1, `${seat} expected one assignment on ${entityName}`);
        const assignment = (await rows.first().innerText()).replace(/\s+/g, " ");
        must(assignment.includes(`${personName} ${f.run}`) && assignment.includes(role),
          `${seat} cannot see ${personName} as ${role} on ${entityName}`);
      }
    } finally {
      page = previous;
    }
  }
  const rec = await open(`/members/${f.cedar}`).catch(() => "");
  await check(S, "1", "the record lists the four holders at 30%, 45%, 15% and 10%", { needs: [f.cedar] }, async () => {
    for (const p of [30, 45, 15, 10]) must(rec.includes(`${p}% ownership`), `${p}% holder missing`);
  });
  await check(S, "2", "Hill's own record lists the trust (60%) and Ridge (40%)", { needs: [f.hill] }, async () => {
    const t = await open(`/members/${f.hill}`);
    must(t.includes("60% ownership") && t.includes("40% ownership"), "Hill's owners missing");
  });
  await check(S, "2", "Cedar's record shows the indirect shares, 27% for the trust and 18% for Ridge", { item: "T4", core: "G5" }, async () => {
    must(/27%/.test(rec) && /18%/.test(rec), "only direct holdings are shown");
  });
  await check(S, "3", "John is shown as trustee of the trust", { item: "T3", core: "G4", needs: [f.run, f.parkTrust, f.john] }, async (result) => {
    result.page = `/members/${f.parkTrust}`;
    await staffSeeRole(f.parkTrust, "Park Family Trust", "John Park", "Trustee");
  });
  await check(S, "5", "the record says why the trace stops at Lake Fund", { item: "T4", core: "G5" }, async () => {
    must(/Lake Fund[^\n]*(stop|below|no owner)/i.test(rec), "no trace-stop reason");
  });
  await check(S, "6", "each ownership line links to its document, and Maria's certification is shown", {
    item: "T6", core: "G7", needs: [f.cedar, f.run],
  }, async (result) => {
    const names = new Map([
      [f.cedar, "Cedar Health Inc."], [f.maria, "Maria Stone"], [f.hill, "Hill Holdings LLC"], [f.sam, "Sam Reed"],
      [f.lake, "Lake Fund LP"], [f.parkTrust, "Park Family Trust"], [f.ridge, "Ridge Capital LLC"],
    ]);
    const previous = page;
    result.page = `/members/${f.cedar}`;
    try {
      for (const seat of ["tfe_analyst", "bank_reviewer"]) {
        await as(seat);
        const record = await open(result.page);
        must(record.includes(`Cedar Health Inc. ${f.run}`), `${seat} opened the wrong file`);
        const panel = page.getByTestId("documents");
        must(await panel.isVisible(), `${seat} cannot see documents on Cedar`);
        must(f.cedarDocuments?.length === 8, "need the seven ownership exhibits and Maria's certification from the API run");
        const entries = panel.locator("details");
        must(await entries.count() === 8, `${seat} expected eight documents on Cedar`);
        for (const doc of f.cedarDocuments) {
          const label = `${seat} reading ${doc.attached}`;
          const entry = entries.filter({ hasText: doc.attached });
          must(await entry.count() === 1, `${label} missing or duplicate attachment`);
          const summary = entry.locator("summary");
          if (await entry.getAttribute("open") === null) await summary.click();
          const text = (await entry.innerText()).replace(/\s+/g, " ");
          must(text.includes(doc.content_text), `${label} cannot read the original text`);
          // A name or share in the uploaded text alone cannot establish the link.
          const metadata = text.replace(doc.content_text, "");
          must(metadata.includes(doc.attached), `${label} missing filename`);
          if (doc.type === "bo_certification") {
            must(metadata.includes(`Maria Stone ${f.run}`) && /certif/i.test(metadata.replace(doc.attached, "")), `${label} missing certifier`);
            const stamp = entry.locator("time:visible");
            const times = await stamp.evaluateAll((nodes) => nodes.map((node) => [node.dateTime, node.innerText]));
            must(times.some(([iso, display]) => Date.parse(iso) === Date.parse(doc.certified_at) && /\d+:\d\d/.test(display)),
              `${label} missing certification time`);
          } else {
            for (const id of [doc.parent_entity_id, doc.owner_entity_id]) {
              must(metadata.includes(`${names.get(id)} ${f.run}`), `${label} missing ${names.get(id)}`);
            }
            must(new RegExp(`\\b${doc.percent}%`).test(metadata), `${label} missing ${doc.percent}%`);
          }
        }
      }
    } finally {
      page = previous;
    }
  });
  await check(S, "7", "the EDD file is on Cedar's record with its category and trigger", { item: "K4", core: "no read" }, async () => {
    must(/EDD|enhanced due diligence/i.test(rec), "no EDD section on the record");
  });
  await check(S, "8", "the bank's BSA officer can approve the EDD file from the console", { item: "K4", kind: "act", needs: [f.hill] }, async () => {
    // Cedar's own file was signed off by the API run, so the walk opens a
    // fresh one on Hill Holdings (test setup) and the officer signs it off.
    await openEdd(f.hill);
    await as("tfe_analyst");
    await open(`/members/${f.hill}`);
    must(!(await control(/approve the edd file/i)), "the TFE analyst is offered the BSA officer's sign-off");
    await as("bank_bsa");
    await open(`/members/${f.hill}`);
    const form = page.locator("[data-testid=edd-files] li", { hasText: "Layered ownership" }).first();
    await form.locator("textarea").fill("Console walk: structure explained; source of funds documented");
    await form.getByRole("button", { name: /approve the edd file/i }).click();
    await page.waitForTimeout(4000);
    must(!(await form.getByRole("alert").count()), `the sign-off failed: ${await form.getByRole("alert").first().innerText().catch(() => "")}`);
    const t = await open(`/members/${f.hill}`);
    must(/Layered ownership[\s\S]*Approved/.test(t) && /structure explained/.test(t), "the sign-off did not persist");
  });
  await check(S, "8", "the record shows the risk rating and its reasons", { item: "T9", core: "no read" }, async () => {
    must(/risk/i.test(rec) && /moderate/i.test(rec), "no risk rating on the record");
  });
  await check(S, "8", "the TFE analyst cannot approve, and the bank reviewer can release Cedar's pending account and see the decision after reload", {
    item: "T2", core: "G3", kind: "act", needs: [f.opening, f.run, f.cedar],
  }, async (result) => {
    const previous = page;
    const client = `Cedar Health Inc. ${f.run}`;
    const reason = `Officer reviewed the layered ownership of Cedar Health for ${f.run}`;
    const request = () => page.locator(`[data-opening-id="${f.opening}"]`);
    const approve = () => request().getByRole("button", { name: /^approve account$/i });
    result.page = "/approvals";
    try {
      await as("tfe_analyst");
      await open(result.page);
      must(!(await approve().count()), "TFE analyst is offered bank approval");
      await as("bank_reviewer");
      const queue = await open(result.page);
      must(/account opening|application/i.test(queue), "no account-opening queue");
      const row = request();
      must(await row.isVisible(), `missing pending application ${f.opening}`);
      const before = await row.innerText();
      must(before.includes(client) && /\bsavings\b/i.test(before), "wrong applicant or product in the bank queue");
      must(/\bpending\b/i.test(before), "application is not pending bank approval");
      await row.getByRole("textbox", { name: /^approval reason$/i }).fill(reason);
      await approve().click();
      // Wait for the saved result, never the controlled textarea's own text.
      await row.getByText(/^Open$/).waitFor({ state: "visible", timeout: 30000 });
      await row.locator("p", { hasText: reason }).waitFor({ state: "visible", timeout: 30000 });
      await page.reload({ waitUntil: "networkidle", timeout: 90000 });
      await row.waitFor({ state: "visible", timeout: 30000 });
      const saved = await row.innerText();
      must(saved.includes(client) && /\bsavings\b/i.test(saved), "lost Cedar's application after reload");
      must(/\bopen\b/i.test(saved) && !/\bpending\b/i.test(saved), "Cedar's account did not open");
      must(saved.includes(reason), "bank decision reason was lost after reload");
      must(!(await approve().count()), "approved account still offers approval");
      result.note = `${client} savings application ${f.opening} was open after reload with reason "${reason}"`;
    } finally {
      page = previous;
    }
  });
  const previousSeat = page;
  await check(S, "end", "the record lists the three beneficial owners at 25% or more", { item: "T4", core: "G5" }, async () => {
    must(/beneficial owner/i.test(rec) && /28%/.test(rec) && /27%/.test(rec), "beneficial owners through layers are not derived");
    await as("bank_reviewer");
    await open(`/members/${f.cedar}`);
    const lines = (await page.getByRole("listitem").allInnerTexts()).map((line) => line.replace(/\s+/g, " "));
    for (const [holder, share] of [["Maria Stone", "30%"], ["Sam Reed", "28%"], ["Park Family Trust", "27%"]]) {
      const matches = lines.filter((line) => line.includes(`${holder} ${f.run}`) && line.includes(share));
      must(matches.length, `missing ${holder}'s ${share} share on Cedar's record`);
      if (holder === "Park Family Trust") {
        must(matches.some((line) => line.includes(`John Park ${f.run}`) && /\btrustee\b/i.test(line)),
          "John is not identified as trustee on the trust's 27% line");
      }
    }
  });
  await check(S, "end", "TFE and bank staff see Maria as Cedar's control person", {
    item: "T3", core: "G4", needs: [f.run, f.cedar, f.maria],
  }, async (result) => {
    result.page = `/members/${f.cedar}`;
    await staffSeeRole(f.cedar, "Cedar Health Inc.", "Maria Stone", "Control person");
  });
  page = previousSeat;
}

async function s3() {
  const f = facts.s3 || {};
  const S = "s3";
  await check(S, "1", "Summit's account and balance are shown", { needs: [f.account] }, async () => {
    const t = await open(`/accounts/${f.account}`);
    must(/\$[\d,]+\.\d\d/.test(t) && /open/i.test(t), "account not shown");
  });
  await check(S, "4", "the sweep enrollment and program-bank allocations are shown", { item: "T12", core: "G13" }, async () => {
    const t = await open(`/accounts/${f.account}`);
    must(/sweep|program bank/i.test(t), "no sweep section");
  });
  await check(S, "6", "the $1,200,000 wire held over the limit shows its limit exception", { item: "K1", needs: [f.wire] }, async () => {
    const t = await open(`/wires/${f.wire}`);
    must(/Limit exception/.test(t) && t.includes(money(1200000)), "no limit exception on the wire");
  });
  await check(S, "8", "staff can open the month's statement", { item: "K9", core: "no read" }, async () => {
    await open(`/accounts/${f.account}`);
    must(await control(/statement/i), "no statement on the account");
  });
}

async function s4() {
  const f = facts.s4 || {};
  const S = "s4";
  // The exam scenario is read from the bank's seat.
  await as("bank_reviewer").catch((e) => console.log(`GAP  sign-in failed: ${e.message}`));
  const rec = await open(`/members/${f.harbor}`).catch(() => "");
  await check(S, "2", "the bank seat sees Harbor's record and its verification", { needs: [f.harbor] }, async () => {
    must(/Harbor Analytics/.test(rec) && /Verified/.test(rec), "record or verification missing");
  });
  await check(S, "2", "Harbor's account is shown", { needs: [f.account] }, async () => {
    const t = await open(`/accounts/${f.account}`);
    must(t.includes(f.account) && /open/i.test(t), "account missing");
  });
  await check(S, "2", "the $12,000 wire is on Harbor's activity", { item: "K1", needs: [f.wire] }, async () => {
    const t = await open(`/accounts/${f.account}`);
    must(t.includes(money(12000)) || t.includes(f.wire), "no wires on the account page");
  });
  await check(S, "2", "the BSA alert on that wire is on Harbor's record", { item: "T14", core: "G16" }, async () => {
    must(/alert/i.test(rec), "no alerts on the record");
  });
  await check(S, "2", "referrals and support contacts are on Harbor's record", { item: "T14", core: "G16" }, async () => {
    must(/referral|support/i.test(rec), "no referrals or support contacts");
  });
  await check(S, "1", "the exam request is logged in a console queue", { item: "T13", core: "G14" }, async () => {
    const t = await open("/compliance");
    must(/exam request|record request/i.test(t), "no exam-request queue");
  });
  // The export control was taken out on 2026-12-08 until the core produces a
  // real export (G14): its endpoint only wrote a "completed" event with no file.
  await check(S, "3", "staff can run Harbor's record export from the console", { item: "K7", kind: "act", core: "G14", needs: [f.harbor] }, async () => {
    await as("tfe_analyst");
    await open(`/members/${f.harbor}`);
    must(await control(/export/i), "no record-export control (held back until the core produces the export, G14)");
  });
  await check(S, "4", "TFE releases the complete bundle to the bank seat from the console", { item: "T13", kind: "act", core: "G14" }, async () => {
    must(await control(/release/i), "no release control");
  });
}

(async () => {
  browser = await chromium.launch();
  page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  try {
    for (const run of [s1, s2, s3, s4]) await run();
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(OUT, "console.json"), JSON.stringify({ base: BASE, ran_at: new Date().toISOString(), checks }, null, 1));
    const gaps = checks.filter((c) => c.result !== "pass").length;
    console.log(`console walk: ${checks.length} checks, ${checks.length - gaps} pass, ${gaps} gap`);
  }
})();
