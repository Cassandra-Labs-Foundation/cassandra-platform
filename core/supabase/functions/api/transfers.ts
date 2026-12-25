import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  type BlnkConfig,
  BlnkError,
  blnkReference,
  getBalance,
  recordTransaction,
} from "../_shared/blnk.ts";
import { type AccountRow } from "./accounts.ts";
import { provenanceFor, raiseAlert } from "./bsa.ts";
import {
  apiError,
  bankErrorResponse,
  claimIdempotency,
  dollarsFromCents,
  internalErrorResponse,
  isNonEmptyString,
  jsonResponse,
  notFoundResponse,
  pageEnvelope,
  paginate,
  parseJsonBody,
  parsePageParams,
  sha256Hex,
  storeIdempotencyResponse,
  transferRequestHash,
  validationError,
  type ValidationErrorItem,
  idempotencyInProgressResponse,
} from "./lib.ts";
import { scopeToPartner } from "./ownership.ts";
import { partnerRailRefused } from "./wire_callback.ts";
import { type PartnerContext } from "./auth.ts";
import { safeModeGate } from "./member_protection.ts";
import { GATE_RULE_SET, MONEY_MOVEMENT as G } from "./gate_rules.gen.ts";

export interface TransferRow {
  id: string;
  amount: number;
  status: string;
  originator: { account_id: string };
  beneficiary: { account_id: string };
  counterparty: unknown;
  blnk_transaction_id: string | null;
  blnk_reference: string | null;
  synced_at: string | null;
  created_at: string;
}

export interface ControlResultRef {
  control_id: string;
  decision: string;
}

/**
 * `held`: the movement did not go ahead but is not refused either — the row
 * is parked in its resource's review status and waits for a limit exception
 * (only for a rail that passed `reviewable`). Nothing is held or moved in the
 * ledger; the gate runs again, with `limitException`, if the bank approves.
 */
type GateBlocked = {
  blocked: true;
  held?: boolean;
  holdReason?: "per_wire_limit" | "daily_outbound_limit";
  status: number;
  body: Record<string, unknown>;
};
type GatePassed = { blocked: false; controlResults: ControlResultRef[] };

export type GateOutcome = GateBlocked | GatePassed;

/** The rail-level inputs of x-gates.money_movement that the caller decides. */
export interface GateOptions {
  /** the rail can wait for a person's review (outbound wires); default false */
  reviewable?: boolean;
  /** the bank approved a limit exception for this movement; default false */
  limitException?: boolean;
  /** Server-side reservation snapshot. The default policy has no business cap. */
  wireLimit?: number;
  businessPrior?: number;
  /** Cents that whole placements can add for a funded wire; see wire_funding.ts */
  placedFunds?: number;
}

/**
 * Identifies the money-movement row being gated, so the same controls can run
 * over any rail (book transfer, wire, …) instead of only `core.transfer`.
 * `table` is where a blocking control writes the rejected status; `label` is
 * the human phrasing used in the BSA alert narrative.
 */
export interface GateResource {
  table: string;
  type: string;
  id: string;
  label: string;
  /**
   * Status a blocking control writes to this rail's row. Rails do not share a
   * vocabulary: book/wire/ACH use 'rejected', but card_authorization's CHECK
   * only permits 'declined' (cards decline, they do not reject). Writing the
   * wrong one violates the constraint and throws instead of blocking cleanly.
   */
  rejectedStatus: string;
  /** Where a holding rule parks the row. Only a reviewable rail has one. */
  heldStatus?: string;
}

/** safe_mode.restricted_types vocabulary, keyed by rail table */
const SAFE_MODE_TXN_TYPE: Record<string, string> = {
  transfer: "transfer",
  wire_transfer: "wire",
  ach_transfer: "ach",
  card_authorization: "card",
};

export const TRANSFER_RESOURCE = (id: string): GateResource => ({
  table: "transfer",
  type: "transfer",
  id,
  label: "book transfer",
  rejectedStatus: "rejected",
});

interface FreezeBlock {
  controlId: "RS-04" | "RS-05";
  type: "account_frozen" | "institution_frozen";
  subjectRef: string;
  detail: string;
}

/** The RS-05 institution freeze and RS-04 account freezes, as runGate reads them. */
async function freezeGate(
  db: SupabaseClient,
  sourceAccountId: string,
  destAccountId: string | null,
): Promise<FreezeBlock | null> {
  const { data: inst, error: instErr } = await db.schema("core").from("institution_freeze")
    .select("id")
    .not("activated_at", "is", null)
    .is("released_at", null)
    .limit(1);
  if (instErr) throw new Error(`institution_freeze lookup: ${instErr.message}`);
  const instRow = (inst ?? [])[0] as { id: string } | undefined;
  if (instRow) {
    return {
      controlId: "RS-05", type: "institution_frozen", subjectRef: instRow.id,
      detail: "the institution is under a regulator-ordered freeze; no money moves on any rail until it is released",
    };
  }

  const ids = destAccountId && destAccountId !== sourceAccountId
    ? [sourceAccountId, destAccountId]
    : [sourceAccountId];
  const { data: freezes, error: frzErr } = await db.schema("core").from("account_freeze")
    .select("id, account_ref, authority, blocks_debits, blocks_credits")
    .in("account_ref", ids)
    .is("released_at", null);
  if (frzErr) throw new Error(`account_freeze lookup: ${frzErr.message}`);
  const live = (freezes ?? []) as {
    id: string; account_ref: string; authority: string; blocks_debits: boolean; blocks_credits: boolean;
  }[];
  const debit = live.find((f) => f.account_ref === sourceAccountId && f.blocks_debits === true);
  if (debit) {
    return {
      controlId: "RS-04", type: "account_frozen", subjectRef: sourceAccountId,
      detail: `the source account is frozen (${debit.authority}); debits are blocked until the freeze is released`,
    };
  }
  const credit = destAccountId
    ? live.find((f) => f.account_ref === destAccountId && f.blocks_credits === true)
    : undefined;
  if (credit) {
    return {
      controlId: "RS-04", type: "account_frozen", subjectRef: destAccountId!,
      detail: `the destination account is frozen (${credit.authority}); credits to it are blocked until the freeze is released`,
    };
  }
  return null;
}

