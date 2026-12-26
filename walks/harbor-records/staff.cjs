const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parseEnv } = require("node:util");
const { chromium } = require(process.env.PW);
const base = new URL(process.env.CONSOLE_URL);
const facts = JSON.parse(process.argv[2]);
assert(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
assert(facts.name.startsWith("E2E independent records review ct_") && facts.subject && facts.id);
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

async function inspect(page) {
  const link = page.getByRole("link", { name: /view exam requests/i });
  const expected = (url) => url.origin === base.origin && url.pathname === "/compliance" &&
    url.searchParams.get("subject_ref") === facts.subject;
  await Promise.all([page.waitForURL(expected), link.click()]);
  for (const reload of [false, true]) {
    if (reload) await page.reload({ waitUntil: "domcontentloaded" });
    const queue = page.getByRole("region", { name: /^exam requests$/i });
    const receipt = queue.getByRole("article").filter({ hasText: facts.id });
    await receipt.waitFor();
    assert.equal(await queue.getByRole("article").count(), 1, "one request for this new business");
    const show = receipt.getByRole("button", { name: /view (?:records|wires|payments)/i });
    if (await show.count()) await show.click();
    for (const item of facts.orders) {
      // Alert identifiers may themselves contain the wire ID. Require two separate visible references.
      const wire = receipt.getByText(item.wire, { exact: true }).first();
      const alert = receipt.getByText(item.alert, { exact: true }).first();
      await wire.waitFor();
      await alert.waitFor();
      const row = receipt.locator("li:visible, tr:visible, [role=row]:visible").filter({ hasText: item.alert });
      assert.equal(await row.count(), 1, "one entry for this exact alert");
      const text = (await row.innerText()).replace(/\s+/g, " ");
      assert.match(text, /\bclosed\b/i, "actual alert status");
      assert(await row.getByText(item.wire, { exact: true }).count(), "alert identifies its own wire");
      const amount = (item.amount / 100).toLocaleString("en-US");
      const payment = receipt.locator("li:visible, tr:visible, [role=row]:visible")
        .filter({ has: page.getByText(item.wire, { exact: true }) }).filter({ hasText: "$" + amount });
      assert.equal(await payment.count(), 1, "one matching payment amount and wire reference");
      assert.match(await payment.innerText(), /\bcancell?ed\b/i, "withdrawn order is history");
    }
    const text = (await receipt.innerText()).replace(/\s+/g, " ");
    for (const value of [facts.name, facts.purpose, facts.account]) assert(text.includes(value), "case details missing");
    assert.match(text, /\bpending\b/i);
    assert.doesNotMatch(text, /\b(?:completed|fulfilled|released)\b/i);
    const all = await queue.innerText();
    for (const out of [facts.later.wire, facts.later.alert, facts.other]) {
      assert(!all.includes(out), "no later orders, later alerts or unrelated request");
    }
    for (const role of ["button", "link"]) {
      assert.equal(await receipt.getByRole(role, { name: /download|release/i }).count(), 0, "no early release");
    }
  }
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    const bank = await signIn(browser, "BANK_BSA", "Bank BSA officer");
    await inspect(bank.page);
    const compliance = await signIn(browser, "TFE_COMPLIANCE", "TFE compliance");
    assert.notEqual(compliance.user, bank.user, "independent logins");
    await inspect(compliance.page);
    for (const [seat, role] of [["BANK_REVIEWER", "Bank reviewer"], ["TFE_ANALYST", "TFE analyst"]]) {
      const { page } = await signIn(browser, seat, role);
      assert.equal(await page.getByRole("link", { name: /view exam requests/i }).count(), 0);
      const text = await page.locator("main").innerText();
      for (const privateValue of [facts.purpose, facts.id, ...facts.orders.map((o) => o.alert)]) {
        assert(!text.includes(privateValue), "exam details restricted");
      }
    }
    console.log("Both authorized staff reopened the same orders and alerts. Ordinary seats lacked the exam view.");
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error.message); process.exitCode = 1; });
