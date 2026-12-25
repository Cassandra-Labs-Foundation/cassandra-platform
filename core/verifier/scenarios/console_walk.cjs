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
// over the per-wire limit on Bright Labs' account (through the core API, as test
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

const { createHash } = require("crypto");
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
const coreChecks = {};
let summitRun;
for (const f of fs.readdirSync(OUT).filter((f) => /^s\d+\.json$/.test(f))) {
  const d = JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8"));
  if (d.slug === "s3") {
    summitRun = d.ran_at;
    if (process.argv[2] === "s3" && process.env.SUMMIT_API_RUN && summitRun !== process.env.SUMMIT_API_RUN) {
      throw new Error("Summit evaluation changed while starting the console");
    }
  }
  facts[d.slug] = d.facts || {};
  coreChecks[d.slug] = d.checks || [];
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
    if (new URL(p.url()).origin !== new URL(BASE).origin) throw new Error("unexpected sign-in origin");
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
      if (opts.providerRequired && !opts.providerVerified) {
        rec.result = "blocked";
        rec.finding = "No real provider result behind the status shown. No identity provider is connected, by decision (2026-12-25)";
      }
    } else {
      rec.result = "blocked";
      rec.finding = "the API run did not produce the record this needs";
    }
  } catch (e) {
    rec.result = "gap";
    rec.finding = String(e.message || e).slice(0, 300);
  }
  rec.page = rec.page || page.url().replace(BASE, "");
  checks.push(rec);
  console.log(`${rec.result === "pass" ? "ok  " : rec.result === "blocked" ? "WAIT" : "GAP "} ${scenario} ${step} ${label}${rec.finding ? " - " + rec.finding : ""}`);
}

function must(cond, msg) { if (!cond) throw new Error(msg); }

// ------------------------------------------------------------------ the walk