/** "$25,000" from 2500000: the limits are whole dollars, and flows assert the wording. */
const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US")}`; // float-ok: message text only, never stored or compared

export async function runGate(
  db: SupabaseClient,
  cfg: BlnkConfig,
  resource: GateResource,
  sourceAccount: AccountRow,
  destAccount: AccountRow | null,
  amountCents: number,
  ctx?: PartnerContext,
  opts: GateOptions = {},
): Promise<GateOutcome> {
  const reviewable = opts.reviewable === true;
  const limitException = opts.limitException === true;
  const controlResults: ControlResultRef[] = [];
  const sourceAccountId = sourceAccount.id;
  const transferId = resource.id;

  // RS-03: while safe mode is active its cap and restricted types gate BEFORE
  // the ordinary controls — resolution posture outranks them, and the decision
  // (either way) leaves safe_mode.transaction.decided evidence. This lived in
  // the book-transfer handler only, so wires, ACH and card holds sailed past an
  // active safe mode (caught by the member-protection flow). runGate is the
  // one door every rail goes through.
  const safeMode = await safeModeGate(
    db, amountCents, SAFE_MODE_TXN_TYPE[resource.table] ?? resource.type, transferId, ctx,
  );
  if (safeMode.restricted && G.when.safe_mode({ safe_restricted: true })) {
    const { error: rejErr } = await db.schema("core").from(resource.table)
      .update({ status: resource.rejectedStatus })
      .eq("id", transferId);
    if (rejErr) throw new Error(`${resource.table} reject update (safe mode): ${rejErr.message}`);
    return {
      blocked: true,
      status: 423,
      body: {
        status: 423,
        type: "safe_mode_restricted",
        title: "Safe Mode Restricted",
        detail: safeMode.reason,
        doc_url: "https://api.cassandra.bank/docs/errors/safe-mode-restricted",
        resource_id: transferId,
        resource_type: resource.type,
      },
    };
  }

  // BSA-05: an open OFAC hold on the member stops their money. A re-screen hit
  // answers 409 "the subject is blocked pending review" and writes the hold to
  // core.ofac_screen — but nothing on the payment rails read it, so a held
  // member could still send money until the officer cleared them (caught by
  // the bsa_program partner-flow suite). Checked here, after safe mode and
  // before every other control, because runGate is the one door every rail
  // goes through. Outbound only: whether funds arriving FOR a held member are
  // refused or frozen is a sanctions-handling decision this gate doesn't make.
  const { data: owner, error: ownerErr } = await db.schema("core").from("account")
    .select("entity_id").eq("id", sourceAccountId).maybeSingle();
  if (ownerErr) throw new Error(`account owner lookup (OFAC hold): ${ownerErr.message}`);
  const entityId = (owner as { entity_id: string | null } | null)?.entity_id ?? null;
  if (entityId) {
    const { data: holds, error: holdErr } = await db.schema("core").from("ofac_screen")
      .select("id")
      .eq("subject_kind", "entity")
      .eq("subject_ref", entityId)
      .not("hold_placed_at", "is", null)
      .is("hold_released_at", null)
      .limit(1);
    if (holdErr) throw new Error(`ofac_screen lookup: ${holdErr.message}`);
    if (G.when.sanctions_hold({ ofac_hold: (holds ?? []).length > 0 })) {
      const { error: crErr } = await db.schema("core").from("control_result").insert({
        id: `cr_${crypto.randomUUID()}`,
        provenance: provenanceFor("core", ctx),
        control_id: "CG-OFAC-01",
        rule_set: GATE_RULE_SET,
        decision: "block",
        event: transferId,
        subject_ref: sourceAccountId,
      });
      if (crErr) throw new Error(`control_result insert (CG-OFAC-01 hold): ${crErr.message}`);
      const { error: rejErr } = await db.schema("core").from(resource.table)
        .update({ status: resource.rejectedStatus })
        .eq("id", transferId);
      if (rejErr) throw new Error(`${resource.table} reject update (OFAC hold): ${rejErr.message}`);
      return {
        blocked: true,
        status: 423,
        body: {
          status: 423,
          type: "ofac_hold",
          title: "OFAC Hold",
          detail: "the account holder is under an OFAC hold pending the BSA Officer's review; no money moves until it is released",
          doc_url: "https://api.cassandra.bank/docs/errors/ofac-hold",
          resource_id: transferId,
          resource_type: resource.type,
        },
      };
    }
  }

  // RS-05 / RS-04: standing freezes stop the money. Both were recorded by
  // resolution.ts and read by nothing on the rails, so a court-frozen account
  // and a frozen institution kept moving money (caught by the resolution
  // partner flow). An activated, unreleased institution freeze halts every
  // movement on every rail. An account freeze that blocks debits refuses any
  // movement OUT of the source; one that blocks credits (court order, OFAC,
  // institution — NOT a garnishment or levy, which must let payroll land)
  // refuses a movement INTO the destination when the rail names one.
  const frozen = await freezeGate(db, sourceAccountId, destAccount?.id ?? null);
  if (frozen && G.when.freeze({ frozen: true })) {
    const { error: crErr } = await db.schema("core").from("control_result").insert({
      id: `cr_${crypto.randomUUID()}`,
      provenance: provenanceFor("core", ctx),
      control_id: frozen.controlId,
      rule_set: GATE_RULE_SET,
      decision: "block",
      event: transferId,
      subject_ref: frozen.subjectRef,
    });
    if (crErr) throw new Error(`control_result insert (${frozen.controlId} freeze): ${crErr.message}`);
    const { error: rejErr } = await db.schema("core").from(resource.table)
      .update({ status: resource.rejectedStatus })
      .eq("id", transferId);
    if (rejErr) throw new Error(`${resource.table} reject update (freeze): ${rejErr.message}`);
    return {
      blocked: true,
      status: 423,
      body: {
        status: 423,
        type: frozen.type,
        title: frozen.type === "institution_frozen" ? "Institution Frozen" : "Account Frozen",
        detail: frozen.detail,
        doc_url: `https://api.cassandra.bank/docs/errors/${frozen.type.replace(/_/g, "-")}`,
        resource_id: transferId,
        resource_type: resource.type,
      },
    };
  }

  // CG-VEL-01 is a per-account DAILY cap, so it must aggregate every rail the
  // member can move money on. Summing only core.transfer would let them evade
  // the cap by splitting across rails — or send unlimited wires, since wire
  // volume would never count. Both tables key the source account the same way
  // (`originator` -> {account_id}).
  // DO NOT add a partner_id predicate to the sweeps below. Every rail now
  // carries an owner, so scoping them looks like an obvious tightening — it is
  // the opposite. CTR aggregation and structuring detection are obligations of
  // the chartered credit union across every fintech it hosts, and a narrowed
  // aggregate fails OPEN: it returns fewer rows, the threshold is never
  // reached, and the control still writes a clean passing control_result. A
  // cap that never trips is indistinguishable from a cap that was never
  // exceeded. Confinement belongs at the API boundary (ownership.ts), which is
  // where the caller is; this is the bank's own view of its own book.
  const todayStart = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
  const RAILS = ["transfer", "wire_transfer", "ach_transfer", "card_authorization"] as const;
  let velErr: { message: string } | null = null;
  const railRows: { amount: number }[] = [];
  for (const rail of RAILS) {
    let q = db.schema("core").from(rail)
      .select("amount")
      .contains("originator", { account_id: sourceAccountId })
      .in("status", [
        // book / wire / ach
        "pending_approval", "submitted", "settled", "completed",
        // card_authorization uses its own vocabulary; an open or drawn-down
        // hold is committed outbound volume for velocity purposes
        "authorized", "partially_captured", "captured",
      ])
      .gte("created_at", todayStart);
    // Exclude the in-flight row only on ITS OWN rail. Applying .neq("id", ...)
    // across rails sends a text id (tr_...) at wire_transfer.id (uuid) and
    // Postgres errors on the cast — which took down book transfers entirely.
    if (rail === resource.table) q = q.neq("id", transferId);
    const { data, error } = await q;
    if (error) { velErr = error; break; }
    railRows.push(...((data ?? []) as { amount: number }[]));
  }
  const velocityRows = railRows;

  if (velErr) throw new Error(`velocity query: ${velErr.message}`);

  const priorSum = (velocityRows ?? []).reduce(
    (sum, row) => sum + (row as { amount: number }).amount,
    0,
  );
  // Keep the account sweep for structuring, even when the bank has
  // authorized a different outbound wire limit for the business.
  const inputs = {
    reviewable, limit_exception: limitException, prior_out: priorSum, amount: amountCents,
    wire_limit: opts.wireLimit ?? 0, business_prior: opts.businessPrior ?? 0,
  };
  const perWire = G.when.per_wire_limit(inputs);
  if (perWire || G.when.daily_limit_review(inputs)) {
    const reason = perWire ? "per_wire_limit" : "daily_outbound_limit";
    const limit = inputs.wire_limit || G.limits.daily_outbound_limit;
    const { error: crErr } = await db.schema("core").from("control_result").insert({
      id: `cr_${crypto.randomUUID()}`,
      provenance: provenanceFor("core", ctx),
      control_id: "CG-VEL-01",
      rule_set: GATE_RULE_SET,
      decision: "hold",
      event: transferId,
      subject_ref: sourceAccountId,
      score: null,
    });
    if (crErr) throw new Error(`control_result insert (CG-VEL-01 hold): ${crErr.message}`);
    if (!resource.heldStatus) throw new Error(`${resource.table} has no review status to hold a movement in`);
    const { error: holdErr } = await db.schema("core").from(resource.table)
      .update({ status: resource.heldStatus, hold_reason: reason })
      .eq("id", transferId).eq("status", "pending_approval").select("id").single();
    if (holdErr) throw new Error(`${resource.table} hold update (velocity): ${holdErr.message}`);
    return {
      blocked: true,
      held: true,
      holdReason: reason,
      status: 201,
      body: {
        type: "held_for_review",
        detail: `${perWire ? "Wire amount" : "Daily outbound volume"} would exceed ${usd(limit)}; ` +
          `held for a limit exception (a TFE analyst recommends, the bank decides)`,
        control_results: [{ control_id: "CG-VEL-01", decision: "hold" }],
      },
    };
  }

  // CG-VEL-01, second form: a rail that cannot wait is refused.
  if (G.when.daily_limit({ reviewable, prior_out: priorSum, amount: amountCents })) {
    const crId = `cr_${crypto.randomUUID()}`;
    const { error: crErr } = await db.schema("core").from("control_result").insert({
      id: crId,
      // evidence written under the shared bootstrap credential is
      // `demo`: real evaluation of manufactured traffic (seed.sh)
      provenance: provenanceFor("core", ctx),
      control_id: "CG-VEL-01",
      rule_set: GATE_RULE_SET,
      decision: "block",
      event: transferId,
      subject_ref: sourceAccountId,
      score: null,
    });
    if (crErr) throw new Error(`control_result insert (CG-VEL-01): ${crErr.message}`);
    controlResults.push({ control_id: "CG-VEL-01", decision: "block" });

    const { error: rejErr } = await db.schema("core").from(resource.table)
      .update({ status: resource.rejectedStatus })
      .eq("id", transferId);
    if (rejErr) throw new Error(`${resource.table} reject update (velocity): ${rejErr.message}`);

    return {
      blocked: true,
      status: 422,
      body: {
        status: 422,
        type: "velocity_limit_exceeded",
        title: "Velocity Limit Exceeded",
        detail: `Daily outbound transfer volume exceeds ${usd(G.limits.daily_outbound_limit)}`,
        doc_url: "https://api.cassandra.bank/docs/errors/velocity-limit-exceeded",
        resource_id: transferId,
        resource_type: resource.type,
      },
    };
  }

  if (G.when.large_movement({ amount: amountCents })) {
    const crId = `cr_${crypto.randomUUID()}`;
    const entityHash = await sha256Hex(sourceAccountId);

    const { error: crErr } = await db.schema("core").from("control_result").insert({
      id: crId,
      // evidence written under the shared bootstrap credential is
      // `demo`: real evaluation of manufactured traffic (seed.sh)
      provenance: provenanceFor("core", ctx),
      control_id: "CG-LGTXN-01",
      rule_set: GATE_RULE_SET,
      decision: "pass",
      event: transferId,
      subject_ref: sourceAccountId,
    });
    if (crErr) throw new Error(`control_result insert (CG-LGTXN-01): ${crErr.message}`);
    controlResults.push({ control_id: "CG-LGTXN-01", decision: "pass" });

    // raiseAlert writes the causing core.event FIRST and points the alert at it,
    // so event_id is populated (OQ-05). It used to be forced NULL by the FK.
    await raiseAlert(db, {
      ctx,
      alertType: "ctr_threshold",
      entityHash,
      causeType: resource.type,
      causeId: transferId,
      details: `${resource.label} over ${usd(G.limits.reporting_line)} (${resource.type}_id=${transferId}, amount_cents=${amountCents})`,
    });
  }

  // CG-STR-02 — OUTBOUND structuring.
  //
  // CG-STR-01 watches inflow to a destination account, but wires, ACH and card
  // have no destination row (funds leave for an @external balance), so a member
  // structuring money OUT was invisible to it. CG-VEL-01 blocks the same flow
  // only at $25k; nothing watched the $10k reportability line on the way out.
  //
  // Reuses priorSum — the cross-rail daily outflow velocity already computed —
  // so this costs no extra query. Only evaluated when the per-transaction gate
  // stayed silent, and never on a blocked payment (velocity returns above).
  if (G.when.outbound_structuring({ amount: amountCents, prior_out: priorSum })) {
    const crId = `cr_${crypto.randomUUID()}`;
    const outflow = priorSum + amountCents;

    const { error: crErr } = await db.schema("core").from("control_result").insert({
      id: crId,
      // evidence written under the shared bootstrap credential is
      // `demo`: real evaluation of manufactured traffic (seed.sh)
      provenance: provenanceFor("core", ctx),
      control_id: "CG-STR-02",
      rule_set: GATE_RULE_SET,
      decision: "pass",
      event: transferId,
      subject_ref: sourceAccountId,
    });
    if (crErr) throw new Error(`control_result insert (CG-STR-02): ${crErr.message}`);
    controlResults.push({ control_id: "CG-STR-02", decision: "pass" });

    await raiseAlert(db, {
      ctx,
      alertType: "structuring",
      entityHash: await sha256Hex(sourceAccountId),
      causeType: resource.type,
      causeId: transferId,
      key: "CG-STR-02",
      details:
        `aggregate OUTBOUND over ${usd(G.limits.reporting_line)} with no single transaction above it ` +
        `(account_id=${sourceAccountId}, daily_outflow_cents=${outflow}, ` +
        `this_${resource.type}_id=${transferId})`,
    });
  }

  // CG-STR-01 — structuring / aggregate CTR.
  //
  // CG-STR-01 catches what CG-LGTXN-01 structurally cannot: the per-transaction
  // gate sees one transfer at a time, so a member can stay under $10k on every
  // single transfer and still move a reportable amount into one account in a
  // day. Sum today's inflow to the destination and alert when the AGGREGATE
  // crosses the line. Only evaluated when the per-txn gate stayed silent
  // (amount <= $10k), so a single large transfer raises CG-LGTXN-01, not both.
  //
  // Wires have no destination account row (funds leave for @FedWire), so this
  // is inherently book-side; outbound structuring is a separate control.
  // the outer guard only saves the inflow query; the rule itself decides below
  if (destAccount && amountCents <= G.limits.reporting_line) {
    const { data: inflowRows, error: inErr } = await db.schema("core").from("transfer")
      .select("amount")
      .contains("beneficiary", { account_id: destAccount.id })
      .in("status", ["pending_approval", "submitted", "settled"])
      .neq("id", transferId)
      .gte("created_at", todayStart);
    if (inErr) throw new Error(`structuring query: ${inErr.message}`);

    const priorInflow = (inflowRows ?? []).reduce(
      (sum, row) => sum + (row as { amount: number }).amount,
      0,
    );
    const aggregate = priorInflow + amountCents;

    if (G.when.inbound_structuring({ has_dest: true, amount: amountCents, prior_in: priorInflow })) {
      const crId = `cr_${crypto.randomUUID()}`;
      const { error: crErr } = await db.schema("core").from("control_result").insert({
        id: crId,
        // evidence written under the shared bootstrap credential is
        // `demo`: real evaluation of manufactured traffic (seed.sh)
        provenance: provenanceFor("core", ctx),
        control_id: "CG-STR-01",
        rule_set: GATE_RULE_SET,
        decision: "pass",
        event: transferId,
        subject_ref: destAccount.id,
      });
      if (crErr) throw new Error(`control_result insert (CG-STR-01): ${crErr.message}`);
      controlResults.push({ control_id: "CG-STR-01", decision: "pass" });

      await raiseAlert(db, {
      ctx,
        alertType: "structuring",
        entityHash: await sha256Hex(destAccount.id),
        causeType: resource.type,
        causeId: transferId,
        key: "CG-STR-01",
        details:
          `aggregate inflow over ${usd(G.limits.reporting_line)} with no single transfer above it ` +
          `(account_id=${destAccount.id}, daily_inflow_cents=${aggregate}, ` +
          `this_${resource.type}_id=${transferId})`,
      });
    }
  }

  const blnkBal = await getBalance(cfg, sourceAccount.blnk_balance_id!);
  // Funds already held by a pending wire/ACH/card hold are spoken for. Using
  // the settled balance alone let a second hold pass this check; Blnk then
  // refused to place it and the member got a bare 502 instead of a typed
  // insufficient_funds with CG-NSF-01 evidence (caught by the partner-flow
  // suite: two $900 wires against $1,000).
  const available = typeof blnkBal.balance === "number"
    ? blnkBal.balance - (blnkBal.inflight_debit_balance ?? 0) + (opts.placedFunds ?? 0)
    : 0;

  if (G.when.enough_money({ available, amount: amountCents })) {
    return await refuseForFunds(db, resource, sourceAccountId, amountCents, available, ctx);
  }

  return { blocked: false, controlResults };
}

