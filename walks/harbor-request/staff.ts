import { flow } from "../../core/verifier/flows/helpers.ts";
import { actor, assert, assertEq, business, uid } from "../../core/verifier/scenarios/support.ts";
import { audit, demoOnly } from "./evidence.ts";

demoOnly();
flow("Harbor: officer files from the signed-in console and compliance reopens the pending case", async () => {
  const url = new URL(Deno.env.get("CONSOLE_URL") ?? "");
  assert(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol === "http:" &&
    !url.username && !url.password, "use the isolated local console");
  const officer = Deno.env.get("HARBOR_OFFICER_ID") ?? "";
  assert(/^tok_staff_bank_bsa_[a-f0-9]+$/.test(officer), "expected test officer");
  const run = uid();
  const name = "E2E Harbor Analytics Inc. " + run;
  const subject = await business(await actor("partner"), name);
  const purpose = "sponsor bank BSA review " + run;
  console.log({ run, subject });

  const env: Record<string, string> = { CONSOLE_URL: url.origin };
  for (const key of ["PATH", "HOME", "TMPDIR", "PW", "PLAYWRIGHT_BROWSERS_PATH"]) {
    const value = Deno.env.get(key);
    if (value) env[key] = value;
  }
  const started = Date.now();
  const browser = new Deno.Command("node", {
    args: ["walks/harbor-request/staff.cjs", JSON.stringify({ name, subject, purpose })],
    clearEnv: true, env, stdout: "piped", stderr: "inherit",
  });
  const result = await browser.output();
  assert(result.success, "signed-in Harbor request walk failed");
  const { id, stamp } = JSON.parse(new TextDecoder().decode(result.stdout));
  const saved = await audit(id, { subject, purpose, started, ended: Date.now(), officer });
  assertEq(Date.parse(saved.requested_at), stamp, "the original filing time is shown to both staff");
  console.log({ id, requested_at: saved.requested_at, status: saved.status });
});
