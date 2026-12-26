import { flow } from "../../core/verifier/flows/helpers.ts";
import { assert } from "../../core/verifier/scenarios/support.ts";
import { demoOnly } from "../harbor-request/evidence.ts";
import { cases, verify } from "./evidence.ts";

demoOnly();
flow("Harbor: signed-in investigator reads both source copies twice while the bank sees two pending cases", async () => {
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol === "http:" &&
    !url.username && !url.password, "use the isolated local console");
  const officer = Deno.env.get("HARBOR_OFFICER_ID") ?? "";
  const investigator = Deno.env.get("HARBOR_INVESTIGATOR_ID") ?? "";
  assert(/^tok_staff_bank_bsa_[a-f0-9]+$/.test(officer) &&
    /^tok_staff_tfe_compliance_[a-f0-9]+$/.test(investigator), "two labeled demo seats");
  const tests = await cases();
  const env: Record<string, string> = { CONSOLE_URL: url.origin };
  for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
    const value = Deno.env.get(key);
    if (value) env[key] = value;
  }
  const child = new Deno.Command("node", {
    args: ["walks/harbor-bundle/staff.cjs"], clearEnv: true, env,
    stdin: "piped", stdout: "piped", stderr: "inherit",
  }).spawn();
  // Only the two labeled filing headers leave this process. Compare the
  // independently obtained source receipts with the actual UI bytes below.
  const input = tests.map(({ name, receipt }) => ({ name, receipt }));
  const writer = child.stdin.getWriter();
  await writer.write(new TextEncoder().encode(JSON.stringify(input)));
  await writer.close();
  const result = await child.output();
  assert(result.success, "signed-in source reconciliation failed");
  const reports = JSON.parse(new TextDecoder().decode(result.stdout));
  assert(reports.length === tests.length, "each full filing inspected separately");
  for (const [index, test] of tests.entries()) {
    const report = reports[index];
    assert(report.request_id === test.receipt.id && report.status === "pending", "same pending case after reload");
    await verify(test, investigator, report, 2);
  }
});