/**
 * CG-NSF-01: record that the money is not there and reject the movement. Also
 * used when a wire passes the gate and the ledger then refuses its hold.
 */
export async function refuseForFunds(
  db: SupabaseClient, resource: GateResource, sourceAccountId: string, amountCents: number, available: number, ctx?: PartnerContext,
): Promise<GateBlocked> {
  const transferId = resource.id;
  const crId = `cr_${crypto.randomUUID()}`;
  const { error: crErr } = await db.schema("core").from("control_result").insert({
    id: crId,
    // evidence written under the shared bootstrap credential is
    // `demo`: real evaluation of manufactured traffic (seed.sh)
    provenance: provenanceFor("core", ctx),
    control_id: "CG-NSF-01",
    rule_set: GATE_RULE_SET,
    decision: "reject",
    event: transferId,
    subject_ref: sourceAccountId,
  });
  if (crErr) throw new Error(`control_result insert (CG-NSF-01): ${crErr.message}`);

  const { error: rejErr } = await db.schema("core").from(resource.table)
    .update({ status: resource.rejectedStatus })
    .eq("id", transferId);
  if (rejErr) throw new Error(`${resource.table} reject update (NSF): ${rejErr.message}`);

  const detail =
    `Insufficient funds: available $${dollarsFromCents(available)}, ` +
    `requested $${dollarsFromCents(amountCents)}`;

  return {
    blocked: true,
    status: 422,
    body: {
      status: 422,
      type: "insufficient_funds",
      title: "Insufficient Funds",
      detail,
      doc_url: "https://api.cassandra.bank/docs/errors/insufficient-funds",
      resource_id: transferId,
      resource_type: resource.type,
    },
  };
}

