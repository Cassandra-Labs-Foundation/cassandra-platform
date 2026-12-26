// Read-only follow-up on the retained, labeled output of check.ts.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { parseEnv } from "node:util";

const log = readFileSync(process.argv[2], "utf8");
const run = log.match(/run: "(ct_[a-z0-9_]+)"/)?.[1];
const entity = log.match(/entity_id: "(ent_[a-f0-9-]+)"/)?.[1];
const account = log.match(/account: "(acct_[a-f0-9-]+)"/)?.[1];
const wire = log.match(/Reopened with both seats ([a-f0-9-]+) Exception approved/)?.[1];
const declined = log.match(/Verified uncited invoice decline ([a-f0-9-]+)/)?.[1];
assert(run && entity && account && wire && declined && wire !== declined &&
  log.includes("Reopened with both seats " + declined + " Declined") && log.includes("Reconciled the funded balance after cleanup") &&
  log.includes("1 passed | 0 failed"), "Supply one completed invoice walk log without ANSI color");
const demo = "https://jynsipdvrgqdkeqrlzcv.functions.supabase.co/api";
const ui = parseEnv(readFileSync("ui/.env.local", "utf8"));
assert(ui.CORE_API_URL === demo && ui.CORE_API_KEY && ui.CONSOLE_SESSION_SECRET && ui.CONSOLE_STAFF);
const credentials = parseEnv(readFileSync("ui/.env.e2e", "utf8"));
const { chromium } = createRequire(import.meta.url)(resolve(process.env.PW || "ui/node_modules/playwright"));
const sha = (s) => createHash("sha256").update(s).digest("hex");
const port = Number(process.env.GUEST_TRACE_PORT || 38000 + parseInt(sha(process.cwd()).slice(0, 4), 16) % 20000);
assert(Number.isInteger(port) && port > 1023 && port <= 65535);
const origin = "http://localhost:" + port;
const expected = "Test " + run + ". Maple Parts Co. bills E2E invoice review " + run + " $120,000 for production order MP-1002.";
const advice = "Order MP-1002 matches the attached invoice. No paid history on this demo file. " + run;
const decision = "Grant this one order subject to beneficiary checks and customer approval. " + run;
const filename = "invoice-" + run + ".txt";
const discrepancy = {
  filename: "disputed-" + run + ".txt",
  text: "Test " + run + ". Maple Parts Co. bills E2E invoice review " + run + " $89,000 for production order MP-1003.",
  advice: "The invoice bills $89,000 against a $90,000 request. Decline the discrepancy. " + run,
  decision: "Decline until Maple confirms the revised principal. " + run,
};

async function staff(browser, seat) {
  const page = await browser.newPage();
  try {
    await page.goto(origin + "/login");
    assert.equal(new URL(page.url()).origin, origin);
    const prefix = "CONSOLE_E2E_" + seat;
    await page.fill("#email", credentials[prefix + "_EMAIL"]);
    await page.fill("#password", credentials[prefix + "_PASSWORD"]);
    await Promise.all([
      page.waitForURL(u => u.origin === origin && !u.pathname.startsWith("/login")),
      page.click("button[type=submit]"),
    ]);
    const who = (await page.getByTestId("signed-in-name").first().innerText()).trim();
    assert(who);
    await page.goto(origin + "/wires/" + wire + "?charter=bank");
    const panel = page.getByTestId("limit-exception");
    await panel.waitFor();
    await page.reload();
    await panel.locator("summary").filter({ hasText: filename }).click();
    for (const bit of [expected, advice, decision, who, "Exception approved"]) {
      assert((await panel.innerText()).includes(bit), seat + " should reopen its signed decision and original");
    }
    const get = async (path) => {
      const r = await page.request.get(origin + "/api/core/" + path, { maxRedirects: 0 });
      assert.equal(r.status(), 200);
      assert.match(r.headers()["cache-control"], /private.*no-store/i);
      return r.json();
    };
    const saved = await get("wire-transfers/" + wire);
    assert.equal(saved.status, "canceled");
    assert.equal(saved.account_id, account);
    const ex = saved.limit_exception;
    assert.equal(ex.recommendation, "release");
    assert.equal(ex.outcome, "approve");
    assert.equal(ex.recommendation_reason, advice);
    assert.equal(ex.decision_reason, decision);
    assert(ex.recommended_by && ex.decided_by && ex.recommended_by !== ex.decided_by);
    const doc = await get("documents/" + ex.document_id);
    assert(doc.id && doc.id === ex.document_id && doc.subject_ref === entity && doc.wire_id === wire);
    assert.equal(doc.content_text, expected);
    assert.equal(doc.content_sha256, sha(expected));
    console.log(seat, "reopened the exact invoice and both reasons after cancellation");
    const rejected = await get("wire-transfers/" + declined);
    assert.equal(rejected.status, "rejected");
    assert.equal(rejected.account_id, account);
    const review = rejected.limit_exception;
    assert.equal(review.document_id ?? null, null, "do not invent a citation");
    assert.equal(review.recommendation, "decline");
    assert.equal(review.outcome, "decline");
    assert.equal(review.recommendation_reason, discrepancy.advice);
    assert.equal(review.decision_reason, discrepancy.decision);
    assert.equal(review.recommended_by, ex.recommended_by);
    assert.equal(review.decided_by, ex.decided_by);
    const copies = await get("documents?subject_ref=" + entity + "&wire_id=" + declined);
    assert.equal(copies.data.length, 1);
    const disputed = copies.data[0];
    assert(disputed.id && disputed.id !== doc.id && disputed.subject_ref === entity && disputed.wire_id === declined);
    assert.equal(disputed.attached, discrepancy.filename);
    assert.equal(disputed.content_text, discrepancy.text);
    assert.equal(disputed.content_sha256, sha(discrepancy.text));
    assert.deepEqual(await get("documents/" + disputed.id), disputed);
    console.log(seat, "reopened the disputed original and both uncited reasons after rejection");
    return { who, ex, review, disputed };
  } finally {
    await page.context().close();
  }
}

