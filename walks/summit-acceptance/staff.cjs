// Loaded by core/verifier/scenarios/console_walk.cjs. No additional scorecard.
// Only this run's signed-in bank review. Never open a payment action.
const assert = require("node:assert/strict");
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const amount = (cents) => usd.format(cents / 100);
const exact = (locator, label) => locator.getByText(label, { exact: true }).first().waitFor();

module.exports = async function summit({ check, as, open, base, facts: f, checks }) {
  const passed = (step, count = 1) => {
    const rows = checks.filter((entry) => entry.step === step);
    return rows.length === count && rows.every((entry) => entry.result === "pass" && !entry.stand_in);
  };
  const authorized = process.env.SUMMIT_POST_PILOT_DEMO === "1";
  // A missing independent KYB receipt blocks the original API position.
  // Read only the funds and access this same case actually established.
  const setup = checks.filter((entry) => entry.step === "0");
  const ready = authorized && setup.length === 1 && !setup[0].stand_in &&
    ["blocked", "pass"].includes(setup[0].result) && /^ct_[a-z0-9]+_[0-9]+$/.test(f.run) &&
    f.name === "E2E Summit Bio Inc. " + f.run && f.account && f.summit &&
    f.receipt?.id && f.receipt.sender && f.receipt.posting && f.receipt.amount_cents === 600000000 &&
    Date.parse(f.receipt.approved) <= Date.parse(f.receipt.reviewed) &&
    Date.parse(f.receipt.reviewed) <= Date.parse(f.receipt.credited);
  const posted = ready && passed("1", 2) && passed("2") && passed("3") && f.enrollment && f.sweepRun && f.asOf;
  const readable = posted && passed("4") && f.version;
  async function review(path, inspect) {
    const url = new URL(base);
    // The scenario console defaults to a public URL for unrelated runs.
    // Never submit credentials there for this local Summit review.
    assert(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      !url.username && !url.password && url.origin === base, "use the isolated signed-in console");
    const page = await as("bank_reviewer").catch(() => {
      // Playwright's diagnostic for a failed fill can include the supplied value.
      throw new Error("Unable to sign in as the Summit bank reviewer");
    });
    await open(path);
    for (const again of [false, true]) {
      if (again) await page.reload({ waitUntil: "domcontentloaded" });
      const here = new URL(page.url());
      assert.equal(here.origin, base);
      assert.equal(here.pathname, path);
      assert.equal(here.searchParams.get("charter"), "bank");
      const who = (await page.getByTestId("signed-in-name").first().innerText()).trim();
      assert(who, "staff identity missing");
      await page.getByRole("img", { name: "Signed in as " + who + ", Bank reviewer", exact: true }).first().waitFor();
      await inspect(page, page.locator("main"));
    }
  }

  const account = "/accounts/" + encodeURIComponent(f.account);
  await check("s3", "1", "bank reopens Summit's approved operating balance and separate Series A credit", {
    needs: [ready],
  }, async () => {
    await review(account, async (_, main) => {
      await main.getByRole("heading", { name: /incoming wires|inbound wires/i }).first().waitFor();
      const rows = main.locator("[data-inbound-id]:visible");
      await rows.first().waitFor();
      assert.equal(await rows.count(), 1);
      const row = rows.first();
      assert.equal(await row.getAttribute("data-inbound-id"), f.receipt.id);
      await exact(row, amount(600000000));
      await exact(row, /^credited$/i);
      const detail = await row.innerText();
      assert(detail.includes(f.receipt.sender));
      assert.match(detail, /clear|no sanctions match/i);
      assert.match(detail, /within expectation|matches expected/i);
      const times = await row.locator("time:visible").evaluateAll((nodes) =>
        nodes.map((node) => [node.dateTime, node.innerText]));
      assert(times.some(([stamp, label]) => Date.parse(stamp) === Date.parse(f.receipt.reviewed) && /\d+:\d\d/.test(label)));
      const text = (await main.innerText()).replace(/\s+/g, " ");
      assert(text.includes(f.account) && text.includes(f.name), "this run's customer and account");
      assert.match(text, /\bopen\b/i);
      const funds = await main.getByRole("region", { name: "Incoming wires", exact: true }).innerText();
      const value = funds.match(/\bavailable(?: balance| funds)?\s*:?\s*(\$[\d,]+\.\d{2})\b/i);
      // Operating cash set aside for this run's own pending wire is not available.
      const reserved = f.reservation?.operating_cents ?? 0;
      assert.equal(value?.[1], amount((posted ? 24000000 : 600000000) - reserved), "current operating balance");
    });
  });

  await check("s3", "4", "bank sees Dan's signed sweep, exclusion and the same 24 placements", {
    item: "T12", core: "G13", needs: [readable],
  }, async () => {
    const { verifyPlacements } = require("../summit-placements/staff.cjs");
    await review("/members/" + encodeURIComponent(f.summit), async (page) => {
      const runId = await verifyPlacements(page, { ...f, receipt: f.receipt.id });
      assert.equal(runId, f.sweepRun, "same posting as the API run");
    });
  });

  await check("s3", "6", "bank sees the screened $1.2M Delta order, correct limit and second-approval state", {
    item: "K1", needs: [readable, f.wire, passed("6", 3)],
  }, async () => {
    await review("/wires/" + encodeURIComponent(f.wire), async (_, main) => {
      await exact(main, f.name);
      const text = (await main.innerText()).replace(/\s+/g, " ");
      for (const value of [f.wire, f.account, "Dan Wu", "Delta Research LLC", amount(120000000)]) {
        assert(text.includes(value), "missing wire evidence " + value);
      }
      assert.match(text, /per[- ]wire limit\s*:?\s*\$1,200,000\.00\b/i);
      assert.match(text, /screen(?:ed|ing).*?(?:clear|no match)/i);
      assert.equal(await main.getByTestId("limit-exception").count(), 0);
      // Follows the payment itself. The returns can still be open after it.
      if (f.sent) {
        assert.match(text, /second approver approved/i);
        assert.match(text, /Lily Shah/);
        assert.match(text, /\bcompleted\b/i);
      } else {
        assert.match(text, /waiting for .*second approver/i);
        assert.match(text, /not sent yet/i);
      }
    });
  });

  await check("s3", "8", "bank opens the actual issued statement and checks each bank's interest and balance", {
    item: "K9", core: "no read", needs: [readable, passed("5"), passed("6", 3), passed("7", 3), passed("8", 2),
      f.statement?.id, f.statement?.period, f.statement?.lines?.length],
  }, async () => {
    const stmt = f.statement;
    await review(account, async (page, main) => {
      const row = main.getByRole("row").filter({ has: page.getByText(stmt.period, { exact: true }) });
      await row.getByRole("link", { name: /statement/i }).click();
      const copy = page.getByRole("region", { name: /monthly statement/i });
      for (const label of [f.name, f.account, stmt.id, stmt.period, amount(stmt.interest_paid_cents),
        amount(stmt.closing_balance_cents)]) await exact(copy, label);
      const table = copy.getByRole("table", { name: /program bank/i });
      const lines = table.getByRole("row").filter({ has: page.getByRole("cell") });
      assert.equal(await lines.count(), stmt.lines.length);
      assert.equal(new Set(stmt.lines.map((line) => line.bank)).size, stmt.lines.length);
      for (const line of stmt.lines) {
        const bank = lines.filter({ has: page.getByRole("cell", { name: line.bank, exact: true }) });
        assert.deepEqual(await bank.getByRole("cell").allInnerTexts(),
          [line.bank, amount(line.balance_cents), amount(line.interest_cents)]);
      }
      // Return via the visible account link before the second inspection.
      await copy.getByRole("link", { name: f.account, exact: true }).click();
      await page.waitForURL((u) => u.origin === base && u.pathname === account);
    });
  });
};