/**
 * Card-31 evidence trio: one settled transfer must leave (1) the mirror on the
 * transfer row, (2) a bookkeeping entry, (3) a `transfer.settled` event. The
 * mirror was always written; this records the other two.
 *
 * Ids are DETERMINISTIC (`bke_<id>`, `evt_<id>_settled`) and the writes are
 * duplicate-ignoring upserts, so the idempotency RESUME path — a retry
 * re-running settlement after a mid-flight crash — converges on the same rows
 * instead of double-counting the GL record.
 *
 * account_code_5300 "018" = NCUA 5300 Total Shares & Deposits: an on-us book
 * transfer is a within-shares reclassification (net zero at the GL level); the
 * entry records the movement against that line.
 */
/**
 * Evidence pair for a MONEY MOVEMENT: one bookkeeping entry + one event.
 * Written wherever funds actually move — settle/confirm/capture and
 * compensating reversals — and deliberately NOT for holds, voids or cancels
 * (nothing moved, the row's status is the record).
 *
 * Ids are caller-chosen but must be DETERMINISTIC for the movement, and the
 * writes ignore duplicates, so an idempotency RESUME retry converges on the
 * same rows instead of double-counting the GL.
 *
 * Amounts are MAGNITUDES; direction lives in the event code/payload
 * (`*.settled`/`*.completed`/`*.captured` = outbound or on-us,
 * `*.returned` = funds moving back). account_code_5300 "018" (Total Shares &
 * Deposits) is the demo GL line every member-money movement books against.
 */
