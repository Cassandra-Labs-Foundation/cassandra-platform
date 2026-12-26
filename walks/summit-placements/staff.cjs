const assert = require("node:assert/strict");
const fs = require("node:fs");
const { seats } = require("./access-staff.cjs");

const panel = page => page.locator("main").getByRole("region", { name: "Sweep", exact: true });
const action = /^run end.of.day sweep$/i;
const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const amountAt = async (region, label, expected) => {
  const value = region.getByLabel(label, { exact: true });
  await value.waitFor();
  assert.equal((await value.innerText()).trim(), amount.format(expected), label);
};
async function noAction(page) {
  const main = page.locator("main");
  const controls = /run .*sweep|sweep now|select .*bank|add .*bank|exclude .*bank|move funds|change allocation|set target|sign disclosure/i;
  for (const role of ["button", "link", "combobox", "checkbox"]) {
    for (const node of await main.getByRole(role, { name: controls }).all()) {
      assert(await node.isDisabled(), "unexpected authority to direct placements");
    }
  }
  assert.equal(await panel(page).locator("input:visible:enabled,select:visible:enabled,textarea:visible:enabled").count(), 0,
    "no user-specified placement inputs");
}

async function instruction(page, facts) {
  const main = page.locator("main");
  await main.getByText(facts.name, { exact: true }).first().waitFor();
  const region = panel(page);
  await region.waitFor();
  const text = (await region.innerText()).replace(/\s+/g, " ");
  assert.match(text, /post.pilot demo/i);
  assert.match(text, /program bank 7 excluded\b/i);
  assert.match(text, /Dan Wu/i);
  assert(text.includes(facts.account), "correct checking account");
  if (facts.version) assert(text.includes(facts.version), "accepted disclosure version");
  if (facts.receipt) assert(text.includes(facts.receipt), "independent receipt reference");
  return region;
}

async function verifyPlacements(page, facts) {
  const region = await instruction(page, facts);
  await amountAt(region, "Total", 6_000_000);
  await amountAt(region, "Operating balance", 240_000);
  await amountAt(region, "Sweep balance", 5_760_000);
  const table = region.getByRole("table", { name: "Program bank placements", exact: true });
  const rows = table.getByRole("row").filter({ has: page.getByRole("cell") });
  await rows.first().waitFor();
  assert.equal(await rows.count(), 24, "24 posted bank lines");
  for (let bank = 1; bank <= 25; bank++) {
    const label = "Program Bank " + bank;
    const match = rows.filter({ has: page.getByText(label, { exact: true }) });
    assert.equal(await match.count(), bank === 7 ? 0 : 1, "unique placement and exclusion for " + label);
    if (bank !== 7) {
      await match.getByText(label, { exact: true }).waitFor();
      await match.getByRole("cell", { name: "$240,000.00", exact: true }).waitFor();
    }
  }
  const id = (await region.getByLabel("Run ID", { exact: true }).innerText()).trim();
  assert(id, "posted run reference");
  if (facts.asOf) assert((await region.innerText()).includes(facts.asOf), "posting date");
  await noAction(page);
  return id;
}
module.exports = { verifyPlacements };

async function run() {
  const facts = JSON.parse(fs.readFileSync(0, "utf8"));
  assert(facts.account && facts.receipt && facts.asOf && facts.version, "specific funded E2E case");
  const { chromium } = require(process.env.PW);
  const browser = await chromium.launch({ headless: true });
  try {
    const { analyst, bank } = await seats(browser, facts);
    const restricted = async () => {
      await analyst.page.locator("main").getByText(facts.name, { exact: true }).first().waitFor();
      await noAction(analyst.page);
    };
    await restricted();
    const region = await instruction(bank.page, facts);
    await amountAt(region, "Total", 6_000_000);
    await amountAt(region, "Operating balance", 6_000_000);
    await amountAt(region, "Sweep balance", 0);
    await amountAt(region, "Target balance", 240_000);
    assert.equal(await region.locator("input:visible:enabled,select:visible:enabled,textarea:visible:enabled").count(), 0,
      "bank cannot override Dan's exclusion or specify recipients");
    const button = region.getByRole("button", { name: action });
    assert.equal(await button.count(), 1, "one available bank action");
    await button.click();
    await region.getByLabel("Run ID", { exact: true }).waitFor({ timeout: 60000 });
    const run_id = await verifyPlacements(bank.page, facts);
    await bank.page.reload({ waitUntil: "networkidle" });
    assert.equal(await verifyPlacements(bank.page, facts), run_id, "same run after reload");
    await analyst.page.reload({ waitUntil: "networkidle" });
    await restricted();
    console.log(JSON.stringify({ account: facts.account, run_id }));
  } finally { await browser.close(); }
}

if (require.main === module) run().catch(error => { console.error(error.message); process.exitCode = 1; });
