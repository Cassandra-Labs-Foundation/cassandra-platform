import { flow } from "../../core/verifier/flows/helpers.ts";
import { assert } from "../../core/verifier/scenarios/support.ts";
import { demoOnly } from "../harbor-request/evidence.ts";
import { setup } from "./cases.ts";
import { reconcile } from "./evidence.ts";

demoOnly();
flow("Harbor: signed-in investigator reviews and releases, requesting officer retrieves original twice", async () => {
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol === "http:" &&
    !url.username && !url.password, "use the isolated local console");
  const officer = Deno.env.get("HARBOR_OFFICER_ID") ?? "";
  const investigator = Deno.env.get("HARBOR_INVESTIGATOR_ID") ?? "";
  assert(/^tok_staff_bank_bsa_[a-f0-9]+$/.test(officer) &&
    /^tok_staff_tfe_compliance_[a-f0-9]+$/.test(investigator), "expected two labeled demo seats");
  const env: Record<string, string> = { CONSOLE_URL: url.origin };
  for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
    const value = Deno.env.get(key);
    if (value) env[key] = value;
  }
  async function browser(stage: "file" | "release", facts: unknown) {
    const result = await new Deno.Command("node", {
      args: ["walks/harbor-review/staff.cjs", stage, JSON.stringify(facts)],
      clearEnv: true, env, stdout: "piped", stderr: "inherit",
    }).output();
    assert(result.success, "signed-in " + stage + " failed");
    return JSON.parse(new TextDecoder().decode(result.stdout));
  }
  const test = await setup({ officer, investigator, browser });
  const result = await browser("release", test.facts);
  assert(result.id === test.facts.limited.id, "same limited request from the officer's screen");
  await reconcile(test, result);
});