export async function recordMovementArtifacts(
  db: SupabaseClient,
  p: {
    bkeId: string;
    evtId: string;
    code: string; // e.g. "wire_transfer.completed"
    resourceType: string;
    resourceId: string;
    amountCents: number;
    accountId: string | null;
    payload: Record<string, unknown>;
  },
): Promise<void> {
  const { error: bkeErr } = await db.schema("core").from("bookkeeping_entry").upsert({
    id: p.bkeId,
    amount: p.amountCents,
    account_code_5300: "018",
  }, { onConflict: "id", ignoreDuplicates: true });
  if (bkeErr) throw new Error(`bookkeeping_entry upsert: ${bkeErr.message}`);

  const { error: evtErr } = await db.schema("core").from("event").upsert({
    id: p.evtId,
    code: p.code,
    type: p.resourceType,
    resource_id: p.resourceId,
    // same convention as bsa_alert: sha256 of the acting account id
    entity_hash: p.accountId ? await sha256Hex(p.accountId) : null,
    payload: p.payload,
    created_at: new Date().toISOString(),
  }, { onConflict: "id", ignoreDuplicates: true });
  if (evtErr) throw new Error(`event upsert: ${evtErr.message}`);
}

/**
 * Card-31 evidence trio for the book-transfer rail: mirror (on the row) +
 * bookkeeping entry + transfer.settled event. Thin wrapper so the original
 * deterministic ids (bke_<id>, evt_<id>_settled) stay stable.
 */
export async function recordSettlementArtifacts(
  db: SupabaseClient,
  p: {
    transferId: string;
    amountCents: number;
    sourceAccountId: string;
    destAccountId: string;
    blnkTransactionId: string | null;
  },
): Promise<void> {
  await recordMovementArtifacts(db, {
    bkeId: `bke_${p.transferId}`,
    evtId: `evt_${p.transferId}_settled`,
    code: "transfer.settled",
    resourceType: "transfer",
    resourceId: p.transferId,
    amountCents: p.amountCents,
    accountId: p.sourceAccountId,
    payload: {
      amount_cents: p.amountCents,
      source_account_id: p.sourceAccountId,
      destination_account_id: p.destAccountId,
      blnk_transaction_id: p.blnkTransactionId,
    },
  });
}

