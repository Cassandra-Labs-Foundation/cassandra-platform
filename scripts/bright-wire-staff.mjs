// Run from scripts/scenarios.sh. Never reuse a running console or its build.
import { strict as assert } from "node:assert";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { parseEnv } from "node:util";

const targets = new Map([
  ["summit_acceptance_staff", "core/verifier/scenarios/console_walk.cjs"],
  ["summit_access_staff", "walks/summit-placements/access.ts"],
  ["summit_placements_staff", "walks/summit-placements/check.ts"],
  ["summit_payments_staff", "walks/summit-payments/check.ts"],
  ["harbor_bundle_staff", "walks/harbor-bundle/staff.ts"],
  ["harbor_full_inspection_staff", "walks/harbor-full-inspection/staff.ts"],
  ["harbor_review_staff", "walks/harbor-review/staff.ts"],
  ["harbor_contacts_staff", "walks/harbor-contacts/staff.ts"],
  ["harbor_records_staff", "walks/harbor-records/staff.ts"],
  ["harbor_request_staff", "walks/harbor-request/staff.ts"],
  ["bright_wire_invoice", "walks/bright-wire-invoice/check.ts"],
  ["bright_wire_staff", "core/verifier/scenarios/bright_wire_staff.ts"],
  ["bright_inbound_staff", "walks/bright-inbound-staff/check.ts"],
]);
const target = targets.get(process.argv[2] ?? "bright_wire_staff");
assert(target, "unknown staff walk");
const env = process.env;
const ref = "jynsipdvrgqdkeqrlzcv";
const api = `https://${ref}.functions.supabase.co/api`;
const ui = parseEnv(readFileSync("ui/.env.local", "utf8"));
assert.equal(env.SUPABASE_URL, `https://${ref}.supabase.co`);
assert.equal(env.CONTRACT_API_URL || api, api);
assert.equal(ui.CORE_API_URL, api);
assert.equal(ui.CONSOLE_SIGN_IN, "required");
assert(env.DEMO_API_KEY && env.SUPABASE_SERVICE_ROLE_KEY && ui.CONSOLE_SESSION_SECRET && ui.CONSOLE_STAFF);
const staff = {};
const acceptance = process.argv[2] === "summit_acceptance_staff";
let summitRun;
if (acceptance) {
  assert.equal(env.SUMMIT_POST_PILOT_DEMO, "1", "explicit post-pilot demo opt-in required");
  const input = JSON.parse(readFileSync(".cache/scenario-coverage/s3.json", "utf8"));
  assert.equal(input.slug, "s3");
  assert.deepEqual(input.checks.map((row) => row.step),
    ["0", "1", "1", "2", "3", "4", "5", "6", "6", "6", "7", "7", "7", "8", "8"], "original Summit positions");
  assert(Number.isFinite(Date.parse(input.ran_at)), "need a dated Summit evaluation from this checkout");
  assert(input.checks.every((row) => row.stand_in === null), "no substitute evidence");
  summitRun = input.ran_at;
}
const summit = ["summit_access_staff", "summit_placements_staff", "summit_payments_staff"].includes(process.argv[2]);
if (summit) {
  assert.equal(env.SUMMIT_POST_PILOT_DEMO, "1", "explicit post-pilot demo opt-in required");
  assert(env.SUPABASE_ANON_KEY, "missing demo public key");
  staff.SUPABASE_ANON_KEY = env.SUPABASE_ANON_KEY;
  staff.SUMMIT_POST_PILOT_DEMO = env.SUMMIT_POST_PILOT_DEMO;
  staff.SUMMIT_STAFF = "1";
  staff.CONTRACT_SINGLE_SEND = "1";
}
const bundle = process.argv[2] === "harbor_bundle_staff";
const fullInspection = bundle || process.argv[2] === "harbor_full_inspection_staff";
const review = fullInspection || process.argv[2] === "harbor_review_staff";
if (bundle && env.HARBOR_RECORDS) staff.HARBOR_RECORDS = env.HARBOR_RECORDS;
if (fullInspection && env.HARBOR_FACTS) staff.HARBOR_FACTS = env.HARBOR_FACTS;
if (review || ["harbor_contacts_staff", "harbor_records_staff"].includes(process.argv[2])) staff.CONTRACT_SINGLE_SEND = "1";
if (acceptance || summit || review || ["harbor_request_staff", "harbor_records_staff", "harbor_contacts_staff"].includes(process.argv[2])) {
  const login = parseEnv(readFileSync("ui/.env.e2e", "utf8"));
  const roster = JSON.parse(ui.CONSOLE_STAFF);
  const seats = acceptance ? ["bank_reviewer"] : summit ? ["bank_reviewer", "tfe_analyst"] : ["bank_bsa", "tfe_compliance", "bank_reviewer", "tfe_analyst"];
  for (const seat of seats) {
    const email = login["CONSOLE_E2E_" + seat.toUpperCase() + "_EMAIL"];
    const person = roster.find((p) => p.email === email && p.seat === seat);
    assert(email && person?.core_token?.startsWith("cass_test_"), "need labeled demo login for " + seat);
    if (acceptance || summit || review) {
      assert(login["CONSOLE_E2E_" + seat.toUpperCase() + "_PASSWORD"], "missing staff login for " + seat);
      assert(person.core_token_id?.startsWith("tok_staff_" + seat + "_"), "unexpected credential for " + seat);
    }
    if (seat === "tfe_analyst" && process.argv[2] === "harbor_contacts_staff") staff.HARBOR_ANALYST_ID = person.core_token_id;
    if (review && seat === "tfe_compliance") staff.HARBOR_INVESTIGATOR_ID = person.core_token_id;
    if (seat === "bank_bsa" && (review || process.argv[2] === "harbor_request_staff")) staff.HARBOR_OFFICER_ID = person.core_token_id;
  }
}
const pw = resolve(env.PW || "ui/node_modules/playwright");
createRequire(import.meta.url).resolve(pw);
const checkout = createHash("sha256").update(process.cwd()).digest().readUInt16BE();
// The invoice walk also reads through Playwright's signed-in request client.
// It honors Secure cookies over loopback HTTP only on the localhost hostname.
const host = process.argv[2] === "bright_wire_invoice" ? "localhost" : "127.0.0.1";
const port = Number(env.CONSOLE_PORT || 18000 + checkout % 20000);
assert(Number.isInteger(port) && port > 1023 && port <= 65535);
const base = { HOME: env.HOME, PATH: env.PATH, TMPDIR: env.TMPDIR, NEXT_TELEMETRY_DISABLED: "1" };
mkdirSync(".cache", { recursive: true });
const cwd = mkdtempSync(resolve(".cache/staff-console-"));
const next = resolve("ui/node_modules/next/dist/bin/next");
let server;
try {
  for (const file of ["src", "public", "package.json", "package-lock.json", "next.config.js", "postcss.config.js", "eslint.config.js"]) {
    cpSync(`ui/${file}`, resolve(cwd, file), { recursive: true });
  }
  symlinkSync(resolve("ui/node_modules"), resolve(cwd, "node_modules"), "dir");
  const build = { ...base, NEXT_PUBLIC_CHARTER: "bank" };
  execFileSync(process.execPath, [next, "build"], { cwd, env: build, stdio: "inherit" });
  // An explicit port makes Next fail on a busy port. Wait for this child's
  // readiness before sending credentials, never probe an existing listener.
  const runtime = { ...build };
  for (const key of ["CORE_API_URL", "CORE_API_KEY", "CONSOLE_SIGN_IN", "CONSOLE_SESSION_SECRET", "CONSOLE_STAFF"]) {
    runtime[key] = ui[key];
  }
  server = spawn(process.execPath, [next, "start", "-H", host, "-p", String(port)], {
    cwd, env: runtime, stdio: ["ignore", "pipe", "inherit"],
  });
  const output = createInterface({ input: server.stdout });
  let ready = false;
  for await (const line of output) {
    console.log(line);
    if (line.includes("Ready in")) { ready = true; break; }
  }
  assert(ready && server.exitCode === null, "isolated staff console failed to start");
  server.stdout.resume();
  const network = summit ? `--allow-net=${ref}.supabase.co,${ref}.functions.supabase.co` : "--allow-net";
  const test = acceptance ? spawn(process.execPath, [target, "s3"], {
    stdio: "inherit",
    env: {
      ...base, PW: pw, CONSOLE_URL: `http://${host}:${port}`, SUMMIT_POST_PILOT_DEMO: "1",
      SUMMIT_API_RUN: summitRun, PLAYWRIGHT_BROWSERS_PATH: env.PLAYWRIGHT_BROWSERS_PATH,
    },
  }) : spawn("deno", ["test", "--no-check", network, "--allow-env", "--allow-read", "--allow-run=node",
    target], {
    stdio: "inherit",
    env: {
      ...base, ...staff, PW: pw, CONSOLE_URL: `http://${host}:${port}`, CONTRACT_API_URL: api, NO_COLOR: "1",
      DEMO_API_KEY: env.DEMO_API_KEY, SUPABASE_URL: env.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
      PLAYWRIGHT_BROWSERS_PATH: env.PLAYWRIGHT_BROWSERS_PATH, DENO_DIR: env.DENO_DIR,
    },
  });
  const [code] = await once(test, "exit");
  process.exitCode = code ?? 1;
  if (acceptance && code === 0) {
    const report = JSON.parse(readFileSync(".cache/scenario-coverage/console-focused.json", "utf8"));
    assert.equal(report.base, `http://${host}:${port}`);
    assert.equal(report.summit_api_run, summitRun, "same Summit evaluation as before the build");
    assert.deepEqual(report.checks.map((row) => [row.scenario, row.step]), ["1", "4", "6", "8"].map((id) => ["s3", id]));
    if (report.checks.some((row) => row.result !== "pass")) process.exitCode = 1;
  }
} finally {
  if (server && server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
  rmSync(cwd, { force: true, recursive: true });
}
