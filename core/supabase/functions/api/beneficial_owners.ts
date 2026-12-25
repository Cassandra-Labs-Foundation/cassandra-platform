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
 * The 25% threshold is the CDD rule's (31 CFR 1010.230). These rules are the
 * recommendation in the scenario decisions (Q4), assumed until decided.
 */
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type PartnerContext } from "./auth.ts";
import { scopeToPartner } from "./ownership.ts";

export const BENEFICIAL_OWNER_PERCENT = 25;
const MAX_DEPTH = 10;

type Row = { id: string; type: string; name: string; owners: { entity_id: string; percent: number }[] | null };

export interface ChainLine {
  entity_id: string;
  name: string | null;
  type: string | null;
  /** The party's share of the business after multiplying through every layer, summed over paths. */
  effective_percent: number;
  /** Each path from the business down to this party, as the companies it passes through. */
  paths: { via: { entity_id: string; name: string | null; percent: number }[]; percent: number }[];
  /** At or above 25%: a beneficial owner (for a trust, through its trustee). */
  beneficial_owner: boolean;
  /** A trustee represents the trust's share and is never counted a second time. */
  trustees?: { entity_id: string; name: string }[];
  /** Why the trace stops at this party: no owners recorded, or no trustee on file. */
  trace_stopped_reason: string | null;
  /** At 25% or more, a company with no owners recorded or a trust with no trustee: the chain is incomplete. */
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
    `${l.name ?? l.entity_id} (${l.effective_percent}%): ${
      l.type === "trust" ? "no trustee is on file" : l.trace_stopped_reason ?? "its owners are not recorded"
    }`);

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Trace `rootId`'s ownership. Reads only entities the caller may see. */
export async function traceOwnership(
  db: SupabaseClient, rootId: string, ctx: PartnerContext,
): Promise<OwnershipChain> {
  const cache = new Map<string, Row | null>();
  const load = async (ids: string[]) => {
    const missing = ids.filter((i) => !cache.has(i));
    if (!missing.length) return;
    const { data, error } = await scopeToPartner(
      db.schema("core").from("entity").select("id, type, name, owners").in("id", missing),
      ctx,
    );
    if (error) throw new Error(`ownership lookup: ${error.message}`);
    for (const r of (data ?? []) as Row[]) cache.set(r.id, r);
    for (const i of missing) if (!cache.has(i)) cache.set(i, null);
  };

  await load([rootId]);
  const root = cache.get(rootId);
  if (!root) return { lines: [], complete: true, owners_recorded: false };

  const lines = new Map<string, ChainLine>();
  const line = (id: string): ChainLine => {
    let l = lines.get(id);
    if (!l) {
      const r = cache.get(id) ?? null;
      l = {
        entity_id: id, name: r?.name ?? null, type: r?.type ?? null, effective_percent: 0, paths: [],
        beneficial_owner: false, trace_stopped_reason: null, owners_unknown: false,
      };
      lines.set(id, l);
    }
    return l;
  };

  const walk = async (
    entity: Row, share: number, via: ChainLine["paths"][number]["via"], seen: Set<string>,
  ) => {
    const owners = (entity.owners ?? []).filter((o) => o && typeof o.entity_id === "string");
    await load(owners.map((o) => o.entity_id));
    for (const o of owners) {
      const pct = round2(share * Number(o.percent) / 100);
      const owner = cache.get(o.entity_id) ?? null;
      const hops = owner?.owners?.length ?? 0;
      const lookThrough = owner && owner.type === "business" && hops > 0 && !seen.has(owner.id) &&
        via.length < MAX_DEPTH;
      if (lookThrough) {
        await walk(owner, pct, [...via, { entity_id: owner.id, name: owner.name, percent: Number(o.percent) }],
          new Set([...seen, owner.id]));
        continue;
      }
      const l = line(o.entity_id);
      l.paths.push({ via, percent: pct });
      l.effective_percent = round2(l.effective_percent + pct);
    }
  };
  await walk(root, 100, [], new Set([root.id]));

  const trusts = [...lines.values()].filter((line) => line.type === "trust");
  if (trusts.length) {
    const { data, error } = await scopeToPartner(db.schema("core").from("entity_role")
      .select("entity_id,person_entity_id").eq("role", "trustee").eq("status", "active")
      .in("entity_id", trusts.map((line) => line.entity_id)), ctx);
    if (error) throw new Error(`trustee lookup: ${error.message}`);
    const roles = data ?? [];
    await load(roles.map((role) => role.person_entity_id));
    for (const trust of trusts) {
      trust.trustees = roles.filter((role) => role.entity_id === trust.entity_id).map((role) => {
        const person = cache.get(role.person_entity_id);
        if (!person || person.type !== "person") throw new Error("trustee record unavailable");
        return { entity_id: person.id, name: person.name };
      });
    }
  }

  for (const l of lines.values()) {
    l.beneficial_owner = l.effective_percent >= BENEFICIAL_OWNER_PERCENT;
    const r = cache.get(l.entity_id);
    const company = r?.type === "business";
    const untraced = company && !(r?.owners?.length);
    if (!r) {
      // An owner this caller cannot read is a gap in the chain, not a person.
      l.owners_unknown = l.effective_percent >= BENEFICIAL_OWNER_PERCENT;
      l.trace_stopped_reason = "the owner's record could not be read";
    } else if (r.type === "trust" && !l.trustees?.length) {
      // A trust with nobody on file to act for it leads to no person.
      l.owners_unknown = l.beneficial_owner;
      l.trace_stopped_reason = "no trustee is on file";
    } else if (untraced && l.effective_percent < BENEFICIAL_OWNER_PERCENT) {
      l.trace_stopped_reason = `holds ${l.effective_percent}% of ${root.name}, below ${BENEFICIAL_OWNER_PERCENT}%, ` +
        `so no one owning it can reach ${BENEFICIAL_OWNER_PERCENT}% through it`;
    } else if (untraced) {
      l.owners_unknown = true;
    } else if (company) {
      l.trace_stopped_reason = "the trace reached its depth limit or a loop";
      l.owners_unknown = true;
    }
  }
  const out = [...lines.values()].sort((a, b) => b.effective_percent - a.effective_percent);
  return { lines: out, complete: !out.some((l) => l.owners_unknown), owners_recorded: out.length > 0 };
}
