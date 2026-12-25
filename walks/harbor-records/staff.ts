import { flow } from "../../core/verifier/flows/helpers.ts";
import { assert } from "../../core/verifier/scenarios/support.ts";
import { demoOnly } from "../harbor-request/evidence.ts";
import { review } from "./records.ts";

demoOnly();
flow("Harbor supplement: BSA and compliance reopen scoped wires and alerts in the signed-in console", async () => {
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol === "http:" &&
    !url.username && !url.password, "use the isolated local console");
  const env: Record<string, string> = { CONSOLE_URL: url.origin };
  for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
    const value = Deno.env.get(key);
    if (value) env[key] = value;
  }
  await review(async (facts) => {
    const browser = new Deno.Command("node", {
      args: ["walks/harbor-records/staff.cjs", JSON.stringify(facts)],
      clearEnv: true, env, stdout: "inherit", stderr: "inherit",
    });
    const result = await browser.output();
    assert(result.success, "signed-in records review failed");
  });
});
