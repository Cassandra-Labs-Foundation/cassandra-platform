const assert = require("node:assert/strict");
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { parseEnv } = require("node:util");
const { chromium } = require(process.env.PW);
const base = new URL(process.env.CONSOLE_URL);
const stage = process.argv[2];
const facts = JSON.parse(process.argv[3]);
assert(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
assert(facts.name.startsWith("E2E Harbor file ct_") && facts.subject);
const login = parseEnv(fs.readFileSync("ui/.env.e2e", "utf8"));

async function signIn(browser, seat, role) {
  const email = login["CONSOLE_E2E_" + seat + "_EMAIL"];
  const password = login["CONSOLE_E2E_" + seat + "_PASSWORD"];
  assert(email && password, "need labeled staff login for " + seat);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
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
  assert.equal(new URL(page.url()).origin, base.origin);
  assert.equal(new URL(page.url()).pathname, path);
  const user = (await page.getByTestId("signed-in-name").first().innerText()).trim();
  assert(user, "signed-in staff name");
  await page.getByRole("img", { name: "Signed in as " + user + ", " + role, exact: true }).first().waitFor();
  await page.locator("main").getByText(facts.name, { exact: true }).first().waitFor();
  return { page, user };
}

const control = (parent, name) => parent.getByRole("button", { name });
async function unavailable(parent, name) {
  for (const role of ["button", "link"]) {
    const controls = parent.getByRole(role, { name });
    for (const item of await controls.all()) assert(await item.isDisabled(), "unexpected action available");
  }
}

async function file(browser) {
  const { page } = await signIn(browser, "BANK_BSA", "Bank BSA officer");
  const form = page.getByRole("region", { name: /^exam request$/i });
  assert.match(await form.innerText(), /90[ -]days?/i);
  const scope = form.getByRole("combobox", { name: /scope/i });
  assert.match(await scope.locator("option:checked").innerText(), /full/i, "preserve full-file default");
  await scope.selectOption({ label: "Written support and referrals only" });
  await form.getByRole("textbox", { name: /purpose/i }).fill(facts.purpose);
  await control(form, /^request records$/i).click();
  const id = (await form.getByLabel("Request ID", { exact: true }).innerText()).trim();
  assert(/^[a-zA-Z0-9_-]+$/.test(id));
  return { id };
}

async function open(page) {
  const link = page.getByRole("link", { name: /view exam requests/i });
  await Promise.all([page.waitForURL((url) => url.origin === base.origin && url.pathname === "/compliance" &&
    url.searchParams.get("subject_ref") === facts.subject), link.click()]);
}

async function receipt(page, request) {
  const queue = page.getByRole("region", { name: /^exam requests$/i });
  const row = queue.getByRole("article").filter({ hasText: request.id });
  await row.waitFor();
  assert.equal(await queue.getByRole("article").count(), 2, "both separate scopes");
  const text = (await row.innerText()).replace(/\s+/g, " ");
  assert(text.includes(facts.name) && text.includes(request.requested_for), "right case and purpose");
  assert.match(text, /90[ -]days?/i);
  assert.match(text, request.scope === "full" ? /full/i : /written support and referrals only/i);
  const stamps = await row.locator("time[datetime]:visible").evaluateAll((nodes) =>
    nodes.map((node) => Date.parse(node.dateTime)));
  for (const field of ["window_start", "window_end"]) assert(stamps.includes(Date.parse(request[field])));
  if (request.scope === "full") {
    assert.match(text, /pending/i);
    await unavailable(row, /release|download|mark complete/i);
  } else {
    for (const out of facts.excluded) assert(!text.includes(out), "wrong case or later source included");
  }
  return row;
}

async function bankWaiting(page) {
  await receipt(page, facts.full);
  const row = await receipt(page, facts.limited);
  assert.match(await row.innerText(), /pending|reviewed|awaiting release/i);
  await unavailable(row, /inspect|review file|mark complete|release|download/i);
}

async function preview(row) {
  const file = row.getByRole("region", { name: /file preview/i });
  await file.waitFor();
  for (const [section, items] of Object.entries(facts.included)) {
    const region = file.getByRole("region", { name: section === "referrals" ? /^referrals$/i : /^support contacts$/i });
    const rows = region.locator("li:visible, tr:visible, [role=row]:visible");
    assert.equal(await rows.count(), items.length);
    for (const item of items) {
      const record = rows.filter({ hasText: item.id });
      const text = (await record.innerText()).replace(/\s+/g, " ");
      for (const field of [item.message || item.reason, item.created_by, item.contact_id].filter(Boolean)) {
        assert(text.includes(field), "original text, attribution and referral link");
      }
      const when = record.locator("time[datetime]:visible").first();
      assert.equal(Date.parse(await when.getAttribute("datetime")), Date.parse(item.created_at));
    }
  }
  const text = await file.innerText();
  for (const out of facts.excluded) assert(!text.includes(out), "excluded source in preview");
  const manifest_id = (await file.getByLabel("File ID", { exact: true }).innerText()).trim();
  const sha256 = (await file.getByLabel("SHA-256", { exact: true }).innerText()).trim();
  assert(manifest_id && /^[a-f0-9]{64}$/.test(sha256));
  return { manifest_id, sha256 };
}

async function retrieve(page, proof, reviewer) {
  await page.reload({ waitUntil: "networkidle" });
  await receipt(page, facts.full);
  const row = await receipt(page, facts.limited);
  const text = await row.innerText();
  assert.match(text, /\breleased\b/i);
  assert(text.includes(reviewer) && text.includes(proof.manifest_id), "releaser and reviewed file");
  const when = row.getByLabel("Fulfilled at", { exact: true });
  assert.match(await when.innerText(), /\d+:\d{2}/);
  const fulfilled_at = await when.getAttribute("datetime");
  const duration = await row.getByLabel("Time to fulfill", { exact: true }).innerText();
  assert.match(duration, /^\d+ ms$/);
  const elapsed_ms = Number.parseInt(duration, 10);
  assert.equal(elapsed_ms, Date.parse(fulfilled_at) - Date.parse(facts.limited.requested_at));
  const link = row.getByRole("link", { name: /download export/i });
  const target = new URL(await link.getAttribute("href"), base.origin);
  assert.equal(target.origin, base.origin, "use the authenticated console");
  assert(!/cass_test_|token=|signature=/i.test(target.href));
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  try {
    assert.equal(new URL(download.url()).origin, base.origin);
    assert.match(download.suggestedFilename(), /\.json$/i);
    const bytes = fs.readFileSync(await download.path());
    assert(createHash("sha256").update(bytes).digest("hex") === proof.sha256, "exact reviewed file");
    const file = JSON.parse(bytes.toString("utf8"));
    assert(file.request.id === facts.limited.id && file.request.subject_ref === facts.subject);
  } finally {
    await download.delete();
  }
  return { fulfilled_at, elapsed_ms };
}

async function release(browser) {
  const bank = await signIn(browser, "BANK_BSA", "Bank BSA officer");
  const tfe = await signIn(browser, "TFE_COMPLIANCE", "TFE compliance");
  const users = new Set([bank.user, tfe.user]);
  for (const [seat, role] of [["BANK_REVIEWER", "Bank reviewer"], ["TFE_ANALYST", "TFE analyst"]]) {
    const { page, user } = await signIn(browser, seat, role);
    users.add(user);
    assert.equal(await page.getByRole("link", { name: /view exam requests/i }).count(), 0);
    await page.goto(base.origin + "/compliance?subject_ref=" + encodeURIComponent(facts.subject), { waitUntil: "networkidle" });
    await page.getByText(/your seat cannot view exam requests/i).waitFor();
    await unavailable(page, /inspect file|mark complete|release|download export/i);
    const text = await page.locator("main").innerText();
    for (const item of [facts.limited, facts.full]) assert(!text.includes(item.id) && !text.includes(item.requested_for));
  }
  assert.equal(users.size, 4, "separate test accounts");
  await open(bank.page);
  await bankWaiting(bank.page);
  await open(tfe.page);
  const full = await receipt(tfe.page, facts.full);
  await control(full, /^inspect file$/i).click();
  await full.getByText(/incomplete/i).first().waitFor();
  assert.match(await full.innerText(), /identity|verification/i);
  assert.match(await full.innerText(), /win|ai conversations/i);
  await unavailable(full, /mark complete|release|download/i);
  const row = await receipt(tfe.page, facts.limited);
  await unavailable(row, /mark complete|release|download/i);
  await control(row, /^inspect file$/i).click();
  const proof = await preview(row);
  await unavailable(row, /release|download/i);
  await control(row, /^mark complete$/i).click();
  await row.getByText(/reviewed/i).first().waitFor();
  await bank.page.reload({ waitUntil: "networkidle" });
  await bankWaiting(bank.page);
  await tfe.page.reload({ waitUntil: "networkidle" });
  const reviewed = await receipt(tfe.page, facts.limited);
  const text = await reviewed.innerText();
  assert(text.includes(proof.manifest_id) && text.includes(proof.sha256), "reviewed original after reload");
  await control(reviewed, /^release to bank$/i).click();
  await reviewed.getByText(/^released$/i).waitFor();
  await unavailable(reviewed, /release to bank|download/i);
  const first = await retrieve(bank.page, proof, tfe.user);
  const second = await retrieve(bank.page, proof, tfe.user);
  assert.deepEqual(first, second, "same release after reload");
  return { ...proof, ...first, id: facts.limited.id };
}

async function run() {
  assert(["file", "release"].includes(stage));
  const browser = await chromium.launch({ headless: true });
  try {
    console.log(JSON.stringify(await (stage === "file" ? file(browser) : release(browser))));
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error.message); process.exitCode = 1; });
