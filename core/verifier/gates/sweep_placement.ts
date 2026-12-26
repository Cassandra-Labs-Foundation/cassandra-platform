import { placementDecision } from "../../supabase/functions/api/sweep_placements.ts";
import type { GateCase, Observed } from "./gate_diff.ts";

// The decision has no database or network dependencies. The Summit walk
// separately checks the signed limits, exclusions and ledger postings.
export function run({ inputs }: GateCase): Promise<Observed> {
  return Promise.resolve(placementDecision(inputs as unknown as Parameters<typeof placementDecision>[0]));
}
