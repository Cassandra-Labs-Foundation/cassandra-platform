import { fundingDecision } from "../../supabase/functions/api/wire_funding.ts";
import type { GateCase, Observed } from "./gate_diff.ts";

// The decision has no database or network dependencies. The database test and
// the Summit payments walk check the reservations themselves.
export function run({ inputs }: GateCase): Promise<Observed> {
  return Promise.resolve(fundingDecision(inputs as unknown as Parameters<typeof fundingDecision>[0]));
}