async function loadControlResults(
  db: SupabaseClient,
  transferId: string,
): Promise<ControlResultRef[]> {
  const { data, error } = await db.schema("core").from("control_result")
    .select("control_id, decision")
    .eq("event", transferId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`control_result fetch: ${error.message}`);
  return (data ?? []) as ControlResultRef[];
}

/**
 * Fill `control_results` on wire/ACH/card read rows from core.control_result —
 * the table the gate actually writes. Those tables carry a `control_results`
 * jsonb column that no writer has ever populated, so reads built on it told the
 * partner no control fired on an entry that raised CG-LGTXN-01 (caught by the
 * partner-flow suite). One query per page, keyed on event = resource id.
 */
export async function attachControlResults<
  T extends { id: string; control_results?: ControlResultRef[] | null },
>(db: SupabaseClient, rows: T[]): Promise<T[]> {
  if (!rows.length) return rows;
  const { data, error } = await db.schema("core").from("control_result")
    .select("event, control_id, decision")
    .in("event", rows.map((r) => r.id))
    .order("created_at", { ascending: true });
  if (error) throw new Error(`control_result fetch: ${error.message}`);
  const byEvent = new Map<string, ControlResultRef[]>();
  for (const c of (data ?? []) as (ControlResultRef & { event: string })[]) {
    const list = byEvent.get(c.event) ?? [];
    list.push({ control_id: c.control_id, decision: c.decision });
    byEvent.set(c.event, list);
  }
  for (const r of rows) r.control_results = byEvent.get(r.id) ?? [];
  return rows;
}

/**
 * Both legs of a book transfer must belong to the caller. A partner-confined
 * caller sees another partner's account exactly as it sees a missing one
 * (422 account_not_found), so the refusal is not an existence oracle. This
 * used to look the account up by id alone, and one partner's token debited
 * another partner's member (QA 2026-11-10, ISSUE-001). Internal actors are
 * not confined and still move money between any accounts on the instance.
 */
async function validateAccount(
  db: SupabaseClient,
  accountId: string,
  ctx: PartnerContext,
): Promise<{ ok: true; account: AccountRow } | { ok: false; body: Record<string, unknown> }> {
  const { data, error } = await scopeToPartner(
    db.schema("core").from("account")
      .select("id, entity_id, account_type, balance, blnk_ledger_id, blnk_balance_id, balance_synced_at, lock_type, status, created_at")
      .eq("id", accountId),
    ctx,
  ).maybeSingle();

  if (error) throw new Error(`account fetch: ${error.message}`);

  if (!data) {
    return {
      ok: false,
      body: {
        status: 422,
        type: "account_not_found",
        title: "Account Not Found",
        detail: "Account not found",
        doc_url: "https://api.cassandra.bank/docs/errors/account-not-found",
        resource_id: accountId,
        resource_type: "account",
      },
    };
  }

  const account = data as AccountRow;

  if (account.status !== "open") {
    return {
      ok: false,
      body: {
        status: 422,
        type: "account_not_open",
        title: "Account Not Open",
        detail: "Account is not open",
        doc_url: "https://api.cassandra.bank/docs/errors/account-not-open",
        resource_id: accountId,
        resource_type: "account",
      },
    };
  }

  if (account.lock_type !== "none") {
    return {
      ok: false,
      body: {
        status: 422,
        type: "account_locked",
        title: "Account Locked",
        detail: "Account is locked",
        doc_url: "https://api.cassandra.bank/docs/errors/account-locked",
        resource_id: accountId,
        resource_type: "account",
      },
    };
  }

  if (!account.blnk_balance_id) {
    return {
      ok: false,
      body: {
        status: 422,
        type: "account_not_provisioned",
        title: "Account Not Provisioned",
        detail: "Account has no Blnk balance",
        doc_url: "https://api.cassandra.bank/docs/errors/account-not-provisioned",
        resource_id: accountId,
        resource_type: "account",
      },
    };
  }

  return { ok: true, account };
}

async function refreshAccountBalance(
  db: SupabaseClient,
  cfg: BlnkConfig,
  account: AccountRow,
): Promise<void> {
  const blnkBal = await getBalance(cfg, account.blnk_balance_id!);
  if (typeof blnkBal.balance !== "number") {
    throw new Error("balance response missing numeric balance");
  }
  const syncedAt = new Date().toISOString();
  const { error } = await db.schema("core").from("account")
    .update({ balance: blnkBal.balance, balance_synced_at: syncedAt })
    .eq("id", account.id);
  if (error) throw new Error(`account balance update: ${error.message}`);
}

function errorResponse(
  status: number,
  requestId: string,
  body: Record<string, unknown>,
): Response {
  return jsonResponse({ ...body, request_id: requestId }, status, requestId);
}