async function check(browser) {
  const a = await staff(browser, "TFE_ANALYST");
  const b = await staff(browser, "BANK_REVIEWER");
  assert.notEqual(a.who, b.who);
  assert.deepEqual(a.ex, b.ex);
  assert.deepEqual(a.review, b.review);
  assert.deepEqual(a.disputed, b.disputed);
  const guest = await browser.newContext();
  const me = await guest.request.get(origin + "/api/auth/me");
  assert.equal((await me.json()).guest, true);
  const errors = [];
  await checkOrder(guest, errors, a, b, wire, "canceled", a.ex,
    { citation: a.ex.document_id, digest: sha(expected), filename, text: expected, advice, decision });
  await checkOrder(guest, errors, a, b, declined, "rejected", a.review,
    { document: a.disputed.id, digest: a.disputed.content_sha256, ...discrepancy, discrepancy: "$89,000" });
  await guest.close();
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log("Public histories, event feeds, wire and documents withheld the private filing");
}

async function checkOrder(guest, errors, a, b, wire, status, ex, privateValues) {
  const document = privateValues.citation ?? privateValues.document;
  const writers = { recommended_by: ex.recommended_by, decided_by: ex.decided_by, analyst: a.who, bank: b.who };
  const inspect = (label, text, values) => {
    const leaked = Object.entries(values).filter(([, value]) => text.includes(value)).map(([key]) => key);
    if (leaked.length) errors.push(status + " " + label + " revealed " + leaked.join(", "));
  };
  const page = await guest.newPage();
  await page.goto(origin + "/wires/" + wire + "?charter=bank");
  await page.getByTestId("signed-in-name").filter({ hasText: "Demo viewer" }).waitFor();
  await page.getByText(status === "canceled" ? "Canceled" : "Rejected", { exact: true }).first().waitFor();
  const visible = await page.locator("main").innerText();
  assert(visible.includes(wire) && visible.includes(account), "guest sees the right public payment");
  inspect("guest page", visible, { ...privateValues, ...writers });
  await page.close();
  const checkPublic = (body, kind, label) => {
    const row = kind === "list" ? body.data.find(item => item.id === wire) : body;
    assert(row?.id === wire && row.account_id === account && row.status === status,
      label + " must still identify this " + status + " order");
    inspect(label, JSON.stringify(row), { ...privateValues, ...writers });
    if (row.limit_exception != null) errors.push(status + " " + label + " returned the review");
  };
  // Verify the exact shared credential independently of the console's filtering.
  // Never send the key to the browser or follow redirects with it.
  for (const [kind, path] of [
    ["list", "/wire-transfers?account_id=" + account],
    ["detail", "/wire-transfers/" + wire],
  ]) {
    const response = await fetch(demo + path, {
      headers: { "X-Api-Key": ui.CORE_API_KEY }, redirect: "error", signal: AbortSignal.timeout(30000),
    });
    assert.equal(response.status, 200, "shared demo wire " + kind);
    checkPublic(await response.json(), kind, "shared demo wire " + kind);
  }
  const proxy = origin + "/api/core";
  const resource = "wire_transfer:" + wire;
  const codes = "wire_transfer.held,wire_transfer.limit_exception.reviewed,wire_transfer.limit_exception.decided,document.onboarding.recorded";
  for (const [label, base] of [["anonymous API", demo], ["guest console", proxy]]) {
    for (const [kind, path] of [
      ["company history", "/compliance/dashboard/trace/" + entity],
      ["wire history", "/compliance/dashboard/trace/" + resource],
      ["feed", "/compliance/dashboard/events?src=core&limit=200&codes=" + codes],
      ["wire", "/wire-transfers/" + wire],
      ["list", "/wire-transfers?account_id=" + account],
    ]) {
      const r = await guest.request.get(base + path, { maxRedirects: 0 });
      if (base === demo && (kind === "wire" || kind === "list")) {
        assert([401, 403, 404].includes(r.status()));
        inspect(label + " refused " + kind, await r.text(), { ...privateValues, ...writers });
        continue;
      }
      assert.equal(r.status(), 200, label + " " + kind);
      const body = await r.json();
      if (kind === "wire" || kind === "list") {
        checkPublic(body, kind, label + " " + kind);
        continue;
      }
      if (kind === "wire history" || kind === "feed") {
        assert(body.events.some(e => e.resource_id === resource && e.code === "wire_transfer.held"),
          "Expected this demo hold in public " + kind + ". Use a recent walk log.");
      }
      inspect(label + " " + kind, JSON.stringify(body), privateValues);
      for (const event of body.events ?? []) {
        if (event.resource_id !== resource || !event.code.startsWith("wire_transfer.limit_exception.")) continue;
        inspect(label + " " + kind, JSON.stringify(event), writers);
      }
    }
    const list = "/documents?subject_ref=" + entity;
    for (const path of [list, list + "&wire_id=" + wire, "/documents/" + document]) {
      const r = await guest.request.get(base + path, { maxRedirects: 0 });
      assert([401, 403, 404].includes(r.status()), "unauthorized document read");
      const text = await r.text();
      inspect(label + " refused document", text, { ...privateValues, ...writers });
    }
  }
}

