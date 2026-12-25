import { fundingDecision } from "../../supabase/functions/api/inbound.ts";
import type { GateCase, Observed } from "./gate_diff.ts";

// The decision has no database or network dependencies. The independent
// Bright walk separately checks the actual inputs, ledger and evidence.
export function run({ inputs }: GateCase): Promise<Observed> {
  return Promise.resolve(fundingDecision(inputs as unknown as Parameters<typeof fundingDecision>[0]));
}
