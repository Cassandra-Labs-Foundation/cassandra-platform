import { flow } from "../../core/verifier/flows/helpers.ts";
import { assert } from "../../core/verifier/scenarios/support.ts";
import { demoOnly } from "../harbor-request/evidence.ts";
import { review } from "./contacts.ts";

demoOnly();
flow("Harbor supplement: analyst refers two questions and both exam readers reopen their histories", async () => {
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol === "http:" &&
    !url.username && !url.password, "use the isolated local console");
  const analyst = Deno.env.get("HARBOR_ANALYST_ID") ?? "";
  assert(/^tok_staff_tfe_analyst_[a-f0-9]+$/.test(analyst), "expected labeled TFE analyst");
  const env: Record<string, string> = { CONSOLE_URL: url.origin };
  for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
    const value = Deno.env.get(key);
    if (value) env[key] = value;
  }
  async function browser(stage: "refer" | "inspect", facts: unknown) {
    const child = new Deno.Command("node", {
      args: ["walks/harbor-contacts/staff.cjs", stage, JSON.stringify(facts)],
      clearEnv: true, env, stdout: "piped", stderr: "inherit",
    });
    const result = await child.output();
    assert(result.success, "signed-in " + stage + " failed");
    return JSON.parse(new TextDecoder().decode(result.stdout));
  }
  await review({
    analyst,
    refer: (facts) => browser("refer", facts),
    inspect: async (facts) => {
      const result = await browser("inspect", facts);
      assert(result.id === facts.receipt.id, "both readers inspected the correct request");
    },
  });
});