// Same isolated build layout as scripts/bright-wire-staff.mjs. The only mode
// difference is that public browsing is enabled in this local runtime.
const work = mkdtempSync(resolve(".cache/guest-traces-"));
const next = resolve("ui/node_modules/next/dist/bin/next");
const { HOME, PATH, TMPDIR } = process.env;
const env = { HOME, PATH, TMPDIR, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_CHARTER: "bank" };
let server, browser;
try {
  for (const file of ["src", "public", "package.json", "package-lock.json", "next.config.js", "postcss.config.js", "eslint.config.js"]) {
    cpSync("ui/" + file, resolve(work, file), { recursive: true });
  }
  symlinkSync(resolve("ui/node_modules"), resolve(work, "node_modules"), "dir");
  execFileSync(process.execPath, [next, "build"], { cwd: work, env, stdio: "inherit" });
  const { CORE_API_URL, CORE_API_KEY, CONSOLE_SESSION_SECRET, CONSOLE_STAFF } = ui;
  server = spawn(process.execPath, [next, "start", "-H", "localhost", "-p", String(port)], {
    cwd: work, stdio: ["ignore", "pipe", "inherit"],
    env: { ...env, CORE_API_URL, CORE_API_KEY, CONSOLE_SESSION_SECRET, CONSOLE_STAFF, CONSOLE_SIGN_IN: "optional" },
  });
  let ready = false;
  for await (const line of createInterface({ input: server.stdout })) {
    if (line.includes("Ready in")) { ready = true; break; }
  }
  assert(ready && server.exitCode === null, "Isolated console did not start");
  server.stdout.resume();
  browser = await chromium.launch({ headless: true, env: { HOME, PATH, TMPDIR } });
  await check(browser);
} finally {
  await browser?.close();
  if (server && server.exitCode === null && server.signalCode === null) {
    const exit = once(server, "exit");
    server.kill();
    await exit;
  }
  rmSync(work, { recursive: true, force: true });
}