export async function postTransfer(
  req: Request,
  db: SupabaseClient,
  cfg: BlnkConfig,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const idempotencyKey = req.headers.get("Idempotency-Key");
  if (!idempotencyKey) {
    return validationError(requestId, [{
      type: "missing_field",
      field: "Idempotency-Key",
      message: "required header",
    }]);
  }

  const raw = await parseJsonBody(req);
  const body = (raw && typeof raw === "object") ? raw as Record<string, unknown> : {};
  const errors: ValidationErrorItem[] = [];

  const sourceAccountId = body.source_account_id;
  const destAccountId = body.destination_account_id;
  const amountCents = body.amount_cents;
  const description = body.description;

  if (!isNonEmptyString(sourceAccountId)) {
    errors.push({ type: "missing_field", field: "source_account_id", message: "required" });
  }
  if (!isNonEmptyString(destAccountId)) {
    errors.push({ type: "missing_field", field: "destination_account_id", message: "required" });
  }
  if (!Number.isSafeInteger(amountCents) || (amountCents as number) <= 0) {
    errors.push({
      type: "invalid_value",
      field: "amount_cents",
      message: "must be a positive integer",
    });
  }
  if (
    isNonEmptyString(sourceAccountId) &&
    isNonEmptyString(destAccountId) &&
    sourceAccountId === destAccountId
  ) {
    errors.push({
      type: "invalid_value",
      field: "destination_account_id",
      message: "must differ from source_account_id",
    });
  }

  if (errors.length) return validationError(requestId, errors);

  const amount = amountCents as number;
  const sourceId = sourceAccountId as string;
  const destId = destAccountId as string;
  const desc = typeof description === "string" ? description : null;

  const requestHash = await transferRequestHash({
    source_account_id: sourceId,
    destination_account_id: destId,
    amount_cents: amount,
    description: desc,
  });

  const freshTransferId = `tr_${crypto.randomUUID()}`;
  const claim = await claimIdempotency(db, ctx.idempotencyScope, idempotencyKey, requestHash, freshTransferId, "POST /transfers");

  if (claim.kind === "replay") {
    return jsonResponse(
      claim.responseBody,
      claim.responseStatus,
      requestId,
      { "Idempotent-Replayed": "true" },
    );
  }

  if (claim.kind === "in_progress") return idempotencyInProgressResponse(requestId);
  if (claim.kind === "conflict") {
    return apiError(409, "idempotency_key_reused", requestId, {
      title: "Idempotency Key Reused",
      detail: "Idempotency-Key was used with a different request body",
    });
  }

  const transferId = claim.kind === "resume" ? claim.transferId : freshTransferId;

  const sourceCheck = await validateAccount(db, sourceId, ctx);
  if (!sourceCheck.ok) {
    const stored = { ...sourceCheck.body, request_id: requestId };
    await storeIdempotencyResponse(db, ctx.idempotencyScope, idempotencyKey, 422, stored);
    return errorResponse(422, requestId, sourceCheck.body);
  }

  const destCheck = await validateAccount(db, destId, ctx);
  if (!destCheck.ok) {
    const stored = { ...destCheck.body, request_id: requestId };
    await storeIdempotencyResponse(db, ctx.idempotencyScope, idempotencyKey, 422, stored);
    return errorResponse(422, requestId, destCheck.body);
  }

  const sourceAccount = sourceCheck.account;
  const destAccount = destCheck.account;

  const refused = await partnerRailRefused(db, requestId, ctx, sourceAccount.entity_id ?? null, destAccount.entity_id);
  if (refused) {
    await storeIdempotencyResponse(db, ctx.idempotencyScope, idempotencyKey, 403, await refused.clone().json());
    return refused;
  }

  const { data: existingTransfer, error: xferFetchErr } = await scopeToPartner(
    db.schema("core").from("transfer")
      .select("id, amount, status, originator, beneficiary, counterparty, blnk_transaction_id, blnk_reference, synced_at, created_at")
      .eq("id", transferId),
    ctx,
  ).maybeSingle();
  if (xferFetchErr) throw new Error(`transfer fetch: ${xferFetchErr.message}`);

  let transferRow = existingTransfer as TransferRow | null;
  let createdAt = transferRow?.created_at ?? new Date().toISOString();

  if (!transferRow) {
    const { error: insErr } = await db.schema("core").from("transfer").insert({
      id: transferId,
      amount,
      status: "pending_approval",
      originator: { account_id: sourceId },
      beneficiary: { account_id: destId },
      counterparty: null,
      created_at: createdAt,
      partner_id: ctx.ownerPartnerId,
      created_by: ctx.tokenId,
    });
    if (insErr?.code === "P4003") return apiError(403, insErr.message, requestId);
    if (insErr) throw new Error(`transfer insert: ${insErr.message}`);
    transferRow = {
      id: transferId,
      amount,
      status: "pending_approval",
      originator: { account_id: sourceId },
      beneficiary: { account_id: destId },
      counterparty: null,
      blnk_transaction_id: null,
      blnk_reference: null,
      synced_at: null,
      created_at: createdAt,
    };
  } else {
    createdAt = transferRow.created_at;
  }

  const controlResults: ControlResultRef[] = [];
  let artifactsWarning: string | null = null;

  if (transferRow.status === "settled") {
    controlResults.push(...await loadControlResults(db, transferId));
  } else {
    // RS-03 safe mode is checked first inside runGate, for every rail.
    const gate = await runGate(db, cfg, TRANSFER_RESOURCE(transferId), sourceAccount, destAccount, amount, ctx);
    if (gate.blocked) {
      const stored = { ...gate.body, request_id: requestId };
      await storeIdempotencyResponse(db, ctx.idempotencyScope, idempotencyKey, gate.status, stored);
      return errorResponse(gate.status, requestId, gate.body);
    }
    controlResults.push(...gate.controlResults);

    try {
      const result = await recordTransaction(cfg, {
        coreResource: { table: "transfer", id: transferId },
        amountCents: amount,
        currency: "USD",
        source: sourceAccount.blnk_balance_id!,
        destination: destAccount.blnk_balance_id!,
        description: desc ?? `book transfer ${transferId}`,
      });

      const mirror = result.mirror;

      // Best-effort breadcrumb: persist the mirror immediately so blnk_reference /
      // blnk_transaction_id survive even if the settle-status update below fails with a
      // non-Blnk error after the Blnk write has already committed.
      const { error: breadcrumbErr } = await db.schema("core").from("transfer").update({
        blnk_transaction_id: mirror.blnk_transaction_id,
        blnk_reference: mirror.blnk_reference,
        synced_at: mirror.synced_at,
      }).eq("id", transferId);
      if (breadcrumbErr) {
        console.error(`transfer breadcrumb update failed for ${transferId}: ${breadcrumbErr.message}`);
      }

      const { error: updErr } = await db.schema("core").from("transfer").update({
        status: "settled",
        blnk_transaction_id: mirror.blnk_transaction_id,
        blnk_reference: mirror.blnk_reference,
        synced_at: mirror.synced_at,
      }).eq("id", transferId);
      if (updErr) throw new Error(`transfer settle update: ${updErr.message}`);

      transferRow = {
        ...transferRow,
        status: "settled",
        blnk_transaction_id: mirror.blnk_transaction_id,
        blnk_reference: mirror.blnk_reference,
        synced_at: mirror.synced_at,
      };

      // Money has moved; evidence rows are best-effort + reconciler-recoverable.
      try {
        await recordSettlementArtifacts(db, {
          transferId,
          amountCents: amount,
          sourceAccountId: sourceId,
          destAccountId: destId,
          blnkTransactionId: mirror.blnk_transaction_id,
        });
      } catch (artErr) {
        console.error(`settlement artifacts failed for ${transferId}: ${artErr}`);
        artifactsWarning = "failed to record settlement artifacts";
      }
    } catch (e) {
      if (e instanceof BlnkError) {
        const ref = blnkReference({ table: "transfer", id: transferId });
        const syncedAt = new Date().toISOString();
        await db.schema("core").from("transfer").update({
          blnk_reference: ref,
          synced_at: syncedAt,
        }).eq("id", transferId);
        return bankErrorResponse(requestId);
      }
      throw e;
    }
  }

  const warnings: string[] = [];
  if (artifactsWarning) warnings.push(artifactsWarning);
  try {
    await refreshAccountBalance(db, cfg, sourceAccount);
  } catch {
    warnings.push("failed to refresh source account balance");
  }
  try {
    await refreshAccountBalance(db, cfg, destAccount);
  } catch {
    warnings.push("failed to refresh destination account balance");
  }

  const successBody: Record<string, unknown> = {
    id: transferId,
    status: "settled",
    amount_cents: amount,
    source_account_id: sourceId,
    destination_account_id: destId,
    // The stored parties, so a 201 carries everything GET /transfers/{id}
    // returns for the same row (QA 2026-11-10, ISSUE-003).
    originator: transferRow.originator,
    beneficiary: transferRow.beneficiary,
    blnk_transaction_id: transferRow.blnk_transaction_id,
    control_results: controlResults,
    created_at: createdAt,
  };
  if (warnings.length) successBody.meta = { warnings };

  await storeIdempotencyResponse(db, ctx.idempotencyScope, idempotencyKey, 201, successBody);
  return jsonResponse(successBody, 201, requestId);
}

