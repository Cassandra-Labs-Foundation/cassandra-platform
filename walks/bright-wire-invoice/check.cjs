// Run from check.ts. Only labeled demo order facts cross into this process.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PW || path.resolve("ui/node_modules/playwright"));
const { name, account, wires, invoice, disputed } = JSON.parse(process.argv[2]);
const base = new URL(process.env.CONSOLE_URL);
assert(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname) && base.protocol === "http:");
assert(name.startsWith("E2E invoice review ") && account && wires.length === 3 && invoice.wire_id === wires[0].id);
assert(disputed.wire_id === wires[2].id && disputed.subject_ref === invoice.subject_ref);
const originals = [invoice, disputed];
const exhibit = w => originals.find(d => d.wire_id === w.id);
const logins = {};
for (const line of fs.readFileSync("ui/.env.e2e", "utf8").split(/\r?\n/)) {
  const match = line.match(/^CONSOLE_E2E_([A-Z_]+)=(.*)$/);
  if (match) logins[match[1]] = match[2].replace(/^'(.*)'$/, "$1").replace(/^"(.*)"$/, "$1");
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const amount = (w) => usd.format(w.amount / 100);
const record = (p) => p.getByTestId("limit-exception");
const decision = (p) => p.getByRole("button", { name: "Record decision" });
const recommend = (p) => p.getByRole("button", { name: "Record recommendation" });
const exact = (p, label) => p.getByText(label, { exact: true });
const reasonType = /\bper[\s-]wire\b/i;
const wrongType = /\bdaily\b/i;

function threshold(text, w, where) {
  const label = where + " for " + amount(w) + " must identify the per-wire threshold at $50,000";
  assert(reasonType.test(text) && /limit/i.test(text) && text.includes("$50,000.00"), label);
  assert(!wrongType.test(text), where + " mislabels the binding limit on " + w.id);
}

async function open(page, route) {
  await page.goto(base.origin + route + "?charter=bank", { waitUntil: "domcontentloaded", timeout: 90000 });
  assert.equal(new URL(page.url()).pathname, route, "opened the requested staff page");
}

async function signIn(browser, seat) {
  const email = logins[seat + "_EMAIL"];
  const password = logins[seat + "_PASSWORD"];
  assert(email && password, "need a labeled staff login for " + seat);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(base.origin + "/login", { waitUntil: "networkidle", timeout: 90000 });
  assert.equal(new URL(page.url()).origin, base.origin);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await Promise.all([
    page.waitForURL((u) => u.origin === base.origin && !u.pathname.startsWith("/login")),
    page.click("button[type=submit]"),
  ]);
  const user = (await page.getByTestId("signed-in-name").first().innerText()).trim();
  assert(user, "signed-in staff name");
  return { page, user };
}

async function detail(page, w) {
  const main = page.locator("main");
  await exact(main, name).first().waitFor();
  const text = await main.innerText();
  for (const fact of [w.id, account, amount(w), "Maple Parts Co.", w.purpose]) {
    assert(text.includes(fact), "wrong or missing wire fact " + fact);
  }
  const panel = await record(page).innerText();
  threshold(panel, w, "filed exception");
  assert(panel.includes(amount(w)), "exception record has the principal");
  assert(!wrongType.test(text), "wire heading or next step contradicts the exception type");
}

// Both the instruction and reconciliation show a status. Check each panel.
async function statusPills(page, label) {
  for (const name of ["Wire", "Wire reconciliation"]) {
    const section = page.locator("main section").filter({ has: page.getByRole("heading", { name, exact: true }) });
    await exact(section, label).waitFor();
  }
}

async function fromQueue(page, w) {
  await open(page, "/approvals");
  const row = page.locator('tr[data-wire-id="' + w.id + '"]');
  await exact(row, name).waitFor();
  const cells = row.getByRole("cell");
  assert.equal((await cells.nth(1).innerText()).trim(), "Maple Parts Co.");
  assert.equal((await cells.nth(2).innerText()).trim(), amount(w));
  const why = await cells.nth(3).innerText();
  console.log("Queue", w.id, amount(w), why.split("\n")[0]);
  threshold(why, w, "queue");
  const heading = await page.locator("#held-wires").innerText();
  assert(!wrongType.test(heading) || reasonType.test(heading), "queue heading excludes this kind of hold");
  await row.locator('a[href*="/wires/' + w.id + '"]').click();
  await page.waitForURL((u) => u.pathname === "/wires/" + w.id);
  await detail(page, w);
  await statusPills(page, "Held for review");
}

const file = "/members/" + invoice.subject_ref;
const reads = ["/api/core/documents?subject_ref=" + invoice.subject_ref, ...originals.map(d => "/api/core/documents/" + d.id)];

async function anonymous(browser) {
  const guest = await browser.newContext();
  try {
    for (const route of reads) {
      const r = await guest.request.get(base.origin + route, { maxRedirects: 0 });
      assert([401, 403, 404].includes(r.status()), "anonymous document read allowed");
      const body = await r.text();
      for (const bit of originals.flatMap(d => [d.content_text, d.attached, d.wire_id, d.id])) {
        assert(!body.includes(bit), "anonymous response leaked invoice facts");
      }
    }
    const p = await guest.newPage();
    await p.goto(base.origin + file + "?charter=bank", { waitUntil: "networkidle" });
    const text = await p.locator("body").innerText();
    for (const d of originals) assert(!text.includes(d.attached) && !text.includes(d.content_text), "guest sees the order");
    assert(new URL(p.url()).pathname === "/login" || /Demo viewer/.test(text), "unknown guest access");
  } finally {
    await guest.close();
  }
}

async function fromFile(page, w) {
  const copy = exhibit(w);
  await open(page, file);
  await page.reload();
  await exact(page.locator("main"), name).first().waitFor();
  const entry = page.getByTestId("documents").locator("details").filter({ hasText: copy.attached });
  await entry.waitFor();
  assert.equal(await entry.count(), 1, "one filed copy");
  if (await entry.getAttribute("open") === null) await entry.locator("summary").click();
  const original = exact(entry, copy.content_text);
  await original.waitFor();
  assert.equal(await original.innerText(), copy.content_text, "read the full, unchanged original");
  const link = entry.locator('a[href*="/wires/' + w.id + '"]');
  await link.click();
  await page.waitForURL((u) => u.origin === base.origin && u.pathname === "/wires/" + w.id);
  await detail(page, w);
}

async function linked(page, w) {
  const panel = record(page);
  if (w.approve) {
    await panel.getByText(invoice.attached, { exact: false }).first().waitFor();
  } else {
    const text = await panel.innerText();
    for (const value of [invoice.id, invoice.attached, invoice.content_text, wires[0].advice, wires[0].reason]) {
      assert(!text.includes(value), "the separate decline inherited evidence");
    }
    if (!exhibit(w)) {
      for (const value of [disputed.id, disputed.attached, disputed.content_text, wires[2].advice, wires[2].reason]) {
        assert(!text.includes(value), "unsupported decline inherited the disputed order");
      }
    }
  }
}

async function review(w, analyst, bank) {
  const a = analyst.page;
  const b = bank.page;
  await fromQueue(a, w);
  await fromQueue(b, w);
  await exact(record(b), "Waiting for a TFE analyst").waitFor();
  assert.equal(await decision(b).count(), 0, "bank waits for TFE");
  assert.equal(await recommend(b).count(), 0, "bank cannot recommend");
  assert.equal(await decision(a).count(), 0, "analyst has no decision");
  if (exhibit(w)) {
    await fromFile(a, w);
    const list = await a.request.get(base.origin + reads[0]);
    assert.equal(list.status(), 200, "signed-in document list");
    assert.match(list.headers()["cache-control"] || "", /\bprivate\b/i);
    assert.match(list.headers()["cache-control"] || "", /\bno-store\b/i);
  }
  await exact(a, w.approve ? "Recommend release" : "Recommend decline").click();
  if (w.approve) {
    // Adjust the control to the deployed filing workflow while retaining the exact exhibit check.
    const choice = a.getByLabel("Invoice", { exact: true });
    const option = choice.getByRole("option", { name: invoice.attached });
    await option.waitFor({ state: "attached" });
    assert.equal(await option.getAttribute("value"), invoice.id, "the displayed choice is the filed original");
    await choice.selectOption({ value: invoice.id });
  } else if (exhibit(w)) {
    const choice = a.getByLabel("Invoice", { exact: true });
    const original = record(a).locator("details").filter({ hasText: disputed.attached });
    if (await original.getAttribute("open") === null) await original.locator("summary").click();
    await exact(original, disputed.content_text).waitFor();
    assert.equal(await choice.getByRole("option", { name: disputed.attached }).getAttribute("value"), disputed.id);
    assert.equal(await choice.inputValue(), "", "decline without citing the invoice");
    assert.equal((await choice.locator("option:checked").innerText()).trim(), "No invoice cited");
  }
  await a.locator("textarea").fill(w.advice);
  await recommend(a).click();
  await exact(record(a), "Waiting for the bank").waitFor();
  await a.reload();
  await detail(a, w);
  assert.match(await a.getByTestId("wire-next-step").innerText(), /bank decides/i);
  assert.equal(await decision(a).count(), 0, "analyst cannot decide own advice");
  await linked(a, w);
  await exact(record(a), w.advice).waitFor();
  if (exhibit(w)) await fromFile(b, w);
  else {
    await b.reload();
    await detail(b, w);
  }
  await linked(b, w);
  await exact(record(b), w.advice).waitFor();
  const advice = (text) => {
    assert(text.includes(w.advice) && text.includes(analyst.user) && text.includes("(TFE analyst)"), "saved TFE advice and writer");
    assert.match(text, w.approve ? /\bRelease\b/ : /\bDecline\b/);
  };
  advice(await record(b).innerText());
  await exact(record(b), "Waiting for the bank").waitFor();
  await exact(b, w.approve ? "Approve exception" : "Decline wire").click();
  await b.locator("textarea").fill(w.reason);
  await decision(b).click();
  const outcome = w.approve ? "Exception approved" : "Declined";
  await exact(record(b), outcome).waitFor();
  for (const p of [b, a]) {
    if (exhibit(w)) await fromFile(p, w);
    await p.reload();
    await detail(p, w);
    await linked(p, w);
    await exact(record(p), w.advice).waitFor();
    await exact(record(p), w.reason).waitFor();
    const panel = await record(p).innerText();
    advice(panel);
    assert(panel.includes(outcome) && panel.includes(w.reason) && panel.includes(bank.user) && panel.includes("(Bank reviewer)"),
      "saved bank decision and reviewer");
    await statusPills(p, w.approve ? "Submitted" : "Rejected");
    const text = await p.locator("main").innerText();
    assert.match(text, w.approve ? /waiting for .*second approver/i : /wire was not sent/i);
    assert.equal(await recommend(p).count() + await decision(p).count(), 0, "closed exception has no next decision");
  }
  console.log("Reopened with both seats", w.id, outcome);
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    await anonymous(browser);
    const analyst = await signIn(browser, "TFE_ANALYST");
    const bank = await signIn(browser, "BANK_REVIEWER");
    assert.notEqual(analyst.user, bank.user, "separate signed-in seats");
    for (const w of wires) await review(w, analyst, bank);
    await anonymous(browser);
  } finally {
    await browser.close();
  }
}

run().catch((error) => { console.error(error.message); process.exitCode = 1; });
