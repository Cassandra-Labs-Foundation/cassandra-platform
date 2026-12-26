const assert = require("node:assert/strict");
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { parseEnv } = require("node:util");
const { chromium } = require(process.env.PW);
const base = new URL(process.env.CONSOLE_URL);
const cases = JSON.parse(fs.readFileSync(0, "utf8"));
assert(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
assert.equal(cases.length, 2);
assert(/^Harbor Analytics Inc\. ct_/.test(cases[0].name));
assert(/^E2E independent records review ct_/.test(cases[1].name));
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
  const user = (await page.getByTestId("signed-in-name").first().innerText()).trim();
  assert(user, "signed-in staff name");
  await page.getByRole("img", { name: "Signed in as " + user + ", " + role, exact: true }).first().waitFor();
  return { page, user, officer: seat === "BANK_BSA" };
}

async function open(page, facts) {
  const path = "/members/" + encodeURIComponent(facts.receipt.subject_ref);
  await page.goto(base.origin + path + "?charter=bank", { waitUntil: "networkidle", timeout: 90000 });
  assert.equal(new URL(page.url()).origin, base.origin);
  assert.equal(new URL(page.url()).pathname, path);
  await page.locator("main").getByText(facts.name, { exact: true }).first().waitFor();
  const link = page.getByRole("link", { name: /view exam requests/i });
  await Promise.all([page.waitForURL((url) => url.origin === base.origin && url.pathname === "/compliance" &&
    url.searchParams.get("subject_ref") === facts.receipt.subject_ref), link.click()]);
}

async function pending({ page, officer }, { name, receipt }) {
  const queue = page.getByRole("region", { name: /^exam requests$/i });
  const row = queue.getByRole("article").filter({ has: page.getByText(receipt.id, { exact: true }) });
  await row.getByRole("heading", { name, exact: true }).waitFor();
  assert.equal(await row.count(), 1, "unique original request within the business");
  const text = (await row.innerText()).replace(/\s+/g, " ");
  assert.match(text, /\bfull\b/i);
  assert.match(text, /\bpending\b/i);
  assert.match(text, /90[ -]days?/i);
  for (const value of [receipt.requested_by, receipt.requested_for]) assert(text.includes(value));
  const times = row.locator("time[datetime]:visible");
  for (const [index, field] of ["requested_at", "window_start", "window_end"].entries()) {
    assert.equal(Date.parse(await times.nth(index).getAttribute("datetime")), Date.parse(receipt[field]));
  }
  for (const role of ["button", "link"]) {
    const action = officer ? /inspect|source copy|review file|mark complete|release|download/i :
      /review file|mark complete|release|download/i;
    for (const control of await row.getByRole(role, { name: action }).all()) {
      assert(await control.isDisabled(), "unexpected action on pending request");
    }
  }
  assert.equal(await row.getByLabel(/fulfilled at|time to fulfill/i).count(), 0);
  if (officer) {
    assert.equal(await row.getByRole("region", { name: /source copy|inspection findings|file preview/i }).count(), 0);
    assert.doesNotMatch(text, /[a-f0-9]{64}|manifest_|"client_file"|win history/i);
  }
  return row;
}

async function read(investigator, facts) {
  const row = await pending(investigator, facts);
  await row.getByRole("button", { name: /^inspect file$/i }).click();
  await row.getByText(/incomplete/i).first().waitFor();
  await row.getByRole("button", { name: /view source copy/i }).click();
  const file = row.getByRole("region", { name: /source copy/i });
  await file.waitFor();
  const manifest_id = (await file.getByLabel("File ID", { exact: true }).innerText()).trim();
  const sha256 = (await file.getByLabel("SHA-256", { exact: true }).innerText()).trim();
  const bytes = await file.locator("pre:visible").innerText();
  assert(manifest_id && /^[a-f0-9]{64}$/.test(sha256), "identified private copy");
  assert.equal(createHash("sha256").update(bytes).digest("hex"), sha256, "displayed bytes match the copy digest");
  const body = JSON.parse(bytes);
  assert.equal(body.request.id, facts.receipt.id);
  assert.equal(body.complete, false);
  assert(body.missing.includes("ai_conversations") && body.missing.includes("client_file"));
  await pending(investigator, facts);
  return { request_id: body.request.id, status: "pending", manifest_id, sha256 };
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    const officer = await signIn(browser, "BANK_BSA", "Bank BSA officer");
    const investigator = await signIn(browser, "TFE_COMPLIANCE", "TFE compliance");
    assert.notEqual(officer.user, investigator.user, "separate signed-in duty holders");
    const reports = [];
    for (const facts of cases) {
      await open(officer.page, facts);
      await pending(officer, facts);
      await open(investigator.page, facts);
      const first = await read(investigator, facts);
      await investigator.page.reload({ waitUntil: "networkidle" });
      const second = await read(investigator, facts);
      assert.deepEqual(first, second, "same inspected copy after reload");
      await officer.page.reload({ waitUntil: "networkidle" });
      await pending(officer, facts);
      reports.push(first);
    }
    console.log(JSON.stringify(reports));
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
