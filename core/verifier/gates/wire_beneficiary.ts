import { beneficiaryDecision } from "../../supabase/functions/api/wire_callback.ts";
import type { GateCase, Observed } from "./gate_diff.ts";

export function run({ inputs }: GateCase): Promise<Observed> {
  return Promise.resolve(beneficiaryDecision(inputs as unknown as Parameters<typeof beneficiaryDecision>[0]));
}
