const assert = require("node:assert/strict");

// Called on the correct member page by both the focused and scored walks.
module.exports = async function inspectQueue(page, { subject, name, purpose, officer, id, stamp, others = 0 }) {
  const link = page.getByRole("link", { name: /view exam requests/i });
  const origin = new URL(page.url()).origin;
  const rightQueue = (url) => url.origin === origin && url.pathname === "/compliance" &&
    url.searchParams.get("subject_ref") === subject;
  assert(rightQueue(new URL(await link.getAttribute("href"), origin)), "queue for this business");
  await Promise.all([page.waitForURL(rightQueue), link.click()]);
  for (const reload of [false, true]) {
    if (reload) await page.reload({ waitUntil: "domcontentloaded" });
    const queue = page.getByRole("region", { name: /^exam requests$/i });
    const row = queue.getByRole("article").filter({ hasText: id });
    await row.waitFor();
    // `others` counts this business's earlier requests, when a run released one.
    assert.equal(await queue.getByRole("article").count(), 1 + others, "only this new member's request");
    const text = (await row.innerText()).replace(/\s+/g, " ");
    for (const value of [name, id, purpose, officer]) assert(text.includes(value), "missing original request detail");
    assert.match(text, /\b90[ -]days?\b/i);
    assert.match(text, /\bpending\b/i);
    assert.doesNotMatch(text, /\b(?:completed|fulfilled|released)\b/i);
    for (const role of ["button", "link"]) {
      assert.equal(await row.getByRole(role, { name: /download|release/i }).count(), 0, "no early release");
    }
    const when = row.locator("time[datetime]:visible").first();
    assert.match(await when.innerText(), /\d+:\d{2}/, "visible request time");
    const observed = Date.parse(await when.getAttribute("datetime"));
    assert(Number.isFinite(observed), "valid request time");
    stamp ??= observed;
    assert.equal(observed, stamp, "unchanged request time");
  }
  return stamp;
};
