const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parseEnv } = require("node:util");
const { chromium } = require(process.env.PW);
const { inspect, support } = require("../harbor-acceptance/staff.cjs");

const base = new URL(process.env.CONSOLE_URL);
assert(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
const f = JSON.parse(fs.readFileSync(0, "utf8"));
assert(f.name === "Harbor Analytics Inc. " + f.run && /^ct_[a-z0-9_]+$/.test(f.run));
assert(f.receipt.subject_ref === f.harbor && f.receipt.status === "pending");
const login = parseEnv(fs.readFileSync("ui/.env.e2e", "utf8"));

async function signIn(browser, seat, role) {
  const email = login["CONSOLE_E2E_" + seat + "_EMAIL"];
  const password = login["CONSOLE_E2E_" + seat + "_PASSWORD"];
  assert(email && password, "need labeled staff login for " + seat);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: false });
  await page.goto(base.origin + "/login", { waitUntil: "networkidle", timeout: 90000 });
  assert.equal(new URL(page.url()).origin, base.origin);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await Promise.all([
    page.waitForURL((u) => u.origin === base.origin && !u.pathname.startsWith("/login")),
    page.click("button[type=submit]"),
  ]);
  const path = "/members/" + encodeURIComponent(f.harbor);
  await page.goto(base.origin + path + "?charter=bank", { waitUntil: "networkidle", timeout: 90000 });
  assert.equal(new URL(page.url()).origin, base.origin);
  assert.equal(new URL(page.url()).pathname, path);
  await page.locator("main").getByText(f.name, { exact: true }).first().waitFor();
  // Follow the member's own exam link. Reopen all original contacts and
  // both linked referrals after reload under each authorized duty.
  const user = await inspect(page, f, role, support);
  return { page, user, bank: seat === "BANK_BSA" };
}

async function waiting({ page, bank }) {
  const queue = page.getByRole("region", { name: /^exam requests$/i });
  const row = queue.getByRole("article").filter({ has: page.getByText(f.receipt.id, { exact: true }) });
  await row.getByRole("heading", { name: f.name, exact: true }).waitFor();
  assert.equal(await queue.getByRole("article").count(), 1);
  const text = (await row.innerText()).replace(/\s+/g, " ");
  for (const value of [f.receipt.requested_for, f.receipt.requested_by]) assert(text.includes(value));
  assert.match(text, /\bfull\b/i);
  assert.match(text, /\bpending\b/i);
  assert.match(text, /90[ -]days?/i);
  const times = row.locator("time[datetime]:visible");
  for (const [index, field] of ["requested_at", "window_start", "window_end"].entries()) {
    assert.equal(Date.parse(await times.nth(index).getAttribute("datetime")), Date.parse(f.receipt[field]));
  }
  for (const role of ["button", "link"]) {
    const name = bank ? /inspect file|mark complete|release|download/i : /mark complete|release|download/i;
    for (const action of await row.getByRole(role, { name }).all()) {
      assert(await action.isDisabled(), "no action on an incomplete file");
    }
  }
  assert.equal(await row.getByRole("region", { name: /file preview/i }).count(), 0);
  assert.equal(await row.getByLabel(/fulfilled at|time to fulfill/i).count(), 0);
  if (bank) {
    assert.equal(await row.getByRole("region", { name: /inspection findings/i }).count(), 0);
    assert.doesNotMatch(text, /win history|ai conversations|older open|[0-9a-f]{64}/i);
  }
  return row;
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    const bank = await signIn(browser, "BANK_BSA", "Bank BSA officer");
    await waiting(bank);
    const tfe = await signIn(browser, "TFE_COMPLIANCE", "TFE compliance");
    assert.notEqual(tfe.user, bank.user, "independent staff logins");
    const row = await waiting(tfe);
    await row.getByRole("button", { name: /^inspect file$/i }).click();
    await row.getByText(/incomplete/i).first().waitFor();
    const findings = row.getByRole("region", { name: /inspection findings/i });
    await findings.waitFor();
    const rows = findings.locator("li:visible, tr:visible, [role=row]:visible");
    // Match each result to its own source. A blanket missing list fails.
    const available = /\b(?:available|present|found)\b/i;
    for (const [label, expected] of [
      [/\bentity\b|business record/i, available],
      [/identity|company verification/i, /independent/i],
      [/identity|company verification/i, /missing|absent|no independent/i],
      [/screening/i, /missing|absent|no (?:independent )?screening/i],
      [/account decision|opening/i, /missing|absent|no (?:approved )?account/i],
      [/payment|wire/i, /missing|absent|no (?:account|payment|wire)/i],
      [/alert/i, /missing|absent|no (?:account|alert|linked|wire)/i],
      [/win\b|ai conversations/i, /unavailable|disabled|off in (?:the )?pilot/i],
      [/support contacts|questions/i, /\b3\b/],
      [/support contacts|questions/i, available],
      [/referrals/i, /\b2\b/],
      [/referrals/i, available],
      [/older|open or connected/i, /unchecked|not (?:yet )?checked|unresolved/i],
    ]) {
      const match = rows.filter({ hasText: label });
      assert.equal(await match.count(), 1, "one finding for " + label);
      const text = await match.innerText();
      assert.match(text, expected);
      if (expected === available) {
        assert.doesNotMatch(text, /unavailable|missing|absent|not (?:yet )?(?:available|found|present)/i);
      }
    }
    await waiting(tfe);
    for (const seat of [tfe, bank]) {
      await seat.page.reload({ waitUntil: "networkidle" });
      await waiting(seat);
    }
    console.log(JSON.stringify({ id: f.receipt.id, status: "pending" }));
  } finally {
    await browser.close();
  }
}

run().catch((error) => { console.error(error.message); process.exitCode = 1; });
