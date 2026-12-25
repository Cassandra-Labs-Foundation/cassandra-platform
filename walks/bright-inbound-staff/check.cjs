// The Deno parent supplies original bank facts only. Each seat signs in separately.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseEnv } = require("node:util");
const { chromium } = require(process.env.PW || path.resolve("ui/node_modules/playwright"));
const { name, account, receipts, balance } = JSON.parse(process.argv[2]);
const base = new URL(process.env.CONSOLE_URL);
assert(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
assert(name.startsWith("E2E independent staff funding ") && account && receipts.length <= 3);
const login = parseEnv(fs.readFileSync("ui/.env.e2e", "utf8"));
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents) => usd.format(cents / 100);
const exact = (locator, label) => locator.getByText(label, { exact: true }).first().waitFor();

async function signIn(browser, seat) {
  const email = login["CONSOLE_E2E_" + seat + "_EMAIL"];
  const password = login["CONSOLE_E2E_" + seat + "_PASSWORD"];
  assert(email && password, "need a labeled staff login for " + seat);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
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

async function statement(page) {
  const main = page.locator("main");
  await main.getByRole("heading", { name: /incoming wires|inbound wires/i }).first().waitFor();
  const rows = main.locator("[data-inbound-id]:visible");
  if (receipts.length) {
    await rows.nth(receipts.length - 1).waitFor();
  } else {
    await main.getByText(/no (incoming|inbound) wires/i).first().waitFor();
  }
  const text = (await main.innerText()).replace(/\s+/g, " ");
  assert(text.includes(account), "staff must be looking at the intended checking account");
  const amount = text.match(/\bavailable(?: balance| funds)?\s*:?\s*(\$[\d,]+\.\d{2})\b/i);
  assert.equal(amount?.[1], money(balance), "available funds on the account");
  assert.equal(await rows.count(), receipts.length, "no missing, duplicated or unrelated receipts");
  for (const receipt of receipts) {
    const row = main.locator('[data-inbound-id="' + receipt.id + '"]:visible');
    assert.equal(await row.count(), 1, "one record per bank instruction");
    const detail = await row.innerText();
    assert(detail.includes(receipt.sender), "correct originator on " + receipt.id);
    await exact(row, money(receipt.cents));
    assert.match(detail, /\bclear\b|no sanctions match/i, "sender screening result");
    const times = await row.locator("time:visible").evaluateAll((items) =>
      items.map((item) => [item.dateTime, item.innerText]));
    assert(times.some(([stamp, label]) => Date.parse(stamp) === Date.parse(receipt.reviewed) && /\d+:\d\d/.test(label)),
      "original sender review time on " + receipt.id);
    if (receipt.status === "credited") {
      await exact(row, /^credited$/i);
      assert.match(detail, /within expectation|matches expected/i);
      assert.doesNotMatch(detail, /above expectation|exceeds expected/i);
    } else {
      await exact(row, receipt.status === "returned" ? /^returned$/i : /^(held( for review)?|in review)$/i);
      assert.equal(await row.getByText(/^credited$/i).count(), 0, "excess receipt cannot be credited");
      assert.match(detail, /above expectation|exceeds expected|above expected/i);
      assert.doesNotMatch(detail, /within expectation|matches expected/i);
    }
  }
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    const analyst = await signIn(browser, "TFE_ANALYST");
    const bank = await signIn(browser, "BANK_REVIEWER");
    assert.notEqual(analyst.user, bank.user, "separate signed-in seats");
    for (const { page } of [analyst, bank]) {
      const route = "/accounts/" + encodeURIComponent(account);
      await page.goto(base.origin + route + "?charter=bank", { waitUntil: "domcontentloaded", timeout: 90000 });
      assert.equal(new URL(page.url()).pathname, route);
      await statement(page);
      await page.reload({ waitUntil: "domcontentloaded" });
      await statement(page);
    }
    console.log("Both staff seats reopened", account, money(balance), receipts.map((r) => r.status));
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error.message); process.exitCode = 1; });
