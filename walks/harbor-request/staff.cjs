const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parseEnv } = require("node:util");
const { chromium } = require(process.env.PW);
const inspectQueue = require("./queue.cjs");
const base = new URL(process.env.CONSOLE_URL);
const facts = JSON.parse(process.argv[2]);
assert(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
assert(facts.name.startsWith("E2E Harbor Analytics Inc. ct_") && facts.subject && facts.purpose);
const login = parseEnv(fs.readFileSync("ui/.env.e2e", "utf8"));

async function signIn(browser, seat, role) {
  const email = login["CONSOLE_E2E_" + seat + "_EMAIL"];
  const password = login["CONSOLE_E2E_" + seat + "_PASSWORD"];
  assert(email && password, "need labeled staff login for " + seat);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base.origin + "/login", { waitUntil: "networkidle", timeout: 90000 });
  assert.equal(new URL(page.url()).origin, base.origin);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await Promise.all([
    page.waitForURL((u) => u.origin === base.origin && !u.pathname.startsWith("/login")),
    page.click("button[type=submit]"),
  ]);
  const path = "/members/" + encodeURIComponent(facts.subject);
  await page.goto(base.origin + path + "?charter=bank", { waitUntil: "networkidle", timeout: 90000 });
  assert.equal(new URL(page.url()).pathname, path);
  const user = (await page.getByTestId("signed-in-name").first().innerText()).trim();
  assert(user, "signed-in staff name");
  await page.getByRole("img", { name: "Signed in as " + user + ", " + role, exact: true }).first().waitFor();
  await page.locator("main").getByText(facts.name, { exact: true }).first().waitFor();
  return { page, user };
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    const bank = await signIn(browser, "BANK_BSA", "Bank BSA officer");
    const form = bank.page.getByRole("region", { name: /^exam request$/i });
    assert.match(await form.innerText(), /\b90[ -]days?\b/i);
    await form.getByRole("textbox", { name: /purpose/i }).fill(facts.purpose);
    await form.getByRole("button", { name: /^request records$/i }).click();
    const receipt = form.getByLabel("Request ID", { exact: true });
    await receipt.waitFor();
    const id = (await receipt.innerText()).trim();
    assert(/^[a-zA-Z0-9_-]+$/.test(id), "receipt identifies this request");
    const expected = { ...facts, officer: bank.user, id };
    const stamp = await inspectQueue(bank.page, expected);
    const tfe = await signIn(browser, "TFE_COMPLIANCE", "TFE compliance");
    assert.notEqual(tfe.user, bank.user, "independent staff");
    assert.equal(await tfe.page.getByRole("button", { name: /^request records$/i }).count(), 0);
    await inspectQueue(tfe.page, { ...expected, stamp });
    for (const [seat, role] of [["BANK_REVIEWER", "Bank reviewer"], ["TFE_ANALYST", "TFE analyst"]]) {
      const { page } = await signIn(browser, seat, role);
      assert.equal(await page.getByRole("button", { name: /^request records$/i }).count(), 0);
      assert.equal(await page.getByRole("link", { name: /view exam requests/i }).count(), 0);
      assert(!(await page.locator("main").innerText()).includes(facts.purpose), "restricted case");
    }
    console.log(JSON.stringify({ id, stamp }));
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error.message); process.exitCode = 1; });
