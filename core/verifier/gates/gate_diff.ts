// GATE: the running handlers must do exactly what x-gates says.
//
// scripts/check_gates.py proves properties of the RULES and writes proof.json:
// for every distinct way a gate can behave, a boundary case at its lowest and
// highest edge, with the outcome the rules require. This runs each case
// through the real handler and fails on any difference — a check that fired
// out of order, a refusal the rules don't call for, a missing or extra alert,
// or evidence stamped with a different rule set.
//
// Every gate in x-gates needs an adapter here that stages a case and calls the
// handler. A gate with no adapter fails, so a new gate cannot be declared in
// the spec and left unchecked.
//
//   deno run --allow-read --allow-net=esm.sh --allow-env core/verifier/gates/gate_diff.ts
import { GATE_RULE_SET } from "../../supabase/functions/api/gate_rules.gen.ts";

export interface GateCase {
  inputs: Record<string, number | boolean>;
  fires: string[];
  refused: boolean;
  held: boolean;
  alerts: number;
}
export interface Observed {
  fires: string[];
  refused: boolean;
  held: boolean;
  alerts: number;
  /** distinct rule_set values on the control_result rows this case wrote */
  ruleSets: string[];
}

const ADAPTERS: Record<string, () => Promise<{ run: (c: GateCase) => Promise<Observed> }>> = {
  wire_beneficiary: () => import("./wire_beneficiary.ts"),
  inbound_funding: () => import("./inbound_funding.ts"),
  sweep_placement: () => import("./sweep_placement.ts"),
  wire_funding: () => import("./wire_funding.ts"),
  money_movement: () => import("./money_movement.ts"),
};

if (import.meta.main) {
  const proof = JSON.parse(await Deno.readTextFile(new URL("./proof.json", import.meta.url)));
  const problems: string[] = [];
  if (proof.rule_set !== GATE_RULE_SET) {
    problems.push(
      `proof.json was produced for ${proof.rule_set} but the handler is built from ${GATE_RULE_SET}; ` +
        `rerun scripts/gen_gate_rules.py and scripts/check_gates.py`,
    );
  }
  for (const [name, gate] of Object.entries(proof.gates as Record<string, { cases: GateCase[] }>)) {
    if (!ADAPTERS[name]) {
      problems.push(`${name}: declared in x-gates but has no adapter in core/verifier/gates/`);
      continue;
    }
    const { run } = await ADAPTERS[name]();
    let agree = 0;
    for (const [n, c] of gate.cases.entries()) {
      let got: Observed | null = null, err: string | null = null;
      try { got = await run(c); } catch (e) { err = String(e); }
      const same = got !== null &&
        JSON.stringify(got.fires) === JSON.stringify(c.fires) &&
        got.refused === c.refused && got.held === c.held && got.alerts === c.alerts &&
        got.ruleSets.every((r) => r === GATE_RULE_SET);
      if (same) agree++;
      else {
        problems.push(
          `${name} case ${n} ${JSON.stringify(c.inputs)}\n    rules say: ` +
            JSON.stringify({ fires: c.fires, refused: c.refused, held: c.held, alerts: c.alerts }) +
            `\n    code did:  ${err ?? JSON.stringify(got)}`,
        );
      }
    }
    console.log(`${name}: ${agree} of ${gate.cases.length} boundary cases — the handler did exactly what the rules require`);
  }
  if (problems.length) {
    console.error("\nGATE DIFF FAILED:\n  " + problems.join("\n  "));
    Deno.exit(1);
  }
}