const TRANSFER_COLS =
  "id, status, amount, originator, beneficiary, blnk_transaction_id, created_at";

const TRANSFER_STATUSES = [
  "pending_approval",
  "submitted",
  "settled",
  "returned",
  "rejected",
  "canceled",
];

// Ids that may be interpolated into a PostgREST `or=` filter. That filter is a
// COMMA-SEPARATED expression list, so an id containing `,` or `)` would not be
// a bad lookup — it would be a second filter term of the caller's choosing.
// Every id this API mints is `<prefix>_<uuid>`; anything else is refused before
// it reaches the query string rather than escaped after.
const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;

function transferResponse(row: TransferRow): Record<string, unknown> {
  return {
    id: row.id,
    status: row.status,
    amount_cents: row.amount,
    originator: row.originator,
    beneficiary: row.beneficiary,
    blnk_transaction_id: row.blnk_transaction_id,
    created_at: row.created_at,
  };
}

/**
 * GET /transfers — one partner's transfers, newest first.
 *
 * `?account_id=` matches EITHER leg. A transfer is not owned by one side of
 * itself: the same row is a debit to the originator and a credit to the
 * beneficiary, and an account statement that showed only the legs where the
 * account happened to be the source would silently omit every payment received.
 * Sign is therefore the caller's to derive from which leg matched — this
 * endpoint reports the transfer, not a per-account ledger view.
 */
export async function getTransfers(
  req: Request,
  db: SupabaseClient,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const q = new URL(req.url).searchParams;
  const { limit, after, errors } = parsePageParams(q);

  const status = q.get("status");
  if (status !== null && !TRANSFER_STATUSES.includes(status)) {
    errors.push({
      type: "invalid_value",
      field: "status",
      message: `must be one of: ${TRANSFER_STATUSES.join(", ")}`,
    });
  }
  const accountId = q.get("account_id");
  if (accountId !== null && !SAFE_ID.test(accountId)) {
    errors.push({
      type: "invalid_value",
      field: "account_id",
      message: "must be an account id: letters, digits, underscore or hyphen",
    });
  }
  if (errors.length) return validationError(requestId, errors);

  let query = scopeToPartner(
    db.schema("core").from("transfer").select(TRANSFER_COLS),
    ctx,
  )
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (status) query = query.eq("status", status);
  if (accountId) {
    // ->> rather than jsonb containment: `cs.{"account_id":"..."}` puts braces
    // and a comma inside a comma-separated filter list, which PostgREST then
    // has to be told to re-quote. The arrow operator has no such characters.
    query = query.or(
      `originator->>account_id.eq.${accountId},beneficiary->>account_id.eq.${accountId}`,
    );
  }
  if (after) query = query.lt("created_at", after);

  const { data, error } = await query;
  if (error) return internalErrorResponse(requestId, error);

  const { page, has_more, next_after } = paginate(
    (data ?? []) as unknown as Record<string, unknown>[],
    limit,
  );
  return jsonResponse(
    pageEnvelope(
      (page as unknown as TransferRow[]).map(transferResponse),
      { limit, has_more, next_after },
    ),
    200,
    requestId,
  );
}

export async function getTransfer(
  transferId: string,
  db: SupabaseClient,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const { data, error } = await scopeToPartner(
    db.schema("core").from("transfer")
      .select(TRANSFER_COLS)
      .eq("id", transferId),
    ctx,
  ).maybeSingle();

  if (error) return internalErrorResponse(requestId, error);
  if (!data) return notFoundResponse(requestId, "transfer", transferId);

  return jsonResponse(transferResponse(data as TransferRow), 200, requestId);
}
