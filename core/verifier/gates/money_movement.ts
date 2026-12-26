// Adapter: stage one solver case for the money movement gate and run the REAL
// handler (transfers.runGate) on it. gate_diff.ts compares what comes back
// with what the rules in x-gates say must happen.
//
// Hermetic, like the drill: the repo's in-memory drill database and a ledger
// that answers one fixed balance. No Postgres, no Blnk — this proves the
// handler's DECISIONS match the rules; the live flows in core/verifier/flows/
// prove the handler works against the real database and ledger.
import { runGate, TRANSFER_RESOURCE } from "../../supabase/functions/api/transfers.ts";
import { MONEY_MOVEMENT } from "../../supabase/functions/api/gate_rules.gen.ts";
import { FROZEN_NOW, freezeClock, makeDrillDb, seedUUID } from "../../supabase/functions/drill/drill.ts";
import type { GateCase, Observed } from "./gate_diff.ts";

freezeClock();
seedUUID();

/**
 * Several rules share CG-VEL-01. Use the actual persisted hold reason to
 * distinguish single-wire from daily excess, and the decision for refusal.
 */
const RULES_OF: Record<string, string[]> = {};
for (const [rule, ids] of Object.entries(MONEY_MOVEMENT.records)) for (const id of ids) (RULES_OF[id] ??= []).push(rule);
const effectOf = (rule: string): string => MONEY_MOVEMENT.effect[rule as keyof typeof MONEY_MOVEMENT.effect];
function ruleOf(controlId: string, decision: string, reason: unknown): string {
  const rules = RULES_OF[controlId] ?? [];
  if (rules.length === 1) return rules[0];
  if (decision === "hold") {
    if (reason === "per_wire_limit") return "per_wire_limit";
    if (reason === "daily_outbound_limit") return "daily_limit_review";
    return "unknown:hold";
  }
  const pick = rules.find((r) => (effectOf(r) === "hold") === (decision === "hold"));
  return pick ?? `unknown:${controlId}|${decision}`;
}

export async function run(c: GateCase): Promise<Observed> {
  const i = c.inputs as {
    amount: number; prior_out: number; prior_in: number; available: number;
    has_dest: boolean; safe_restricted: boolean; ofac_hold: boolean; frozen: boolean;
    reviewable: boolean; limit_exception: boolean; wire_limit: number; business_prior: number;
  };
  const dbx = makeDrillDb(), rows = dbx.rows;
  const put = (t: string, r: Record<string, unknown>) => {
    (rows[`core.${t}`] ??= []).push({ created_at: FROZEN_NOW, provenance: "production", ...r });
  };
  const acct = (id: string, ent: string) => ({
    id, entity_id: ent, status: "open", lock_type: "none", account_type: "checking",
    balance: 0, blnk_balance_id: `bal_${id}`, partner_id: "p",
  });
  const src = acct("acct_src", "ent_src"), dst = acct("acct_dst", "ent_dst");
  for (const a of [src, dst, acct("acct_x", "ent_x"), acct("acct_y", "ent_y")]) put("account", a);
  const id = "tr_case";
  put("transfer", {
    id, amount: i.amount, status: "pending_approval",
    originator: { account_id: src.id }, beneficiary: { account_id: i.has_dest ? dst.id : "acct_y" },
  });
  if (i.prior_out > 0) {
    put("transfer", {
      id: "tr_out", amount: i.prior_out, status: "settled",
      originator: { account_id: src.id }, beneficiary: { account_id: "acct_y" },
    });
  }
  if (i.prior_in > 0) {
    put("transfer", {
      id: "tr_in", amount: i.prior_in, status: "settled",
      originator: { account_id: "acct_x" }, beneficiary: { account_id: dst.id },
    });
  }
  if (i.ofac_hold) {
    put("ofac_screen", {
      id: "ofac_1", subject_kind: "entity", subject_ref: "ent_src",
      hold_placed_at: FROZEN_NOW, hold_released_at: null,
    });
  }
  if (i.frozen) {
    put("account_freeze", {
      id: "frz_1", account_ref: src.id, authority: "court_order",
      blocks_debits: true, blocks_credits: false, released_at: null,
    });
  }
  if (i.safe_restricted) put("safe_mode", { id: "sm_1", status: "active", per_txn_cap_cents: 0, restricted_types: [] });

  const ledger = {
    apiUrl: "https://blnk.drill", apiKey: "k",
    fetchFn: () =>
      Promise.resolve(
        new Response(JSON.stringify({ balance: i.available, inflight_debit_balance: 0 }), {
          headers: { "content-type": "application/json" },
        }),
      ),
  };
  const out = await runGate(
    // deno-lint-ignore no-explicit-any
    dbx.client, ledger as any, { ...TRANSFER_RESOURCE(id), heldStatus: "in_review" }, src as any, i.has_dest ? dst as any : null, i.amount, undefined,
    { reviewable: i.reviewable, limitException: i.limit_exception, wireLimit: i.wire_limit, businessPrior: i.business_prior },
  );
  const evidence = rows["core.control_result"] ?? [];
  const reason = rows["core.transfer"].find((r) => r.id === id)?.hold_reason;
  const fires = evidence.map((r) => ruleOf(String(r.control_id), String(r.decision), reason));
  // safe mode leaves safe_mode.transaction.decided evidence, not a control_result
  if (out.blocked && (out.body as { type?: string }).type === "safe_mode_restricted") fires.unshift("safe_mode");
  return {
    fires,
    refused: out.blocked && !out.held,
    held: out.blocked && out.held === true,
    alerts: (rows["core.bsa_alert"] ?? []).length,
    ruleSets: [...new Set(evidence.map((r) => String(r.rule_set)))],
  };
}
