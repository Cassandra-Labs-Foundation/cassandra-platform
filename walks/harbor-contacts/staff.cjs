const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parseEnv } = require("node:util");
const { chromium } = require(process.env.PW);
const base = new URL(process.env.CONSOLE_URL);
const stage = process.argv[2];
const facts = JSON.parse(process.argv[3]);
assert(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
assert(facts.name.startsWith("E2E Harbor support review ct_") && facts.subject);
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
  assert.equal(new URL(page.url()).origin, base.origin);
  const user = (await page.getByTestId("signed-in-name").first().innerText()).trim();
  assert(user, "signed-in staff name");
  await page.getByRole("img", { name: "Signed in as " + user + ", " + role, exact: true }).first().waitFor();
  await page.locator("main").getByText(facts.name, { exact: true }).first().waitFor();
  return { page, user };
}

const rows = (parent) => parent.locator("li:visible, tr:visible, [role=row]:visible");
async function entry(page, parent, item) {
  const row = rows(parent).filter({ has: page.getByText(item.id, { exact: true }) });
  await row.waitFor();
  const text = (await row.innerText()).replace(/\s+/g, " ");
  assert(text.includes(item.message || item.reason), "original text on its own row");
  const stamp = row.locator("time[datetime]:visible").first();
  assert.match(await stamp.innerText(), /\d+:\d{2}/, "visible receipt time");
  assert.equal(Date.parse(await stamp.getAttribute("datetime")), Date.parse(item.created_at), "saved receipt time");
  return row;
}

async function refer(browser) {
  const { page } = await signIn(browser, "TFE_ANALYST", "TFE analyst");
  const inbox = page.getByRole("region", { name: /^support inbox$/i });
  await inbox.waitFor();
  assert.equal(await page.getByRole("link", { name: /view exam requests/i }).count(), 0);
  const ids = [];
  for (const { contact, reason } of facts.plans) {
    const row = await entry(page, inbox, contact);
    await row.getByRole("textbox", { name: /reason/i }).fill(reason);
    await row.getByRole("button", { name: /refer to (?:tfe )?compliance/i }).click();
    const receipt = row.getByLabel("Referral ID", { exact: true });
    await receipt.waitFor();
    const id = (await receipt.innerText()).trim();
    assert(id && !ids.includes(id), "distinct referral receipt");
    ids.push(id);
  }
  await page.reload({ waitUntil: "networkidle" });
  for (const [index, plan] of facts.plans.entries()) {
    const row = await entry(page, inbox, plan.contact);
    assert.equal((await row.getByLabel("Referral ID", { exact: true }).innerText()).trim(), ids[index]);
    assert.match(await row.innerText(), /compliance/i, "intended internal recipient");
  }
  const ordinary = await entry(page, inbox, facts.routine);
  assert.equal(await ordinary.getByLabel("Referral ID", { exact: true }).count(), 0);
  assert.equal(await rows(inbox).count(), facts.plans.length + 1, "only this business's intake");
  return ids;
}

async function inspect(page) {
  const request = facts.receipt;
  const link = page.getByRole("link", { name: /view exam requests/i });
  const expected = (url) => url.origin === base.origin && url.pathname === "/compliance" &&
    url.searchParams.get("subject_ref") === facts.subject;
  await Promise.all([page.waitForURL(expected), link.click()]);
  for (const reload of [false, true]) {
    if (reload) await page.reload({ waitUntil: "domcontentloaded" });
    const queue = page.getByRole("region", { name: /^exam requests$/i });
    const receipt = queue.getByRole("article").filter({ hasText: request.id });
    await receipt.waitFor();
    assert.equal(await queue.getByRole("article").count(), 1);
    const open = receipt.getByRole("button", { name: /view (?:records|support|contacts)/i });
    if (await open.count()) await open.click();
    for (const [label, expected] of [[/^support contacts$/i, facts.contacts], [/^referrals$/i, facts.referrals]]) {
      const section = receipt.getByRole("region", { name: label });
      for (const item of expected) {
        const row = await entry(page, section, item);
        const text = await row.innerText();
        if (item.contact_id) {
          await row.getByText(item.contact_id, { exact: true }).waitFor();
          assert(text.includes(item.created_by), "original analyst attribution");
          assert.match(text, /tfe compliance/i, "actual destination");
        } else assert.match(text, /in[- ]app/i, "original channel");
      }
      assert.equal(await rows(section).count(), expected.length, "all and only the original records");
    }
    const text = (await receipt.innerText()).replace(/\s+/g, " ");
    for (const value of [facts.name, request.requested_for, request.requested_by]) assert(text.includes(value));
    assert.match(text, /\b90[ -]days?\b/i);
    assert.match(text, /\bpending\b/i);
    const stamps = await receipt.locator("time[datetime]:visible").evaluateAll((nodes) =>
      nodes.map((node) => Date.parse(node.dateTime)));
    for (const time of [request.window_start, request.window_end]) assert(stamps.includes(Date.parse(time)));
    const all = await queue.innerText();
    for (const value of facts.excluded) assert(!all.includes(value), "no unrelated or later history");
    for (const role of ["button", "link"]) {
      assert.equal(await receipt.getByRole(role, { name: /download|release/i }).count(), 0, "no early release");
    }
  }
}

async function readers(browser) {
  const users = new Set();
  for (const [seat, role] of [["BANK_BSA", "Bank BSA officer"], ["TFE_COMPLIANCE", "TFE compliance"],
                             ["BANK_REVIEWER", "Bank reviewer"], ["TFE_ANALYST", "TFE analyst"]]) {
    const { page, user } = await signIn(browser, seat, role);
    users.add(user);
    if (seat !== "TFE_ANALYST") {
      assert.equal(await page.getByRole("region", { name: /^support inbox$/i }).count(), 0);
      assert.equal(await page.getByRole("button", { name: /refer to (?:tfe )?compliance/i }).count(), 0);
    }
    if (seat === "BANK_BSA" || seat === "TFE_COMPLIANCE") await inspect(page);
    else {
      assert.equal(await page.getByRole("link", { name: /view exam requests/i }).count(), 0);
      const destination = base.origin + "/compliance?subject_ref=" + encodeURIComponent(facts.subject);
      await page.goto(destination, { waitUntil: "networkidle" });
      await page.getByText(/your seat cannot view exam requests/i).waitFor();
      const text = await page.locator("main").innerText();
      const restricted = [facts.receipt.id, facts.receipt.requested_for,
        ...facts.contacts.map((c) => c.message), ...facts.referrals.map((r) => r.reason)];
      for (const value of restricted) assert(!text.includes(value), "private exam view withheld");
    }
  }
  assert.equal(users.size, 4, "distinct staff logins");
  return { id: facts.receipt.id };
}

async function run() {
  assert(["refer", "inspect"].includes(stage));
  const browser = await chromium.launch({ headless: true });
  try {
    console.log(JSON.stringify(await (stage === "refer" ? refer(browser) : readers(browser))));
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error.message); process.exitCode = 1; });
