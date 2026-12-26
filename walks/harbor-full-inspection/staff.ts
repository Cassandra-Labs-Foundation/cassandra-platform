import { flow } from "../../core/verifier/flows/helpers.ts";
import { assert } from "../../core/verifier/scenarios/support.ts";
import { demoOnly } from "../harbor-request/evidence.ts";
import { original, verify } from "./evidence.ts";

demoOnly();
flow("Harbor: signed-in investigator identifies gaps while the bank sees the original pending filing", async () => {
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol === "http:" &&
    !url.username && !url.password, "use the isolated local console");
  const officer = Deno.env.get("HARBOR_OFFICER_ID") ?? "";
  const investigator = Deno.env.get("HARBOR_INVESTIGATOR_ID") ?? "";
  assert(/^tok_staff_bank_bsa_[a-f0-9]+$/.test(officer) &&
    /^tok_staff_tfe_compliance_[a-f0-9]+$/.test(investigator), "two labeled demo seats");
  const test = await original();
  const env: Record<string, string> = { CONSOLE_URL: url.origin };
  for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
    const value = Deno.env.get(key);
    if (value) env[key] = value;
  }
  const child = new Deno.Command("node", {
    args: ["walks/harbor-full-inspection/staff.cjs"], clearEnv: true, env,
    stdin: "piped", stdout: "piped", stderr: "inherit",
  }).spawn();
  const writer = child.stdin.getWriter();
  await writer.write(new TextEncoder().encode(JSON.stringify(test.f)));
  await writer.close();
  const result = await child.output();
  assert(result.success, "signed-in inspection failed");
  const report = JSON.parse(new TextDecoder().decode(result.stdout));
  assert(report.id === test.f.receipt.id && report.status === "pending", "same UI request after inspection");
  await verify(test, investigator);
});
