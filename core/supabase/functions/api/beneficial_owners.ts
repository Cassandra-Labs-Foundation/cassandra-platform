/**
 * Beneficial ownership traced through layers (ONB-3, scenario 2).
 *
 * A business's owners are recorded one layer at a time (`entity.owners`, each
 * `{entity_id, percent}`). This walks the layers and returns, for every party
 * the trace ends on, its effective share of the business:
 *
 * - shares multiply through each layer (Hill 45% x the trust's 60% = 27%);
 * - one party reached by several paths adds them (Sam 10% direct + 18% through
 *   Ridge = 28%);
 * - a company whose owners are recorded is looked through and not listed;
 * - a trust is listed as itself: its beneficial owner is its trustee, recorded
 *   as a role rather than as an owner. At 25% or more with no trustee on file
 *   the chain is incomplete;
 * - a company with no owners recorded stops the trace. Below 25% the stop is
 *   recorded with its reason, because no one through it can reach 25%. At 25%
 *   or more the chain is incomplete, and an account cannot open (see
 *   `ownershipGaps`).
 *
 * The database does the walk and the sums (`core.ownership_trace`), so this
 * and the bank's identity release count every share the same way. A missing
 * percentage counts as 25% or more.
 *
 * The 25% threshold is the CDD rule's (31 CFR 1010.230). These rules are the
 * recommendation in the scenario decisions (Q4), assumed until decided.
 */
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type PartnerContext } from "./auth.ts";
import { isConfined, scopeToPartner } from "./ownership.ts";

export const BENEFICIAL_OWNER_PERCENT = 25;

export interface TraceRow {
  entity_id: string | null;
  name: string | null;
  type: string | null;
  has_owners: boolean;
  effective_percent: number | null;
  /** 25% or more, or unknown. */
  material: boolean;
  stops: boolean;
  paths: ChainLine["paths"];
}

export interface ChainLine {
  entity_id: string;
  name: string | null;
  type: string | null;
  /** The party's share of the business after multiplying through every layer, summed over paths. Null when unknown. */
  effective_percent: number | null;
  /** Each path from the business down to this party, as the companies it passes through. */
  paths: { via: { entity_id: string; name: string | null; percent: number | null }[]; percent: number | null }[];
  /** At or above 25%: a beneficial owner (for a trust, through its trustee). */
  beneficial_owner: boolean;
  /** A trustee represents the trust's share and is never counted a second time. */
  trustees?: { entity_id: string; name: string }[];
  /** Why the trace stops at this party: no owners recorded, or no trustee on file. */
  trace_stopped_reason: string | null;
  /** At 25% or more, a company with no owners recorded, a loop or a trust with no trustee: the chain is incomplete. */
  owners_unknown: boolean;
}

export interface OwnershipChain {
  lines: ChainLine[];
  /** False while some company at 25% or more has no owners recorded, or some trust there has no trustee. */
  complete: boolean;
  /**
   * False when the business or trust itself has no owners recorded, so its
   * beneficial owners are unknown. Shown, not yet enforced: whether an account
   * may open for it is an open product decision (scenario decision Q4).
   */
  owners_recorded: boolean;
}

/** What is missing at 25% or more, by name, for a refusal or the evidence screen. */
export const ownershipGaps = (chain: OwnershipChain): string[] =>
  chain.lines.filter((l) => l.owners_unknown).map((l) =>
    `${l.name ?? l.entity_id} (${l.effective_percent === null ? "share unknown" : `${l.effective_percent}%`}): ${
      l.type === "trust" ? "no trustee is on file" : l.trace_stopped_reason ?? "its owners are not recorded"
    }`);

/** Trace `rootId`'s ownership. Reads only entities the caller may see. */
export async function traceOwnership(
  db: SupabaseClient, rootId: string, ctx: PartnerContext,
): Promise<OwnershipChain> {
  const core = db.schema("core");
  const root = await scopeToPartner(core.from("entity").select("name").eq("id", rootId), ctx).maybeSingle();
  if (root.error) throw new Error(`ownership lookup: ${root.error.message}`);
  if (!root.data) return { lines: [], complete: true, owners_recorded: false };
  const traced = await core.rpc("ownership_trace", {
    p_entity: rootId, p_partner: isConfined(ctx) ? ctx.partnerId : null,
  });
  if (traced.error) throw new Error(`ownership trace: ${traced.error.message}`);
  const rows = traced.data as TraceRow[];

  const trustees = new Map<string, { entity_id: string; name: string }[]>();
  const trusts = rows.filter((r) => r.type === "trust").map((r) => r.entity_id as string);
  if (trusts.length) {
    const roles = await scopeToPartner(core.from("entity_role")
      .select("entity_id,person_entity_id").eq("role", "trustee").eq("status", "active").in("entity_id", trusts), ctx);
    if (roles.error) throw new Error(`trustee lookup: ${roles.error.message}`);
    const held = roles.data ?? [];
    const people = held.length
      ? await scopeToPartner(core.from("entity").select("id,name,type").in("id", held.map((r) => r.person_entity_id)), ctx)
      : { data: [], error: null };
    if (people.error) throw new Error(`trustee lookup: ${people.error.message}`);
    for (const role of held) {
      const person = people.data?.find((p) => p.id === role.person_entity_id);
      if (person?.type !== "person") throw new Error("trustee record unavailable");
      trustees.set(role.entity_id, [...trustees.get(role.entity_id) ?? [], { entity_id: person.id, name: person.name }]);
    }
  }
  return chainFrom(root.data.name, rows, trustees);
}

/** What each party the trace stops on means for the business. */
export function chainFrom(
  business: string, rows: TraceRow[], trustees: Map<string, { entity_id: string; name: string }[]>,
): OwnershipChain {
  const line = BENEFICIAL_OWNER_PERCENT;
  const lines = rows.flatMap((r): ChainLine[] => {
    if (!r.stops || r.entity_id === null) return [];
    const below = `holds ${r.effective_percent}% of ${business}, below ${line}%`;
    let stopped: string | null = null;
    let gap = false;
    if (r.type === null) {
      // An owner this caller cannot read is a gap in the chain, not a person.
      stopped = "the owner's record could not be read";
      gap = r.material;
    } else if (r.type === "trust" && !trustees.get(r.entity_id)?.length) {
      // A trust with nobody on file to act for it leads to no person.
      stopped = r.material ? "no trustee is on file" : `${below}, and no trustee is on file`;
      gap = r.material;
    } else if (r.type === "business" && r.has_owners) {
      stopped = "the trace reached its depth limit or a loop";
      gap = r.material;
    } else if (r.type === "business") {
      stopped = r.material ? null : `${below}, so no one owning it can reach ${line}% through it`;
      gap = r.material;
    }
    return [{
      entity_id: r.entity_id, name: r.name, type: r.type, effective_percent: r.effective_percent, paths: r.paths,
      beneficial_owner: r.effective_percent === null || r.effective_percent >= line,
      ...(r.type === "trust" ? { trustees: trustees.get(r.entity_id) ?? [] } : {}),
      trace_stopped_reason: stopped, owners_unknown: gap,
    }];
  }).sort((a, b) => (b.effective_percent ?? 100) - (a.effective_percent ?? 100));
  return { lines, complete: !lines.some((l) => l.owners_unknown), owners_recorded: lines.length > 0 };
}
