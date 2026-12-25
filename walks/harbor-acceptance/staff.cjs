const assert = require("node:assert/strict");
const inspectQueue = require("../harbor-request/queue.cjs");

async function visibleTime(time, expected) {
  assert.match(await time.innerText(), /\d+:\d{2}/);
  assert.equal(Date.parse(await time.getAttribute("datetime")), Date.parse(expected), "saved time");
}

async function support(page, article, f) {
  await article.getByRole("button", { name: /view support contacts and referrals/i }).click();
  assert.equal(f.contacts.length, 3);
  assert.equal(f.referrals.length, 2);
  assert.deepEqual(f.referrals.map((r) => r.contact_id), f.contacts.slice(0, 2).map((c) => c.id));
  for (const [label, expected] of [["Support contacts", f.contacts], ["Referrals", f.referrals]]) {
    const section = article.getByRole("region", { name: label, exact: true });
    const rows = section.getByRole("listitem");
    await section.waitFor();
    assert.equal(await rows.count(), expected.length, "all and only this case's records");
    assert.equal(new Set(expected.map((entry) => entry.id)).size, expected.length, "distinct source records");
    for (const item of expected) {
      assert.equal(item.subject_ref, f.harbor, "source business");
      const date = Date.parse(item.created_at);
      assert(date >= Date.parse(f.receipt.window_start) && date <= Date.parse(f.receipt.window_end));
      const row = rows.filter({ has: page.getByText(item.id, { exact: true }) });
      await row.waitFor();
      await row.getByText(item.message || item.reason, { exact: true }).waitFor();
      await row.getByText(item.created_by, { exact: true }).waitFor();
      await visibleTime(row.locator("time[datetime]:visible"), item.created_at);
      if (item.contact_id) {
        await row.getByText(item.contact_id, { exact: true }).waitFor();
        assert.match(await row.innerText(), /referred to TFE compliance/i);
      } else assert.match(await row.innerText(), /in-app question/i);
    }
  }
}

async function alert(page, article, f) {
  await article.getByRole("button", { name: /view wires and alerts/i }).click();
  const account = article.locator("section").filter({ has: page.getByText(f.account, { exact: true }) });
  const row = account.getByRole("listitem").filter({ has: page.getByText(f.wire, { exact: true }) });
  await row.getByText(f.alert, { exact: true }).waitFor();
  assert.equal(f.order.alert, f.alert);
  const text = await row.innerText();
  assert.match(text, /\$12,000\.00\b/);
  assert.match(text, /\bcancell?ed\b/i);
  assert.match(text, /CTR threshold/i);
  assert.match(text, /\bopen\b/i);
  const times = row.locator("time[datetime]:visible");
  await visibleTime(times.nth(0), f.order.ordered);
  await visibleTime(times.nth(1), f.order.raised);
}

// Start on the member, navigate through its own link and verify the same
// pending filing before opening any records. Recheck each section on reload.
async function inspect(page, f, role, section) {
  const request = f.receipt;
  const signedIn = (await page.getByTestId("signed-in-name").first().innerText()).trim();
  assert(signedIn);
  await page.getByRole("img", { name: "Signed in as " + signedIn + ", " + role, exact: true }).first().waitFor();
  assert.equal(request.subject_ref, f.harbor);
  assert.equal(request.requested_for, "sponsor bank BSA review");
  await inspectQueue(page, {
    name: f.name, subject: f.harbor, id: request.id, purpose: request.requested_for,
    officer: request.requested_by, stamp: Date.parse(request.requested_at), others: f.others,
  });
  const queue = page.getByRole("region", { name: /^exam requests$/i });
  const receipt = queue.getByRole("article").filter({ has: page.getByText(request.id, { exact: true }) });
  for (const reload of section ? [false, true] : [false]) {
    if (reload) await page.reload({ waitUntil: "domcontentloaded" });
    await receipt.getByRole("heading", { name: f.name, exact: true }).waitFor();
    assert.equal(await receipt.getByLabel("Request ID", { exact: true }).innerText(), request.id);
    const times = receipt.locator("time[datetime]:visible");
    await visibleTime(times.nth(1), request.window_start);
    await visibleTime(times.nth(2), request.window_end);
    if (section) await section(page, receipt, f);
  }
  return signedIn;
}

module.exports = { alert, inspect, support };