async function s1() {
  const f = facts.s1 || {};
  const S = "s1";
  let rec = "";

  const company = `Bright Labs Inc. ${f.run}`;
  const passed = (label) => coreChecks.s1?.some((c) => c.label === label && c.result === "pass" && !c.stand_in);
  const kateNominated = passed("Kate is given the viewer role");
  const released = f.companyReceipt && f.ownerReceipts && kateNominated &&
    passed("the bank's approval is on the record") && passed("the account is open");
  const grant = () => page.locator(`[data-connection-id="${f.connection}"]`);
  const request = () => page.locator(`[data-opening-id="${f.opening}"]`);
  const approve = () => request().getByRole("button", { name: /^approve account$/i });
  const doc = async (type) => {
    const saved = f.documents?.find((d) => d.type === type);
    must(saved, `missing ${type} exhibit`);
    const entry = page.getByTestId("documents").locator("details").filter({ hasText: saved.attached });
    must(await entry.count() === 1, `expected one ${type} on this file`);
    if (await entry.getAttribute("open") === null) await entry.locator("summary").click();
    const text = (await entry.innerText()).replace(/\s+/g, " ");
    must(text.includes(saved.content_text), `unreadable ${type} contents`);
    if (type === "signed_agreement") {
      must(saved.signed_by === f.ana && text.includes(`Signed by Ana Cruz ${f.run}`), "wrong agreement signer");
      must(text.includes(saved.agreement_version), "missing agreement version");
      const copy = entry.getByText(saved.content_text, { exact: true });
      must(await copy.isVisible() && await copy.innerText() === saved.content_text, "signed text differs from delivered copy");
      await time(entry, saved.signed_at);
    }
    if (type === "board_resolution") {
      must(text.includes(`Signed by Ana Cruz ${f.run}`), "missing resolution signatory");
      const signers = entry.getByRole("list", { name: "Account signers" }).getByRole("listitem");
      must(await signers.count() === 2, "wrong account signer count");
      for (const name of ["Ana Cruz", "Ben Lee"]) {
        must(await signers.filter({ hasText: `${name} ${f.run}` }).count() === 1, "wrong account signer");
      }
      await time(entry, saved.signed_at);
      await time(entry, saved.created_at);
    }
  };
  const time = async (locator, value) => {
    const times = await locator.locator("time:visible").evaluateAll((els) => els.map((el) => [el.dateTime, el.innerText]));
    must(times.some(([stamp, text]) => Date.parse(stamp) === Date.parse(value) && /\d+:\d\d/.test(text)), "expected visible date and time for this record");
  };
  await as("tfe_analyst");
  // The search reads the cached book (/api/book: fresh 30 s on the CDN, then
  // served stale while a new read runs), so a client created minutes ago can
  // be missing. Measured twice: at once, and again after the cache refreshes.
  const search = async () => {
    await open("/business");
    await page.getByRole('checkbox', { name: 'Held accounts only' }).uncheck();
    await page.getByRole('textbox', { name: 'Find a business by name or reference' }).fill(company);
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

  await check(S, "2", "the record shows Bright Labs as verified", { providerRequired: true, providerVerified: f.companyReceipt }, async () => {
    const status = page.getByText(/^Customer status$/).locator("..");
    const state = await status.innerText();
    must(rec.includes(company) && /\bVerified\b/.test(state) && !/pending|denied/i.test(state), "company verification pending or missing");
  });
  await check(S, "2", "the record shows the OFAC result and when the check ran", { item: "K6", providerRequired: true, providerVerified: f.companyReceipt }, async () => {
    must(rec.includes(company) && /OFAC: No sanctions match/.test(rec), "missing clear screen");
    must(/Checked [A-Z][a-z]{2} \d/.test(rec), "screen not dated");
  });
  await check(S, "2b", "both seats can read the certificate of incorporation and the signed board resolution", { item: "T6", core: "G7" }, async () => {
    try {
      for (const seat of ["tfe_analyst", "bank_reviewer"]) {
        await as(seat);
        await open(`/members/${f.bright}`);
        await doc("formation_document");
        await doc("board_resolution");
      }
    } finally { await as("tfe_analyst"); }
  });
  await check(S, "3", "the record lists Ana at 55% and Ben at 35%", {}, async () => {
    for (const [name, share] of [["Ana Cruz", 55], ["Ben Lee", 35]]) {
      const row = page.getByRole("listitem").filter({ hasText: `${name} ${f.run}` }).filter({ hasText: `${share}% ownership` });
      must(await row.count() === 1, `incorrect or missing owner ${name} at ${share}%`);
    }
  });
  await check(S, "3", "each owner's own record shows them verified", { needs: [f.ana, f.ben], providerRequired: true, providerVerified: f.ownerReceipts }, async () => {
    try {
      for (const [id, person] of [[f.ana, "Ana Cruz"], [f.ben, "Ben Lee"]]) {
        const t = await open(`/members/${id}`);
        must(t.includes(`${person} ${f.run}`) && /\bVerified\b/.test(t) && /OFAC: No sanctions match/.test(t), `missing verification of ${person}`);
      }
    } finally { rec = await open(`/members/${f.bright}`); }
  });
  const reviewFile = async (inspect) => {
    try {
      for (const seat of ["tfe_analyst", "bank_reviewer"]) {
        await as(seat);
        const file = await open(`/members/${f.bright}`);
        must(file.includes(company), `${seat} opened the wrong company`);
        await inspect(seat);
      }
    } finally { await as("tfe_analyst"); }
  };
  await check(S, "4", "who can act lists Ana (administrator), Ben (approver), Kate (viewer)", { item: "T3", core: "G4" }, async (r) => {
    must(passed("Ana is given the administrator role") && passed("Ben is given the approver role"), "missing nomination in core");
    await reviewFile(async (seat) => {
      const rows = page.getByRole("region", { name: "Recorded roles" }).getByRole("listitem");
      const roles = [["Ana Cruz", "Control person"], ["Ana Cruz", "Administrator"], ["Ben Lee", "Approver"]];
      if (kateNominated) roles.push(["Kate Hall", "Viewer"]);
      else must(!await rows.filter({ hasText: /Kate Hall|Viewer/i }).count(), "unexpected viewer without nomination");
      must(await rows.count() === roles.length, `${seat} sees the wrong number of roles`);
      for (const [person, role] of roles) {
        const row = rows.filter({ hasText: `${person} ${f.run}` }).filter({ hasText: role });
        must(await row.count() === 1 && await row.isVisible(), `missing ${person} as ${role}`);
        const status = await row.innerText();
        const active = released || role === "Control person";
        must(active ? /\bactive\b/i.test(status) : /\bpending\b/i.test(status) &&
          /no account access/i.test(status) && !/\bactive\b/i.test(status), `${seat} sees incorrect status for ${role}`);
      }
      await doc("board_resolution");
    });
    r.note = "Both seats reopened the exact recorded roles and board resolution.";
    must(kateNominated, "Kate's viewer nomination awaits a real provider result. No identity provider is connected, by decision (2026-12-25)");
  });
  await check(S, "5", "staff can see Oak's cash-view permission: scope, who granted it, when", { item: "T10", core: "G11", needs: [f.connection, f.granted, f.revoked] }, async () => {
    const t = await grant().innerText();
    for (const detail of [/Oak Ventures/i, /cash view/i, /balance/i, /monthly spend/i, /runway/i, /revoked/i]) {
      must(detail.test(t), `permission missing ${detail}`);
    }
    must(t.includes(`Ana Cruz ${f.run}`) && t.includes(`Kate Hall ${f.run}`), "wrong grantor or viewer");
    await time(grant(), f.granted);
    await time(grant(), f.revoked);
  });
  await check(S, "6", "the record shows the LOW risk rating, expected activity and reasons", { item: "T9", core: "G10" }, async () => {
    try {
      for (const seat of ["tfe_analyst", "bank_reviewer"]) {
        await as(seat);
        rec = await open(`/members/${f.bright}`);
        must(/Low risk/i.test(rec) && rec.includes(f.ratingReason), "low rating or recorded reason missing");
        must(/\$750,000/.test(rec) && /\$45,000/.test(rec) && /payroll/i.test(rec) && /domestic/i.test(rec), "activity profile missing");
        must(/\$50,000/.test(rec) && /per.wire/i.test(rec), "per-wire limit missing");
      }
    } finally { await as("tfe_analyst"); }
  });
  await check(S, "7", "the record shows the e-sign consent and the agreement's delivery", { item: "K8", needs: [f.consent, f.delivered, f.signed] }, async () => {
    const saved = f.documents?.find((d) => d.type === "signed_agreement");
    must(saved?.agreement_version && saved.subject_ref === f.bright, "missing signed checking evidence");
    await reviewFile(async (seat) => {
      const panel = page.getByRole("region", { name: /account agreement/i });
      must(await panel.isVisible(), `${seat} cannot find the account agreement`);
      const text = await panel.innerText();
      must(/checking/i.test(text) && /e-sign/i.test(text) && /electronic/i.test(text) &&
        text.includes(`Ana Cruz ${f.run}`) && text.includes(saved.agreement_version), "missing version, signer or delivery method");
      const dates = panel.locator("time:visible");
      must(await dates.count() >= 3, "missing consent, delivery or signature time");
      for (const [label, stamp] of [[/consent/i, f.consent], [/deliver/i, f.delivered], [/signed|signature/i, f.signed]]) {
        const row = dates.locator("..").filter({ hasText: label });
        must(await row.count() === 1, `missing date for ${label}`);
        await time(row, stamp);
      }
      const link = panel.getByRole("link", { name: "Read signed checking terms" });
      must(await link.isVisible() && await link.getAttribute("href") === `#${saved.id}`, "signed terms not linked to delivery");
      await link.click();
      must(await page.locator(`details[id="${saved.id}"][open]`).isVisible(), "signed terms link did not open the saved copy");
      await doc("signed_agreement");
    });
  });
  const reason = `Bright Labs’ founders report 90% combined ownership and domestic vendor payments.\nRecommend savings approval only after independent identity and screening checks for ${f.run}.`;
  const identityHold = async (row, product) => {
    const t = await row.innerText();
    must(t.includes(company) && t.toLowerCase().includes(product) && /pending/i.test(t), `wrong pending ${product} request`);
    // Both analyst reasons mention identity. Neither is evidence of a bank hold.
    const hold = row.getByText(/independent identity checks and bank confirmation are required/i);
    must(await hold.isVisible(), `missing identity hold on ${product}`);
    must(!await row.getByRole("button", { name: /approve account|retry opening/i }).count() &&
      !await row.getByRole("textbox", { name: /^approval reason$/i }).count(), `bank action available on held ${product}`);
  };
  const checking = () => page.locator(`[data-opening-id="${f.account}"]`);
  // Once the bank has decided on checking, a savings request waits for its own
  // signed terms. The checking release and approval do not cover it.
  const savingsHold = async (row) => {
    const t = await row.innerText();
    must(t.includes(company) && /savings/i.test(t) && /pending/i.test(t), "wrong pending savings request");
    const hold = row.locator("[data-savings-hold]");
    must(await hold.count() === 1 && await hold.isVisible() && /on hold/i.test(await hold.innerText()) &&
      /signed savings terms/i.test(await hold.innerText()), "missing savings hold and its reason");
    must(!await row.getByRole("button", { name: /approve account|retry opening/i }).count() &&
      !await row.getByRole("textbox", { name: /^approval reason$/i }).count(), "savings approval offered on a held request");
  };
  const checkingOpen = async (row) => {
    must(await row.getByText(/^Open$/).isVisible(), "checking is not shown open");
    const t = await row.innerText();
    must(t.includes(company) && !/pending bank approval|missing or out of date|identity checks and bank confirmation are required/i.test(t),
      "checking still shows an identity hold after the bank's release");
  };
  await check(S, "8", "the pending application is in a bank approval queue", { item: "T2", kind: "act", core: "G3", needs: [f.opening] }, async () => {
    await as("tfe_analyst");
    await open("/approvals");
    const row = request();
    const analyst = (await page.getByTestId("signed-in-name").first().innerText()).trim();
    must(await row.isVisible() && (await row.innerText()).includes(company) && /savings/i.test(await row.innerText()), "missing Bright savings application");
    must(!(await approve().count()), "TFE offered bank approval");
    const field = row.getByRole("textbox", { name: /recommendation reason/i });
    must(await field.isVisible(), "missing savings recommendation editor");
    await field.fill(reason);
    await row.getByRole("button", { name: /recommend approval/i }).click();
    // The textarea itself matches the draft while the POST is in flight.
    // Wait for the saved attribution before reloading either seat's queue.
    await row.getByText(/Recommended by .+\(TFE analyst\)/i).waitFor({ state: "visible", timeout: 30000 });
    const recorded = row.getByText(reason, { exact: true });
    await recorded.waitFor({ state: "visible", timeout: 30000 });
    must(await recorded.innerText() === reason, "saved savings advice differs from the submitted text");
    const dates = {};
    for (const seat of ["tfe_analyst", "bank_reviewer"]) {
      await as(seat);
      if (seat === "bank_reviewer") await open("/approvals");
      await page.reload({ waitUntil: "networkidle", timeout: 90000 });
      await request().waitFor({ state: "visible", timeout: 30000 });
      must(/account opening|application/i.test(await page.locator("main").innerText()), "missing applications queue");
      for (const [item, product, note, other] of [[request(), "savings", reason, f.openingReason], [checking(), "checking", f.openingReason, reason]]) {
        if (!released) await identityHold(item, product);
        else if (product === "savings") await savingsHold(item);
        else await checkingOpen(item);
        const t = await item.innerText();
        must(t.includes(company) && t.toLowerCase().includes(product) && !t.includes(other), "wrong company, product or recommendation");
        const saved = item.getByText(note, { exact: true });
        must(await saved.isVisible() && await saved.innerText() === note, `${seat} cannot read original ${product} advice`);
        const byline = item.getByText(/Recommended by .+\(TFE analyst\)/i);
        must(await byline.isVisible() && (product !== "savings" || (analyst && (await byline.innerText()).includes(analyst))),
          `missing analyst attribution on ${product}`);
        const timestamp = byline.locator("time:visible").filter({ hasText: /\d+:\d\d/ });
        must(await timestamp.count() === 1, `missing recommendation time on ${product}`);
        const stamp = await timestamp.getAttribute("datetime");
        must(Number.isFinite(Date.parse(stamp)) && (!dates[product] || dates[product] === stamp), "incorrect recommendation date");
        dates[product] = stamp;
        must(!await item.getByRole("textbox", { name: /recommendation reason/i }).count(), "recommendation still editable");
      }
      must(/pending/i.test(await request().innerText()), "savings did not remain pending");
    }
  });
  await check(S, "9", "the bank reviewer can approve the opening from the console", { item: "T2", kind: "act", core: "G3", needs: [f.opening] }, async () => {
    await as("bank_reviewer");
    try {
      const file = await open(`/members/${f.bright}`);
      must(file.includes(company) && file.includes(f.ratingReason), "bank lacks rating or wrong business");
      for (const type of ["formation_document", "board_resolution", "signed_agreement"]) await doc(type);
      await open("/approvals");
      const row = request();
      if (!released) {
        await identityHold(row, "savings");
        await identityHold(checking(), "checking");
        throw new Error("Independent identity checks outstanding. Bank approval remains unverified.");
      }
      // Opening checking does not make savings approvable. It needs signed
      // savings terms of its own, and nothing in the product records them.
      await checkingOpen(checking());
      if (await row.locator("[data-savings-hold]").count()) {
        await savingsHold(row);
        throw new Error("Savings stays on hold: it needs its own signed savings terms and the product cannot record them yet. Bank approval remains unverified.");
      }
      must(f.documents?.some((d) => d.type === "signed_agreement" && d.subject_ref === f.bright &&
        /savings/i.test(d.content_text) && d.signed_by === f.ana && d.signed_at), "savings approval is offered without signed savings terms");
      const decision = `Reviewed Bright documents ${f.run}`;
      must((await row.innerText()).includes(reason), "missing prior recommendation");
      await row.getByRole("textbox", { name: /^approval reason$/i }).fill(decision);
      await approve().click();
      await row.getByText(/^Open$/).waitFor({ state: "visible", timeout: 30000 });
      await row.locator("p", { hasText: decision }).waitFor({ state: "visible", timeout: 30000 });
      await page.reload({ waitUntil: "networkidle" });
      const saved = await row.innerText();
      must(saved.includes(company) && saved.includes(decision) && saved.includes(reason) && /\bopen\b/i.test(saved)
        && !/pending/i.test(saved) && !(await approve().count()), "bank decision was not retained");
    } finally { await as("tfe_analyst"); }
  });
  await check(S, "9", "a browser that has not signed in cannot act as staff", { item: "K5",}, async () => {
    // Since 2026-12-09 the console opens without a sign-in for demos unless the
    // host sets CONSOLE_SIGN_IN=required: an anonymous visitor reads as a demo
    // viewer. Either way, no staff action may go through without a session.
    const ctx = await browser.newContext();
    try {
      for (const route of ["wire-decision", "wire-review", "edd-approval", "opening-approval", "opening-recommendation",
        "identity-release", "savings-recommendation", "savings-follow-up"]) {
        const r = await ctx.request.post(`${BASE}/api/staff/${route}`, { data: { wire_id: "x", edd_id: "x" } });
        must(r.status() === 401, `an anonymous POST to /api/staff/${route} answered ${r.status()}`);
      }
      for (const read of ["account-openings", `account-openings/${f.account}/identity-review`, `entities/${f.bright}/account-agreement`]) {
        const response = await ctx.request.get(`${BASE}/api/core/${read}`);
        must(response.status() === 401, `anonymous GET /api/core/${read} answered ${response.status()}`);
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

  await check(S, "10", "the inbound wires from Oak and Pine are on Bright Labs' activity", { item: "T7", core: "G8", needs: [f.receipts?.length === 2] }, async () => {
    await open(`/accounts/${f.account}`);
    for (const [i, name, amount] of [[0, "Oak Ventures", 500000], [1, "Pine Angels", 250000]]) {
      const receipt = f.receipts[i];
      const row = page.locator(`[data-inbound-id="${receipt.id}"]`);
      const t = await row.innerText();
      must(t.includes(name) && t.includes(money(amount)) && /credited/i.test(t), `missing credit from ${name}`);
      must(/clear|no sanctions match/i.test(t) && /within expectation|matches expected/i.test(t), `missing screen or comparison on ${name}`);
      await time(row, receipt.reviewed_at);
    }
  });
  await check(S, "11", "the $38,000 wire to Maple Parts is on the account's activity", { item: "K1", needs: [f.wire38] }, async () => {
    await open(`/accounts/${f.account}`);
    const row = page.getByRole("row").filter({ has: page.locator(`a[href*="${f.wire38}"]`) });
    const t = await row.innerText();
    must(t.includes("Maple Parts") && t.includes(money(38000)) && /\b(sent|completed)\b/i.test(t), "wrong vendor, status or amount");
  });
  /** On the open wire page: Ana prepared as administrator, Ben approved as approver. */
  const clientApproval = async () => {
    const panel = page.getByRole("region", { name: /^client approval$/i });
    for (const [label, who, role] of [["Prepared by", "Ana Cruz", "administrator"], ["Approved by", "Ben Lee", "approver"]]) {
      const t = (await panel.locator("dt", { hasText: label }).locator("..").innerText()).replace(/\s+/g, " ");
      must(t.includes(`${who} ${f.run}`) && t.includes(`(${role})`) && /\d+:\d\d/.test(t), `${label.toLowerCase()} is not ${who} as ${role}, with a time`);
    }
  };
  await check(S, "11", "the wire shows it waited for a second approver", { item: "K1", needs: [f.wire38] }, async () => {
    const t = await open(`/wires/${f.wire38}`);
    must(/second approver approved/i.test(t) && t.includes("Ana Cruz") && t.includes("Ben Lee"), "missing dual-control identities");
    must(!/exception approved/i.test(t) && /\$50,000/.test(t), "incorrect hold or missing per-wire limit");
    await clientApproval();
  });
  await check(S, "11b", "the callback to Maple Parts' number on file is shown before release", { item: "T8", core: "G9", needs: [f.wire38, f.callback] }, async () => {
    await open(`/wires/${f.wire38}`);
    const panel = page.getByRole("region", { name: /callback/i });
    const t = await panel.innerText();
    must(t.includes("Maple Parts") && t.includes(f.callback.phone_tail) && /confirmed/i.test(t) && /analyst|operations/i.test(t), "callback lacks beneficiary, contact, result or operator");
    await time(panel, f.callback.performed_at);
  });
  const held = f.walkWire;
  await as("tfe_analyst");
  const appr = await open("/approvals").catch(() => "");
  const row = held ? (await page.locator(`tr[data-wire-id="${held}"]`).first().innerText().catch(() => "")) : "";
  await check(S, "13", "a wire held over the limit is in a staff review queue", { item: "K2", needs: [held] }, async () => {
    must(appr.includes(held), "the held wire is not on the Approvals page");
  });
  await check(S, "13", "the queue row says who, how much and why (over Bright Labs' limit)", { item: "K2", needs: [held] }, async () => {
    must(row.includes(money(60000)) && row.includes(company) && /limit/i.test(row) && /Maple Parts/.test(row),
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
    const ex = await page.getByTestId("limit-exception").innerText();
    must(/Limit exception/i.test(t) && /Release/.test(ex) && /Exception approved/.test(ex) && /per.wire/i.test(ex) && ex.includes(money(50000)), "wrong exception limit or decision");
    must(ex.includes(f.reviewer) && ex.includes(f.analyst) && f.analyst !== f.reviewer
      && ex.includes("Invoice MP-1002 matches the production order and payment history")
      && ex.includes("Exception approved by the bank"), "missing staff identities or written reasons");
    must(t.includes("Ben Lee") && t.includes("Ana Cruz") && /\b(sent|completed)\b/i.test(t), "missing client approvals");
    await clientApproval();
    await open(`/members/${f.bright}`);
    await doc("invoice");
  });
  await check(S, "17b", "staff can see each time Kate opened the cash view", { item: "T10", core: "G11", needs: [f.views?.length === 3] }, async () => {
    await open(`/members/${f.bright}`);
    const entries = grant().getByRole("listitem").filter({ hasText: /viewed/i });
    must(await entries.count() === f.views.length, "view log does not match the successful requests");
    const observed = [];
    for (const entry of await entries.all()) {
      must((await entry.innerText()).includes(`Kate Hall ${f.run}`), "wrong viewer");
      const stamp = entry.locator("time:visible");
      must(/\d+:\d\d/.test(await stamp.innerText()), "view time hidden");
      observed.push(Date.parse(await stamp.getAttribute("datetime")));
    }
    must(observed.sort().join() === f.views.map((v) => Date.parse(v)).sort().join(), "view times differ");
  });
  await check(S, "end", "the record shows $592,000 after the two wires", { needs: [f.wire38, f.wire120] }, async () => {
    rec = await open(`/members/${f.bright}`);
    must(rec.includes(company) && rec.includes(money(592000)), "balance not shown");
  });
  await check(S, "end", "the record shows the two wires to Maple Parts, $158,000 in all", { item: "K1", needs: [f.wire38, f.wire120] }, async () => {
    const t = await open(`/members/${f.bright}#activity`);
    must(/Maple Parts/.test(t) && t.includes(`${money(158000)} prepared in completed wires`), "the record's Activity tab does not show the wires sent");
  });
}


async function s2() {
  await as("tfe_analyst");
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
  const prior = page;
  try {
    await require("../../../walks/summit-acceptance/staff.cjs")({
      check, as, open, base: BASE, facts: facts.s3 || {}, checks: coreChecks.s3 || [],
    });
  } finally {
    page = prior;
  }
}

async function s4() {
  const f = facts.s4 || {};
  const S = "s4";
  const exam = require("../../../walks/harbor-acceptance/staff.cjs");
  const pass = (label) => coreChecks.s4?.some((check) => check.label === label && check.result === "pass" && !check.stand_in);
  const member = async (seat) => {
    await as(seat);
    const text = await open(`/members/${f.harbor}`);
    must(f.run && f.name === `Harbor Analytics Inc. ${f.run}` && text.includes(f.name), "not this run's Harbor file");
    must(new URL(page.url()).pathname === `/members/${f.harbor}`, "wrong Harbor entity");
    await page.locator("main").getByText(f.name, { exact: true }).first().waitFor();
    return text;
  };
  // Only the officer who asked can download, and only a pending request shows
  // its history. So once the API run has released its own request, the bank's
  // BSA officer files a second full one here and the rest of the walk uses it.
  let own;
  const ownRequest = () => own ??= (async () => {
    await member("bank_bsa");
    const form = page.getByRole("region", { name: /^exam request$/i });
    must(/full/i.test(await form.getByRole("combobox", { name: /scope/i }).locator("option:checked").innerText()), "the form no longer starts on the full record");
    await form.getByRole("textbox", { name: /purpose/i }).fill(f.receipt.requested_for);
    const [answer] = await Promise.all([
      page.waitForResponse((r) => new URL(r.url()).pathname === "/api/staff/exam-request" && r.request().method() === "POST"),
      form.getByRole("button", { name: /^request records$/i }).click(),
    ]);
    const receipt = await answer.json();
    must(answer.status() === 201 && receipt.id !== f.receipt.id && receipt.subject_ref === f.harbor && receipt.scope === "full" &&
      receipt.status === "pending", "the bank's request was not filed");
    must((await form.getByLabel("Request ID", { exact: true }).innerText()).trim() === receipt.id, "no receipt for the bank's request");
    return { ...f, receipt, others: 1 };
  })();
  /** The request's own entry, reached through Harbor's record as `seat`. */
  const examRow = async (seat, id) => {
    await member(seat);
    await Promise.all([
      page.waitForURL((u) => u.pathname === "/compliance" && u.searchParams.get("subject_ref") === f.harbor),
      page.getByRole("link", { name: /view exam requests/i }).click(),
    ]);
    const entry = page.getByRole("region", { name: /^exam requests$/i }).getByRole("article")
      .filter({ has: page.getByText(id, { exact: true }) });
    await entry.waitFor();
    return entry;
  };
  const refusedSeat = async (seat, id) => {
    await member(seat);
    must(!await page.getByRole("link", { name: /view exam requests/i }).count(), `${seat} is offered the exam requests`);
    const t = await open(`/compliance?subject_ref=${encodeURIComponent(f.harbor)}`);
    must(/your seat cannot view exam requests/i.test(t) && !t.includes(id), `${seat} can see the exam requests`);
  };
  const offered = (entry, re) => entry.getByRole("button", { name: re }).or(entry.getByRole("link", { name: re })).count();
  /** The exact file: its digest, then every section of Harbor's record. */
  const fullFile = (bytes, sha256, id) => {
    must(createHash("sha256").update(bytes).digest("hex") === sha256, "the file does not match its digest");
    const file = JSON.parse(bytes.toString("utf8"));
    must(file.request.id === id && file.request.scope === "full" && file.complete === true && !file.missing.length, "not this complete file");
    must(file.client_file.entity_id === f.harbor && file.client_file.verifications.length, "client file missing");
    must(file.account_decisions.some((d) => d.account_id === f.account && d.approved_by && d.reason), "opening decision missing");
    must(file.payments.some((p) => p.id === f.wire) && file.alerts.some((a) => a.id === f.alert && a.wire_id === f.wire), "payment or alert missing");
    for (const [section, sources] of [["support_contacts", f.contacts], ["referrals", f.referrals]]) {
      must(sources.length && file[section].length === sources.length &&
        sources.every((source) => file[section].some((row) => row.id === source.id)), `${section} missing`);
    }
    must(file.ai_conversations?.length && file.ai_conversations.every((row) => row.subject_ref === f.harbor), "Win history missing");
  };
  const filings = async (section) => {
    const filed = f.released ? await ownRequest() : f;
    const readers = new Set();
    for (const [seat, role] of [["bank_bsa", "Bank BSA officer"], ["tfe_compliance", "TFE compliance"]]) {
      await member(seat);
      readers.add(await exam.inspect(page, filed, role, section));
    }
    must(readers.size === 2, "independent exam readers");
  };
  await check(S, "2", "the bank seat sees Harbor's record and its verification", {
    needs: [f.harbor], providerRequired: true, providerVerified: f.companyReceipt,
  }, async () => {
    const rec = await member("bank_reviewer");
    must(/Harbor Analytics/.test(rec) && /Verified/.test(rec), "record or verification missing");
  });
  await check(S, "2", "Harbor's account is shown", { needs: [f.account] }, async () => {
    await as("bank_reviewer");
    const t = await open(`/accounts/${f.account}`);
    must(t.includes(f.account) && /open/i.test(t), "account missing");
  });
  await check(S, "2", "the $12,000 wire is on Harbor's activity", { item: "K1", needs: [f.companyReceipt, f.account, f.wire] }, async () => {
    await as("bank_reviewer");
    const t = await open(`/accounts/${f.account}`);
    must(t.includes(f.account) && t.includes(money(12000)) && t.includes("Northwind Data LLC"), "Harbor wire missing");
    const link = page.getByRole("link", { name: "Northwind Data LLC", exact: true });
    const target = `/wires/${f.wire}`;
    must(new URL(await link.getAttribute("href"), BASE).pathname === target, "wrong instruction");
    must((await link.locator("xpath=ancestor::tr").innerText()).includes(money(12000)), "wrong wire amount");
    await Promise.all([page.waitForURL((u) => u.pathname === target), link.click()]);
    await page.getByText(f.wire, { exact: true }).first().waitFor();
    await page.getByRole("link", { name: f.account, exact: true }).first().waitFor();
  });
  await check(S, "2", "the BSA alert on that wire is on Harbor's record", {
    item: "T14", core: "G16", needs: [f.companyReceipt, f.harbor, f.account, f.wire, f.alert, f.order, f.receipt?.id],
  }, async () => {
    await filings(exam.alert);
  });
  await check(S, "2", "referrals and support contacts are on Harbor's record", {
    item: "T14", core: "G16", needs: [f.harbor, f.receipt?.id, f.contacts?.length, f.referrals?.length],
  }, async () => {
    await filings(exam.support);
  });
  await check(S, "1", "the exam request is logged in a console queue", {
    item: "T13", core: "G14", needs: [f.harbor, f.receipt?.id],
  }, async () => {
    await filings();
  });
  // No completion-only endpoint. Enabling a button cannot satisfy the two
  // actions. Both wait until the API run has really delivered a full file,
  // which the core cannot do while Win history is unavailable and older
  // activity is unchecked on every full request.
  const bundle = pass("one bundled export with every section") && f.receipt?.subject_ref === f.harbor &&
    f.name === `Harbor Analytics Inc. ${f.run}` && f.wire && f.alert;
  let exported;
  await check(S, "3", "staff can run Harbor's record export from the console", {
    item: "K7", kind: "act", core: "G14", needs: [f.harbor, bundle, pass("the export log names purpose and requester")],
  }, async () => {
    const { receipt } = await ownRequest();
    // The duty is TFE compliance's. The product refuses the ordinary analyst.
    await refusedSeat("tfe_analyst", receipt.id);
    const entry = await examRow("tfe_compliance", receipt.id);
    must(!await offered(entry, /mark complete|release|download/i), "a decision is offered before inspection");
    await entry.getByRole("button", { name: /^inspect file$/i }).click();
    await entry.getByRole("button", { name: /^view source copy$/i }).click();
    must(!await entry.getByText("Incomplete file", { exact: true }).count(), "the full file is incomplete");
    const copy = entry.getByRole("region", { name: /^source copy$/i });
    await copy.waitFor();
    const sha256 = (await copy.getByLabel("SHA-256", { exact: true }).innerText()).trim();
    fullFile(Buffer.from(await copy.getByLabel("Original JSON", { exact: true }).innerText(), "utf8"), sha256, receipt.id);
    must(!await offered(entry, /release|download/i), "release is offered before the completeness review");
    await entry.getByRole("button", { name: /^mark complete$/i }).click();
    await entry.getByText(/^reviewed$/i).waitFor({ timeout: 30000 });
    must((await entry.getByLabel("SHA-256", { exact: true }).innerText()).trim() === sha256, "a different file was marked complete");
    exported = { id: receipt.id, sha256 };
  });
  await check(S, "4", "TFE releases the complete bundle to the bank seat from the console", {
    item: "T13", kind: "act", core: "G14", needs: [bundle, pass("a release step with a completeness check")],
  }, async () => {
    must(exported, "no complete file was reviewed in the console");
    let entry = await examRow("bank_bsa", exported.id);
    must(!await offered(entry, /inspect|mark complete|release|download/i), "the bank is offered the file before TFE releases it");
    entry = await examRow("tfe_compliance", exported.id);
    await entry.getByRole("button", { name: /^release to bank$/i }).click();
    await entry.getByText(/^released$/i).waitFor({ timeout: 30000 });
    entry = await examRow("bank_bsa", exported.id);
    must(await entry.getByText(/^released$/i).isVisible(), "release not visible to bank");
    must(/\d+:\d\d/.test(await entry.getByLabel("Fulfilled at", { exact: true }).innerText()) &&
      /^\d+ ms$/.test((await entry.getByLabel("Time to fulfill", { exact: true }).innerText()).trim()), "fulfilment time missing");
    const link = entry.getByRole("link", { name: /download export/i });
    must(await link.isVisible(), "bank cannot retrieve the release");
    const [saved] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), link.click()]);
    try {
      fullFile(fs.readFileSync(await saved.path()), exported.sha256, exported.id);
    } finally {
      await saved.delete();
    }
    await refusedSeat("bank_reviewer", exported.id);
  });
}

(async () => {
  browser = await chromium.launch();
  page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  try {
    const selected = process.argv[2];
    const runs = [s1, s2, s3, s4].filter((run) => !selected || selected === run.name);
    if (!runs.length) throw new Error("Expected s1, s2, s3 or s4");
    for (const run of runs) await run();
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(OUT, process.argv[2] ? "console-focused.json" : "console.json"), JSON.stringify({
      base: BASE, ran_at: new Date().toISOString(), checks,
      summit_api_run: !process.argv[2] || process.argv[2] === "s3" ? summitRun : undefined,
    }, null, 1));
    const gaps = checks.filter((c) => c.result !== "pass").length;
    console.log(`console walk: ${checks.length} checks, ${checks.length - gaps} pass, ${gaps} gap`);
  }
})();
