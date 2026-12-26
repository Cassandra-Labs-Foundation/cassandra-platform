// The bank officer's view of DR-77 on the wire and on the Sweep panel. Started
// by check.ts, which sends one JSON line to sign in, then one per look.
const assert = require("node:assert/strict");
const { createInterface } = require("node:readline");
const { seats } = require("../summit-placements/access-staff.cjs");
const { verifyPlacements } = require("../summit-placements/staff.cjs");

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const amount = (cents) => usd.format(cents / 100);
const WIRE = 120000000, SHARE = 24000000, TOTAL = 600000000;
const bankName = (id) => "Program Bank " + id.replace("program_bank_", "");

async function figure(region, label, expected) {
  const value = region.getByLabel(label, { exact: true });
  await value.waitFor();
  assert.equal((await value.innerText()).trim(), amount(expected), label);
}
async function open(page, path) {
  const base = new URL(process.env.CONSOLE_URL).origin;
  await page.goto(base + path + "?charter=bank", { waitUntil: "networkidle", timeout: 90000 });
  const here = new URL(page.url());
  assert(here.origin === base && here.pathname === path, "opened " + path);
  return page.locator("main");
}

async function wireRecord(page, f) {
  const held = f.phase === "held";
  const main = await open(page, "/wires/" + encodeURIComponent(f.wire));
  await main.getByText(f.name, { exact: true }).first().waitFor();
  const funding = main.getByRole("region", { name: "Funding sources", exact: true });
  await funding.waitFor();
  const text = (await main.innerText()).replace(/\s+/g, " ");
  for (const value of [f.wire, f.account, f.purpose, "Dan Wu", "Delta Research LLC", amount(WIRE)]) {
    assert(text.includes(value), "missing wire evidence " + value);
  }
  assert.match(text, /per[- ]wire limit\s*:?\s*\$1,200,000\.00\b/i);
  assert.match(text, /screen(?:ed|ing).*?(?:clear|no match)/i);
  assert.equal(await main.getByTestId("limit-exception").count(), 0, "within Summit's own limit");
  assert(!/second approver approved/i.test(text), "not approved");
  const record = main.locator("section").filter({ has: page.getByRole("heading", { name: "Wire", exact: true }) });
  await record.getByText(held ? "Submitted" : "Canceled", { exact: true }).waitFor();
  if (held) {
    assert.match(text, /waiting for .*second approver/i);
    assert.match(text, /not sent yet/i);
    assert.match(text, /no completed call is on file/i);
  } else {
    assert.match(text, /wire was not sent/i);
  }

  // Where the money came from, and that it adds up on the page itself.
  await funding.getByText(held ? "Reserved" : "Released", { exact: true }).first().waitFor();
  assert((await funding.innerText()).includes(f.run_id), "the sweep run it draws on");
  await figure(funding, "From operating", f.operating_cents);
  await figure(funding, "From program banks", SHARE * f.banks.length);
  await figure(funding, "Total", WIRE);
  const rows = funding.getByRole("table", { name: "Program banks used", exact: true })
    .getByRole("row").filter({ has: page.getByRole("cell") });
  await rows.first().waitFor();
  assert.equal(await rows.count(), f.banks.length, "only the banks used");
  for (const id of f.banks) {
    const row = rows.filter({ has: page.getByText(bankName(id), { exact: true }) });
    assert.equal(await row.count(), 1, "one line for " + bankName(id));
    await row.getByRole("cell", { name: amount(SHARE), exact: true }).waitFor();
  }
  await noAuthority(main);
}

// Staff read this record. They never approve for Lily or pick the banks.
async function noAuthority(main) {
  const controls = /approve|confirm|send|release|choose|change .*(bank|source)|select .*bank/i;
  for (const role of ["button", "combobox", "checkbox"]) {
    for (const node of await main.getByRole(role, { name: controls }).all()) {
      assert(await node.isDisabled(), "unexpected authority over the client's wire");
    }
  }
}

async function sweepPanel(page, f) {
  const held = f.phase === "held";
  await open(page, "/members/" + encodeURIComponent(f.summit));
  // Total, operating, sweep and all 24 placements are the same in both looks.
  assert.equal(await verifyPlacements(page, f), f.run_id, "same posted sweep");
  const region = page.locator("main").getByRole("region", { name: "Sweep", exact: true });
  await figure(region, "Reserved for wires", held ? WIRE : 0);
  await figure(region, "Available", held ? TOTAL - WIRE : TOTAL);
  const rows = region.getByRole("table", { name: "Program bank placements", exact: true }).getByRole("row");
  const marked = rows.filter({ hasText: amount(SHARE) + " reserved" });
  assert.equal(await marked.count(), held ? f.banks.length : 0, "placements marked as reserved");
  if (!held) return;
  for (const id of f.banks) {
    assert.equal(await marked.filter({ has: page.getByText(bankName(id), { exact: true }) }).count(), 1, bankName(id) + " reserved");
  }
  const link = region.locator('a[href*="/wires/' + f.wire + '"]').first();
  await link.waitFor();
}

async function run() {
  const { chromium } = require(process.env.PW);
  const browser = await chromium.launch({ headless: true });
  try {
    let facts, staff;
    for await (const line of createInterface({ input: process.stdin })) {
      const step = JSON.parse(line);
      if (!staff) {
        assert(step.account && step.summit && step.receipt && step.asOf, "specific funded E2E case");
        facts = step;
        staff = await seats(browser, facts);
        continue;
      }
      const f = { ...facts, ...step };
      assert(["held", "released"].includes(f.phase) && f.wire && f.run_id && f.banks.length &&
        f.operating_cents + SHARE * f.banks.length === WIRE, "one complete order");
      await wireRecord(staff.bank.page, f);
      await sweepPanel(staff.bank.page, f);
      if (f.phase === "held") {
        await noAuthority(await open(staff.analyst.page, "/wires/" + encodeURIComponent(f.wire)));
      }
      console.log(JSON.stringify({ wire: f.wire, phase: f.phase }));
    }
  } finally { await browser.close(); }
}

if (require.main === module) run().catch((error) => { console.error(error.message); process.exitCode = 1; });
