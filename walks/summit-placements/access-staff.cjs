const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parseEnv } = require("node:util");

async function signedIn(browser, seat, role, facts) {
  const base = new URL(process.env.CONSOLE_URL);
  assert(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname) &&
    !base.username && !base.password, "isolated local console only");
  assert(/^E2E Summit Bio Inc\. ct_/.test(facts.name) && facts.account && facts.summit, "labeled Summit case");
  const credentials = parseEnv(fs.readFileSync("ui/.env.e2e", "utf8"));
  const email = credentials["CONSOLE_E2E_" + seat + "_EMAIL"];
  const password = credentials["CONSOLE_E2E_" + seat + "_PASSWORD"];
  assert(email && password, "need dedicated test staff login for " + seat);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: false });
  await page.goto(base.origin + "/login", { waitUntil: "networkidle", timeout: 90000 });
  assert.equal(new URL(page.url()).origin, base.origin);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await Promise.all([
    page.waitForURL(u => u.origin === base.origin && !u.pathname.startsWith("/login")),
    page.click("button[type=submit]"),
  ]);
  const user = (await page.getByTestId("signed-in-name").first().innerText()).trim();
  assert(user, "signed-in staff name");
  await page.getByRole("img", { name: "Signed in as " + user + ", " + role, exact: true }).first().waitFor();
  const path = "/members/" + encodeURIComponent(facts.summit);
  await page.goto(base.origin + path + "?charter=bank", { waitUntil: "networkidle", timeout: 90000 });
  assert.equal(new URL(page.url()).origin, base.origin);
  assert.equal(new URL(page.url()).pathname, path);
  await page.locator("main").getByText(facts.name, { exact: true }).first().waitFor();
  return { page, user };
}

async function seats(browser, facts) {
  const analyst = await signedIn(browser, "TFE_ANALYST", "TFE analyst", facts);
  const bank = await signedIn(browser, "BANK_REVIEWER", "Bank reviewer", facts);
  assert.notEqual(analyst.user, bank.user, "separate signed-in seats");
  return { analyst, bank };
}
module.exports = { seats };

async function run() {
  const facts = JSON.parse(fs.readFileSync(0, "utf8"));
  const { review, content_text, account } = facts;
  assert.equal(review.length, 2);
  assert(content_text.startsWith("E2E board resolution") && content_text.includes(account));
  const { chromium } = require(process.env.PW);
  const browser = await chromium.launch({ headless: true });
  try {
    const { analyst, bank } = await seats(browser, facts);
    const approval = /^approve sweep access$/i;
    const restricted = async () => {
      const main = analyst.page.locator("main");
      await main.getByText(facts.name, { exact: true }).first().waitFor();
      assert.equal(await main.getByRole("button", { name: approval }).count(), 0, "TFE cannot approve");
      assert(!(await main.innerText()).includes(content_text), "TFE does not see private resolution");
    };
    await restricted();
    const region = bank.page.getByRole("region", { name: "Sweep access", exact: true });
    const row = p => region.getByRole("article").filter({ hasText: p.who });
    await region.getByText(content_text, { exact: true }).waitFor();
    assert.equal(await region.getByRole("article").count(), 2);
    for (const p of review) {
      const article = row(p);
      assert.equal(await article.count(), 1);
      const text = await article.innerText();
      assert(text.includes(p.claim) && text.toLowerCase().includes(p.role) && /pending/i.test(text), "correct pending claim");
      await article.getByLabel("Review reason", { exact: true }).fill(p.reason);
      await article.getByRole("button", { name: approval }).click();
      await article.getByText(/active/i).first().waitFor();
    }
    await bank.page.reload({ waitUntil: "networkidle" });
    await region.getByText(content_text, { exact: true }).waitFor();
    for (const p of review) {
      const article = row(p);
      const text = await article.innerText();
      assert([p.reason, p.claim, bank.user].every(s => text.includes(s)) && /active/i.test(text), "saved bank decision");
      assert(Number.isFinite(Date.parse(await article.locator("time[datetime]:visible").last().getAttribute("datetime"))));
      assert.equal(await article.getByRole("button", { name: approval }).count(), 0);
    }
    await analyst.page.reload({ waitUntil: "networkidle" });
    await restricted();
    console.log(JSON.stringify({ account, approved: 2 }));
  } finally { await browser.close(); }
}

if (require.main === module) run().catch(error => { console.error(error.message); process.exitCode = 1; });
