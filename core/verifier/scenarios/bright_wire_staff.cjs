// Run from bright_wire_staff.ts. Only run-specific public wire facts cross into this process.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PW || path.resolve("ui/node_modules/playwright"));
const { name, account, wires } = JSON.parse(process.argv[2]);
const base = new URL(process.env.CONSOLE_URL);
assert(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname) && base.protocol === "http:");
assert(name.startsWith("E2E independent staff wires ") && account && wires.length === 5);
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
const reasonType = (w) => w.hold === "daily_outbound_limit" ? /\bdaily\b/i : /\bper[\s-]wire\b/i;
const wrongType = (w) => w.hold === "daily_outbound_limit" ? /\bper[\s-]wire\b/i : /\bdaily\b/i;

function threshold(text, w, where) {
  const label = where + " for " + amount(w) + " must identify the " + (w.hold || "per_wire_limit") + " at $50,000";
  assert(reasonType(w).test(text) && /limit/i.test(text) && text.includes("$50,000.00"), label);
  assert(!wrongType(w).test(text), where + " mislabels the binding limit on " + w.id);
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
  if (!w.hold) {
    threshold(text, w, "ordinary wire");
    assert.equal(await record(page).count(), 0, "ordinary request has no exception");
    assert.match(text, /waiting for .*second approver/i);
    assert.match(text, /not sent yet/i);
    return;
  }
  const panel = await record(page).innerText();
  threshold(panel, w, "filed exception");
  assert(panel.includes(amount(w)), "exception record has the principal");
  assert(!wrongType(w).test(text), "wire heading or next step contradicts the exception type");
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
  assert(!wrongType(w).test(heading) || reasonType(w).test(heading), "queue heading excludes this kind of hold");
  await row.locator('a[href*="/wires/' + w.id + '"]').click();
  await page.waitForURL((u) => u.pathname === "/wires/" + w.id);
  await detail(page, w);
  await statusPills(page, "Held for review");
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
  await exact(a, w.approve ? "Recommend release" : "Recommend decline").click();
  await a.locator("textarea").fill(w.advice);
  await recommend(a).click();
  await exact(record(a), "Waiting for the bank").waitFor();
  await a.reload();
  await detail(a, w);
  assert.match(await a.getByTestId("wire-next-step").innerText(), /bank decides/i);
  assert.equal(await decision(a).count(), 0, "analyst cannot decide own advice");
  await b.reload();
  await detail(b, w);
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
    await p.reload();
    await detail(p, w);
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
    const analyst = await signIn(browser, "TFE_ANALYST");
    const bank = await signIn(browser, "BANK_REVIEWER");
    assert.notEqual(analyst.user, bank.user, "separate signed-in seats");
    const [parts, remainder, daily, declined, production] = wires;
    await fromQueue(analyst.page, production);
    for (const w of [parts, remainder]) {
      await open(analyst.page, "/wires/" + w.id);
      await detail(analyst.page, w);
    }
    for (const w of [production, daily, declined]) await review(w, analyst, bank);
  } finally {
    await browser.close();
  }
}

run().catch((error) => { console.error(error.message); process.exitCode = 1; });
