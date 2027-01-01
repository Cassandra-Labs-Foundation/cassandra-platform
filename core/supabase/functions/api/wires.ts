import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type AccountRow } from "./accounts.ts";
import { attachControlResults, type GateResource, recordMovementArtifacts, refuseForFunds, runGate } from "./transfers.ts";
import {
  type BlnkConfig, blnkConfigFromEnv,
  BlnkError, blnkReference, type BlnkTransaction, holdOutcome,
  customerLedgerId, getBalance, getTransaction, getTransactionByReference, searchTransactions,
  insufficientFunds, lookupReference, recordOnce, recordTransaction, settleHold,
} from "../_shared/blnk.ts";
import {
  apiError,
  bankErrorResponse,
  claimIdempotency,
  internalErrorResponse,
  isNonEmptyString,
  isUuid,
  jsonResponse, serviceUnavailableResponse,
  notFoundResponse,
  pageEnvelope,
  paginate,
  parseJsonBody,
  parsePageParams,
  sha256Hex,
  storeIdempotencyResponse,
  validationError,
  type ValidationErrorItem,
  idempotencyInProgressResponse,
} from "./lib.ts";
import {
  administratorRequired, callbackRequired, clientWireRecord, ownsWireAccount, payeeNameProblem, personalPayments, personNames,
  releaseRefusal, releaseRefused, screeningMissing, screenWire,
} from "./wire_callback.ts";
import { finishRelease, fundingState, releaseWire, reserveWire, undoWire, wireCapacity, wirePayer, wireReservation } from "./wire_funding.ts";
import {
  claimRelease, type Closer, closerOf, closeWire, closing, customerWords, payRelease, recordCanceled, recordRelease,
  RELEASE_COLS, releaseOutcome, type ReleaseRow, settlePartRelease, voidRefused,
} from "./wire_release.ts";
import { DUAL_CONTROL_STATUSES, openApproval, wireDualControl } from "./eps.ts";
import { provenanceFor } from "./bsa.ts";
import { examWirePage } from "./exam_requests.ts";
import { startRetentionFor } from "./retention.ts";
import { type PartnerContext } from "./auth.ts";
import { MONEY_MOVEMENT } from "./gate_rules.gen.ts";

// Outbound wires leave the customer balance for the Fed settlement rail. Blnk
// auto-creates `@`-prefixed external balances on first reference, so there is
// nothing to provision here (integration plan §3).
const FEDWIRE_BALANCE = "@FedWire";

// core.account carries no currency column; the demo slice is USD-only, matching
// accounts.ts / transfers.ts.
const CURRENCY = "USD";

// This core is domestic-only (Fedwire). An international beneficiary is refused
// at the edge rather than held and failed downstream: placing an inflight hold
// for a wire that can never be sent strands the customer's funds until someone
// notices. Detected by the markers an international instruction actually
// carries — a SWIFT/BIC routing code, or a non-US beneficiary country.
function internationalMarker(beneficiary: Record<string, unknown>): string | null {
  if (isNonEmptyString(beneficiary.swift_code)) return "beneficiary.swift_code";
  if (isNonEmptyString(beneficiary.bic)) return "beneficiary.bic";
  const country = beneficiary.country;
  if (isNonEmptyString(country) && country.trim().toUpperCase() !== "US") {
    return `beneficiary.country=${country}`;
  }
  return null;
}

const WIRE_RESOURCE = (id: string): GateResource => ({
  table: "wire_transfer",
  type: "wire_transfer",
  id,
  label: "outbound wire",
  rejectedStatus: "rejected",
  // Either a single-wire or cumulative excess waits for review.
  heldStatus: "in_review",
});

export interface WireRow {
  id: string;
  amount: number;
  status: string;
  beneficiary: unknown;
  purpose: string | null;
  imad: string | null;
  originator?: { account_id?: string } | null;
  return_reason?: string | null;
  customer_reason?: string | null;
  closer?: Closer | null;
  limit_cents?: number | null;
  business_prior_cents?: number | null;
  prepared_by_person?: string | null;
  payee_check?: string | null;
  beneficiary_screening?: { result?: string } | null;
  hold_reason?: string | null;
  blnk_transaction_id: string | null;
  blnk_reference: string | null;
  created_at: string;
}

/**
 * Dedicated bank and operations staff. The shared demo credential also
 * authenticates as operations, and anyone looking at the public console uses it.
 */
const isStaff = (ctx: PartnerContext) =>
  !ctx.client && ctx.tokenId !== "tok_demo_bootstrap" && (ctx.actorType === "cu_admin" || ctx.actorType === "pynthia_ops");

/** What every wire answer reads to say who stopped it and why. */
const CLOSING_COLS = "return_reason, customer_reason, closer";

/**
 * The bank's and operations' own words are for their staff. Everyone else gets
 * only what a partner or client wrote. A client does not get the partner's
 * words about a cancel either. Every wire answer is built here, so none can
 * skip this, and a row read without these columns shows no reason.
 */
function stopped(row: WireRow, ctx: PartnerContext) {
  const ended = ["canceled", "rejected"].includes(row.status);
  const partnerCancel = ctx.client && row.status === "canceled" && row.closer?.party !== "client";
  return {
    return_reason: (isStaff(ctx) ? row.return_reason : partnerCancel ? null : row.customer_reason) ?? null,
    closed_by_party: ended ? row.closer?.party ?? null : null,
  };
}

function wireResponse(
  row: WireRow,
  ctx: PartnerContext,
  controlResults?: { control_id: string; decision: string }[],
): Record<string, unknown> {
  return {
    id: row.id,
    status: row.status,
    amount_cents: row.amount,
    beneficiary: row.beneficiary,
    purpose: row.purpose,
    imad: row.imad,
    ...stopped(row, ctx),
    blnk_transaction_id: row.blnk_transaction_id,
    control_results: controlResults ?? [],
    created_at: row.created_at,
  };
}

/**
 * POST /payments/wire/prepare
 *
 * Phase 1 of the two-phase wire. Creates the `core.wire_transfer` row and an
 * *inflight* Blnk transaction, which holds the funds in the customer's
 * `inflight_debit_balance` without moving them. Money only actually moves on
 * confirm — this is what satisfies the dual-control requirement (integration
 * plan §4): the funds cannot leave until a second call commits them.
 */
export async function postWirePrepare(
  req: Request,
  db: SupabaseClient,
  cfg: BlnkConfig,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const idempotencyKey = req.headers.get("Idempotency-Key");
  if (!idempotencyKey) {
    return apiError(400, "idempotency_key_required", requestId, {
      title: "Idempotency Key Required",
      detail: "POST /payments/wire/prepare requires an Idempotency-Key header",
    });
  }

  const body = await parseJsonBody(req);
  if (body === null || typeof body !== "object") {
    return validationError(requestId, [
      { type: "invalid_value", field: "body", message: "must be a JSON object" },
    ]);
  }
  const b = body as Record<string, unknown>;
  const sourceAccountId = b.source_account_id;
  const amountCents = b.amount_cents;
  const beneficiary = b.beneficiary;
  const purpose = b.purpose;

  const errors: ValidationErrorItem[] = [];
  if (!isNonEmptyString(sourceAccountId)) {
    errors.push({ type: "missing_field", field: "source_account_id", message: "is required" });
  }
  if (typeof amountCents !== "number" || !Number.isSafeInteger(amountCents) || amountCents <= 0) {
    errors.push({
      type: "invalid_value",
      field: "amount_cents",
      message: "must be a positive integer number of cents",
    });
  }
  if (beneficiary === null || typeof beneficiary !== "object" || Array.isArray(beneficiary)) {
    errors.push({ type: "invalid_value", field: "beneficiary", message: "must be an object" });
  } else {
    // Every wire's payee is screened, so every wire names one. Refused here,
    // before a key is claimed or a row exists.
    const problem = payeeNameProblem((beneficiary as Record<string, unknown>).name);
    if (problem) errors.push({ type: problem.type, field: "beneficiary.name", message: problem.message });
  }
  if (purpose !== undefined && typeof purpose !== "string") {
    errors.push({ type: "invalid_value", field: "purpose", message: "must be a string" });
  }
  if (errors.length) return validationError(requestId, errors);

  const amount = amountCents as number;
  const sourceId = sourceAccountId as string;
  const purposeText = typeof purpose === "string" ? purpose : null;

  // Refuse before the idempotency claim: an unsendable wire should not consume
  // a key or create a row.
  const marker = internationalMarker(beneficiary as Record<string, unknown>);
  if (marker) {
    return apiError(422, "international_wire_not_supported", requestId, {
      title: "International Wire Not Supported",
      detail: `this core sends domestic (Fedwire) wires only; saw ${marker}`,
    });
  }

  // Check before claiming a key or replaying a response. Staff can read
  // historical account references without authority to spend from them.
  const { data: account, error: acctErr } = await db.schema("core").from("account")
    .select("id, entity_id, account_type, balance, blnk_ledger_id, blnk_balance_id, balance_synced_at, lock_type, status, created_at")
    .eq("id", sourceId).eq("partner_id", ctx.ownerPartnerId).maybeSingle();
  if (acctErr) return internalErrorResponse(requestId, acctErr);
  if (!account || ctx.client && account.entity_id !== ctx.client.entity_id) {
    return notFoundResponse(requestId, "account", sourceId);
  }
  try {
    const refused = await administratorRequired(db, requestId, ctx, sourceId, await personalPayments(db, account.entity_id));
    if (refused) return refused;
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  // A person keeps one keyspace across sign-ins, so a retry after the short
  // session ends cannot prepare the same wire twice.
  const keyspace = ctx.client
    ? `client:${ctx.client.entity_id}:${ctx.client.person_entity_id}` : ctx.idempotencyScope;

  const requestHash = await sha256Hex(
    JSON.stringify({
      source_account_id: sourceId,
      amount_cents: amount,
      beneficiary,
      purpose: purposeText,
    }),
  );

  const freshWireId = crypto.randomUUID();
  const claim = await claimIdempotency(
    db, keyspace,
    idempotencyKey,
    requestHash,
    freshWireId,
    "POST /payments/wire/prepare",
  );

  if (claim.kind === "replay") {
    const saved = claim.responseBody as { id?: string; resource_id?: string };
    let id = saved?.id ?? saved?.resource_id;
    // Screening refusals can omit the resource ID. Resolve the original
    // instruction from the same claim before replaying those errors.
    if (!id) {
      const original = await db.schema("core").from("idempotency_keys").select("blnk_reference")
        .eq("partner_id", keyspace).eq("idempotency_key", idempotencyKey)
        .eq("endpoint", "POST /payments/wire/prepare").single();
      if (original.error) return internalErrorResponse(requestId, original.error);
      id = original.data.blnk_reference;
    }
    if (!id || !isUuid(id)) return internalErrorResponse(requestId, "missing wire response reference");
    const current = await db.schema("core").from("wire_transfer").select("id")
      .eq("id", id).eq("partner_id", ctx.ownerPartnerId).eq("originator->>account_id", sourceId).maybeSingle();
    if (current.error) return internalErrorResponse(requestId, current.error);
    if (!current.data) return notFoundResponse(requestId, "wire_transfer", id);
    return jsonResponse(claim.responseBody, claim.responseStatus, requestId, {
      "Idempotent-Replayed": "true",
    });
  }
  if (claim.kind === "in_progress") return idempotencyInProgressResponse(requestId);
  if (claim.kind === "conflict") {
    return apiError(409, "idempotency_key_reused", requestId, {
      title: "Idempotency Key Reused",
      detail: "Idempotency-Key was used with a different request body",
    });
  }

  // A resumed claim reuses the id from the interrupted attempt so the Blnk
  // `reference` stays stable and we cannot double-hold the same funds.
  const wireId = claim.kind === "resume" ? claim.transferId : freshWireId;

  if (!account.blnk_balance_id) {
    return apiError(409, "account_not_provisioned", requestId, {
      title: "Account Not Provisioned",
      detail: "source account has no Blnk balance yet",
    });
  }

  // The insert reserves volume under the business lock and returns the
  // approved limit and prior volume. Never replace a live row on retry.
  const table = () => db.schema("core").from("wire_transfer");
  const columns = "id, status, created_by, prepared_by_person, limit_cents, business_prior_cents, hold_reason, beneficiary_screening, " +
    "blnk_reference, closer";
  const { data: inserted, error: insErr } = await table().upsert({
    id: wireId,
    // The reservation trigger replaces the default account policy with
    // the business snapshot, including zero prior volume, when applicable.
    business_prior_cents: null,
    limit_cents: MONEY_MOVEMENT.limits.daily_outbound_limit,
    amount,
    // records whose money is leaving: needed for audit and for the per-account
    // daily velocity aggregate, which spans rails.
    originator: { account_id: sourceId },
    beneficiary,
    purpose: purposeText,
    status: "pending_approval",
    partner_id: ctx.ownerPartnerId,
    // EPS-06: wire dual control is REQUIRED, unconditionally. Recorded on the
    // row at creation so a wire can never reach `completed` without it — see
    // ck_wire_dual_control_before_complete.
    dual_control_status: "required",
    created_by: ctx.tokenId,
  }, { onConflict: "id", ignoreDuplicates: true }).select(columns).maybeSingle();
  if (insErr?.code === "P4003") return apiError(403, insErr.message, requestId);
  if (insErr) return internalErrorResponse(requestId, insErr);
  let snapshot = inserted as unknown as PreparedRow | null;
  let own: BlnkTransaction | null = null;
  if (!snapshot) {
    const saved = await table().select(columns).eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).maybeSingle();
    if (saved.error) return internalErrorResponse(requestId, saved.error);
    if (!saved.data) return notFoundResponse(requestId, "wire_transfer", wireId);
    snapshot = saved.data as unknown as PreparedRow;
    const same = ctx.client
      ? snapshot.prepared_by_person === ctx.client.person_entity_id : snapshot.created_by === ctx.tokenId;
    if (!same || snapshot.status !== "pending_approval" || snapshot.hold_reason) {
      return apiError(409, "wire_already_prepared", requestId, {
        detail: "The original instruction is already recorded. Read the wire to see its current status.",
        resourceId: wireId,
      });
    }
    if (snapshot.closer) return wireClosing(requestId, wireId);
    try {
      own = await heldEarlier(db, cfg, { id: wireId, amount, blnk_reference: snapshot.blnk_reference }, account.blnk_balance_id);
    } catch (err) {
      console.error(`[${requestId}] earlier hold of ${wireId}: ${err instanceof Error ? err.message : String(err)}`);
      return serviceUnavailableResponse(requestId, UNCONFIRMED);
    }
  }
  const business = snapshot.business_prior_cents !== null;
  if (business && (!Number.isSafeInteger(snapshot.limit_cents) || snapshot.limit_cents! <= 0 ||
    !Number.isSafeInteger(snapshot.business_prior_cents) || snapshot.business_prior_cents! < 0)) {
    return internalErrorResponse(requestId, "Invalid business wire limit snapshot");
  }

  // Every wire's payee is compared with Treasury's names before the gate runs
  // or anything is held. The profile only decides which payee details it takes.
  if (screeningMissing(snapshot)) {
    // A hold without a screening belongs to a wire interrupted before every
    // payee was screened. Rejecting it here would strand that hold.
    if (own) return releaseRefused("screening_required", requestId, wireId, "approval");
    const refused = await screenWire(
      db, wireId, beneficiary as Record<string, unknown>, business || !!snapshot.prepared_by_person, requestId,
    );
    if (refused) {
      if (refused.status !== 500) {
        await storeIdempotencyResponse(db, keyspace, idempotencyKey, refused.status, await refused.clone().json());
      }
      return refused;
    }
  }

  // Compliance gate runs BEFORE any money is held. A wire is a money-movement
  // path like any other: CTR reporting, NSF and the velocity cap all apply, and
  // a rail that skips them would let a large wire settle with no BSA alert.
  // A wire has no destination account row (funds leave for @FedWire), hence null.
  // An earlier request passed it and then got the hold, so its retry only
  // finishes the record. Asking again would count that hold against itself.
  let gate;
  try {
    gate = own ? await gatePassed(db, wireId) : await runGate(db, cfg, WIRE_RESOURCE(wireId), account as AccountRow, null, amount, ctx, {
      reviewable: true,
      placedFunds: await placedFunds(db, wireId),
      wireLimit: business ? snapshot.limit_cents! : undefined,
      businessPrior: snapshot.business_prior_cents ?? undefined,
    });
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  if (gate.blocked && gate.held) {
    // Over a limit: parked for a limit exception. Nothing is held in
    // the ledger and no approval record opens yet; both happen if the bank
    // approves (postWireLimitExceptionDecision). The record exists from now,
    // so its retention clock starts now.
    const { error: evidenceError } = await db.schema("core").from("event").insert({
      id: `evt_${wireId}_held`, code: "wire_transfer.held", resource_type: "wire_transfer",
      resource_id: `wire_transfer:${wireId}`, provenance: provenanceFor("core", ctx),
      payload: {
        amount_cents: amount, reason: gate.holdReason,
        limit_cents: snapshot.limit_cents ?? MONEY_MOVEMENT.limits.daily_outbound_limit,
        created_by: ctx.tokenId,
      },
    });
    if (evidenceError) return internalErrorResponse(requestId, evidenceError);
    try {
      await startRetentionFor(db, "wire_transfer", wireId, new Date(), "core", ctx);
    } catch (e) {
      console.error(`wire retention clock failed for ${wireId}: ${e}`);
    }
    const { data: held, error: heldErr } = await db.schema("core").from("wire_transfer")
      .select("id, amount, status, beneficiary, purpose, imad, dual_control_status, created_by, blnk_transaction_id, blnk_reference, created_at")
      .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).single();
    if (heldErr) return internalErrorResponse(requestId, heldErr);
    const heldBody = {
      ...wireResponse(held as WireRow, ctx, [{ control_id: "CG-VEL-01", decision: "hold" }]),
      review: { reason: gate.holdReason, detail: gate.body.detail },
    };
    await storeIdempotencyResponse(db, keyspace, idempotencyKey, 201, heldBody);
    return jsonResponse(heldBody, 201, requestId);
  }
  if (gate.blocked) {
    await storeIdempotencyResponse(db, keyspace, idempotencyKey, gate.status, gate.body);
    return jsonResponse(gate.body, gate.status, requestId);
  }

  const submitted = await submitWire(db, cfg, wireId, account as AccountRow, amount, purposeText, ctx, requestId, own);
  if (submitted instanceof Response) {
    // 409 and 422 closed the wire with nothing held, so they are the answer
    // to this key. Anything else can be retried and is not saved.
    if (submitted.status === 409 || submitted.status === 422) {
      await storeIdempotencyResponse(db, keyspace, idempotencyKey, submitted.status, await submitted.clone().json());
    }
    return submitted;
  }

  // BSA-21: wire transfer records retain 5 years from when the record was made.
  try {
    await startRetentionFor(db, "wire_transfer", wireId, new Date(), "core", ctx);
  } catch (e) {
    console.error(`wire retention clock failed for ${wireId}: ${e}`);
  }

  const responseBody = wireResponse(submitted, ctx, gate.controlResults);
  await storeIdempotencyResponse(db, keyspace, idempotencyKey, 201, responseBody);
  return jsonResponse(responseBody, 201, requestId);
}

/** Best-effort deterministic wire event, like the other wire evidence writes. */
async function emitWireEvent(
  db: SupabaseClient,
  wireId: string,
  suffix: string,
  code: string,
  payload: Record<string, unknown>,
  ctx: PartnerContext,
): Promise<void> {
  try {
    const { error } = await db.schema("core").from("event").upsert({
      id: `evt_${wireId}_${suffix}`,
      code,
      resource_type: "wire_transfer",
      resource_id: `wire_transfer:${wireId}`,
      payload,
      provenance: provenanceFor("core", ctx),
    }, { onConflict: "id", ignoreDuplicates: true });
    if (error) console.error(`${code} event failed for ${wireId}: ${error.message}`);
  } catch (evtErr) {
    console.error(`${code} event failed for ${wireId}: ${evtErr}`);
  }
}

interface PreparedRow {
  id: string;
  status: string;
  created_by: string | null;
  prepared_by_person: string | null;
  limit_cents: number | null;
  business_prior_cents: number | null;
  hold_reason: string | null;
  beneficiary_screening: { result?: string } | null;
  blnk_reference: string | null;
  closer: Closer | null;
}

const UNCONFIRMED = "The ledger did not confirm. Send the same request again after a minute, or cancel the wire.";

const wireClosing = (requestId: string, wireId: string) =>
  apiError(409, "wire_closing", requestId, {
    title: "Wire Closing", resourceId: wireId,
    detail: "This wire is being canceled or declined. Repeat the cancel to finish it.",
  });

/** The wire's own hold on operating. Its reference is fixed by the wire, so the ledger takes it once. */
const operatingHold = (wireId: string, amount: number, source: string, description: string) => ({
  coreResource: { table: "wire_transfer", id: wireId }, amountCents: amount, currency: CURRENCY,
  source, destination: FEDWIRE_BALANCE, description, inflight: true,
});

/**
 * Take the wire's own hold, or find the one it already has. Null when the
 * ledger refused it for lack of funds and has nothing under its reference.
 * Throws while the ledger cannot say.
 */
async function takeHold(cfg: BlnkConfig, wireId: string, amount: number, source: string, description: string): Promise<BlnkTransaction | null> {
  try {
    return await recordOnce(cfg, operatingHold(wireId, amount, source, description));
  } catch (err) {
    if (!insufficientFunds(err)) throw err;
    return await lookupReference(cfg, blnkReference({ table: "wire_transfer", id: wireId }));
  }
}

/**
 * The hold an earlier request for this wire already took from operating, when
 * its answer or its record was lost. Null when there is none. Throws while the
 * ledger cannot say, so that nothing more is set aside meanwhile.
 *
 * `blnk_reference` on the wire says a hold was asked for. That request may
 * still be on its way, so the same reference is asked for again: the ledger
 * returns the first one or takes this one, and never both. A refusal for lack
 * of funds proves that nothing is held, and then the wire starts over.
 */
async function heldEarlier(
  db: SupabaseClient, cfg: BlnkConfig, wire: { id: string; amount: number; blnk_reference?: string | null }, source: string,
): Promise<BlnkTransaction | null> {
  const reference = blnkReference({ table: "wire_transfer", id: wire.id });
  if (await fundingState(db, wire.id)) return null;
  let hold: BlnkTransaction | null;
  if (wire.blnk_reference) {
    hold = await takeHold(cfg, wire.id, wire.amount, source, "outbound wire");
    if (!hold) await forgetHold(db, wire.id);
  } else hold = await lookupReference(cfg, reference);
  if (!hold) return null;
  if (hold.status !== "INFLIGHT" || hold.source !== source || Number(hold.precise_amount) !== wire.amount ||
    await holdOutcome(cfg, hold.transaction_id, reference)) {
    throw new Error(`ledger hold ${hold.transaction_id} is not open for this wire`);
  }
  return hold;
}

/** The ledger refused the hold, so none is outstanding. */
async function forgetHold(db: SupabaseClient, wireId: string): Promise<void> {
  const { error } = await db.schema("core").from("wire_transfer").update({ blnk_reference: null, blnk_transaction_id: null })
    .eq("id", wireId).eq("status", "pending_approval");
  if (error) throw new Error(`hold record: ${error.message}`);
}

/** The gate's answer for a wire that had already passed it. */
async function gatePassed(db: SupabaseClient, wireId: string) {
  const [row] = await attachControlResults(db, [{ id: wireId } as { id: string; control_results?: { control_id: string; decision: string }[] }]);
  return { blocked: false as const, controlResults: row.control_results ?? [] };
}

/**
 * The second half of prepare, once the gate has let the wire through: hold the
 * funds inflight in Blnk, mark the row submitted, and open the maker-checker
 * record. Shared by prepare and by a bank-approved limit exception, so a held
 * wire re-enters exactly the path an under-limit wire takes.
 */
async function placedFunds(db: SupabaseClient, wireId: string): Promise<number> {
  const capacity = await wireCapacity(db, wireId);
  return capacity ? capacity.placed_cents + capacity.own_cents : 0;
}

/**
 * Fund the wire from placements when operating cannot give it above the
 * signed target. True when the money is set aside and the wire is submitted,
 * false when it draws on operating as usual.
 */
async function fundFromPlacements(
  db: SupabaseClient, cfg: BlnkConfig, wireId: string, account: AccountRow, amount: number, ctx: PartnerContext, requestId: string,
): Promise<boolean | Response> {
  let reserved;
  try {
    reserved = await reserveWire(db, cfg, wireId, account.blnk_balance_id!);
    if (reserved.outcome === "insufficient") {
      const refused = await refuseForFunds(db, WIRE_RESOURCE(wireId), account.id, amount, reserved.available, ctx);
      return jsonResponse(refused.body, refused.status, requestId);
    }
    if (reserved.outcome === "restricted" || reserved.outcome === "changed") {
      // Nothing was planned, or everything held was given back.
      const { error } = await db.schema("core").from("wire_transfer").update({ status: "rejected" })
        .eq("id", wireId).eq("status", "pending_approval");
      if (error) return internalErrorResponse(requestId, error);
      return reserved.outcome === "restricted"
        ? apiError(409, "account_restricted", requestId, { resourceId: wireId, detail: "The account can no longer move money. Nothing is held." })
        : apiError(409, "wire_funding_changed", requestId, {
          resourceId: wireId, detail: "The operating balance changed while the money was being set aside. Nothing is held. Prepare the wire again.",
        });
    }
  } catch (err) {
    console.error(`[${requestId}] wire reservation ${wireId}: ${err instanceof Error ? err.message : String(err)}`);
    return serviceUnavailableResponse(requestId, "The ledger did not confirm. Send the same request again after a minute, or cancel the wire.");
  }
  if (reserved.outcome === "busy") {
    return serviceUnavailableResponse(requestId, "Another request is setting money aside for this account. Try again shortly.");
  }
  return reserved.outcome === "held";
}

async function submitWire(
  db: SupabaseClient,
  cfg: BlnkConfig,
  wireId: string,
  account: AccountRow,
  amount: number,
  purposeText: string | null,
  ctx: PartnerContext,
  requestId: string,
  own: BlnkTransaction | null = null,
): Promise<WireRow | Response> {
  const funded = own ? false : await fundFromPlacements(db, cfg, wireId, account, amount, ctx, requestId);
  if (funded instanceof Response) return funded;
  const columns = "id, amount, status, beneficiary, purpose, imad, dual_control_status, created_by, blnk_transaction_id, blnk_reference, created_at";
  const table = () => db.schema("core").from("wire_transfer");
  let saved;
  if (funded) {
    // Its own ledger transaction is posted on release. Until then the holds
    // in wire_reservation carry the money.
    saved = await table().select(columns).eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).single();
  } else {
    // The reference is saved before the ledger is asked. If the answer is lost,
    // it tells the next request to look for this hold first.
    const reference = blnkReference({ table: "wire_transfer", id: wireId });
    const change = (patch: Record<string, unknown>) => table().update(patch)
      .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).eq("status", "pending_approval").is("closer", null);
    if (!own) {
      const marked = await change({ blnk_reference: reference, synced_at: new Date().toISOString() }).select("id").maybeSingle();
      if (marked.error) return internalErrorResponse(requestId, marked.error);
      if (!marked.data) return wireClosing(requestId, wireId);
      try {
        own = await takeHold(cfg, wireId, amount, account.blnk_balance_id!, purposeText ?? "outbound wire");
        if (own && (own.status !== "INFLIGHT" || own.source !== account.blnk_balance_id || Number(own.precise_amount) !== amount)) {
          throw new Error(`ledger hold ${own.transaction_id} is ${own.status}`);
        }
        if (!own) await forgetHold(db, wireId);
      } catch (err) {
        console.error(`[${requestId}] hold of ${wireId}: ${err instanceof Error ? err.message : String(err)}`);
        return serviceUnavailableResponse(requestId, UNCONFIRMED);
      }
      // The row stays in pending_approval. Neither answer is stored against
      // the idempotency claim, so the caller can safely retry the same key.
      if (!own) return bankErrorResponse(requestId);
    }
    saved = await change({
      status: "submitted",
      blnk_transaction_id: own.transaction_id,
      blnk_reference: reference,
      synced_at: new Date().toISOString(),
    }).select(columns).maybeSingle();
    // Whoever is closing the wire voids this hold before they finish.
    if (!saved.error && !saved.data) return wireClosing(requestId, wireId);
  }
  const { data: updated, error: updErr } = saved;
  if (updErr) return internalErrorResponse(requestId, updErr);

  // The maker-checker record. Opened here rather than at confirm so the
  // originator is captured at the moment they originated, not inferred later.
  // For a wire released by a limit exception the originator is still whoever
  // prepared it (created_by), not the bank officer who decided the exception.
  const createdBy = String((updated as Record<string, unknown>).created_by ?? ctx.tokenId);
  try {
    await openApproval(db, {
      resourceType: "wire_transfer",
      resourceId: wireId,
      createdBy,
      decision: wireDualControl(),
      ctx,
    });
  } catch (apprErr) {
    console.error(`wire approval record failed for ${wireId}: ${apprErr}`);
  }

  // EPS-06's second declared trigger, same reasoning as ach_transfer.created.
  await emitWireEvent(db, wireId, "submitted", "wire_transfer.submitted", {
    amount_cents: amount,
    dual_control_status: "required",
    created_by: createdBy,
  }, ctx);

  return updated as WireRow;
}

/**
 * POST /payments/wire/{id}/confirm — commit the inflight hold. Blnk permits a
 * partial commit (up to the held amount), so an optional `amount_cents` lets a
 * wire settle for less than it was prepared for.
 */
export async function postWireConfirm(
  req: Request,
  wireId: string,
  db: SupabaseClient,
  cfg: BlnkConfig,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  return await resolveInflight(req, wireId, db, cfg, requestId, ctx, "confirm");
}

/**
 * POST /payments/wire/{id}/cancel — void the hold and release the funds.
 *
 * For the bank it also ends two states nobody else can leave: a release from
 * placements that stopped part way (a reason is required, and nobody is paid),
 * and an approved limit exception that was never submitted.
 */
export async function postWireCancel(
  req: Request,
  wireId: string,
  db: SupabaseClient,
  cfg: BlnkConfig,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req).catch(() => null);
  const reason = body && typeof body === "object" ? (body as Record<string, unknown>).reason : undefined;
  if (reason !== undefined && (!isNonEmptyString(reason) || !reason.trim() || reason.length > 500)) {
    return validationError(requestId, [{ type: "invalid_value", field: "reason", message: "must be 1 to 500 characters" }]);
  }
  return await resolveInflight(req, wireId, db, cfg, requestId, ctx, "cancel", reason);
}

async function resolveInflight(
  req: Request,
  wireId: string,
  db: SupabaseClient,
  cfg: BlnkConfig,
  requestId: string,
  ctx: PartnerContext,
  action: "confirm" | "cancel",
  reason?: string,
): Promise<Response> {
  const { data: wire, error: selErr } = await db.schema("core").from("wire_transfer")
    // dual_control_status is load-bearing: the EPS-06 check below reads it,
    // and PostgREST returns only listed columns. Omitting it made the check
    // read undefined — an unconfirmable wire, approved or not. The fake
    // returns whole rows regardless of select list, so only live traffic
    // could catch this.
    .select(`id, amount, status, beneficiary, purpose, imad, originator, dual_control_status, business_prior_cents, prepared_by_person, payee_check, beneficiary_screening, hold_reason, blnk_transaction_id, blnk_reference, created_at, ${CLOSING_COLS}, ${RELEASE_COLS}`)
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).maybeSingle();
  if (selErr) return internalErrorResponse(requestId, selErr);
  if (!wire) return notFoundResponse(requestId, "wire_transfer", wireId);
  // Sending a wire a client prepared takes that business's administrator.
  // The partner and staff can still cancel it, which only releases the hold,
  // and finish the record of a wire the ledger has already sent.
  let refused: Response | null = null;
  if (ctx.client || action === "confirm" && wire.prepared_by_person) {
    const accountId = String((wire.originator as { account_id?: string } | null)?.account_id ?? "");
    try {
      if (ctx.client && !await ownsWireAccount(db, ctx, accountId)) {
        return notFoundResponse(requestId, "wire_transfer", wireId);
      }
    } catch (err) {
      return internalErrorResponse(requestId, err);
    }
    refused = await administratorRequired(db, requestId, ctx, accountId, true);
    if (refused && (ctx.client || !wire.release_by || wire.status !== "submitted")) return refused;
  }

  let funding: string | null;
  try {
    funding = await fundingState(db, wire.id);
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  // Only a submitted (held) wire can be resolved. Re-confirming a completed
  // wire is a no-op replay rather than an error, so retries stay safe.
  if (wire.status === (action === "confirm" ? "completed" : "canceled")) {
    if (action === "confirm" && wire.release_amount_cents) {
      const asked = await confirmAmount(req, wire.amount, requestId);
      if (asked instanceof Response) return asked;
      if (asked !== null && asked !== wire.release_amount_cents) return otherAmount(requestId, wire.release_amount_cents);
    }
    return jsonResponse(wireResponse(wire as unknown as WireRow, ctx), 200, requestId, {
      "Idempotent-Replayed": "true",
    });
  }
  const bank = !ctx.client && ctx.actorType === "cu_admin";
  const unsubmitted = action === "cancel" && ["pending_approval", "in_review"].includes(wire.status);
  if (unsubmitted && bank) {
    try {
      const { approved, declined } = await limitDecision(db, wire.id);
      // A cancel also finishes a decline that stopped part way, as a decline.
      if (approved || declined) {
        return await closeUnsubmitted(db, cfg, wire, declined ? "rejected" : "canceled", reason, requestId, ctx);
      }
    } catch (err) {
      return internalErrorResponse(requestId, err);
    }
  }
  // Its prepare stopped part way. The ledger may have taken the hold, so it is
  // found and voided before the wire closes. A request with no hold asked for
  // yet can still be running, and is left alone until it must have ended.
  if (unsubmitted && !funding && wire.status === "pending_approval" && !wire.hold_reason &&
    (wire.blnk_reference || wire.closer || Date.parse(wire.created_at) < Date.now() - ATTEMPT_MS)) {
    return await closeUnsubmitted(db, cfg, wire, "canceled", reason, requestId, ctx);
  }
  // A wire whose money was only partly set aside can still be canceled.
  const partlyReserved = unsubmitted && funding !== null;
  if (wire.status !== "submitted" && !partlyReserved) {
    return apiError(409, "invalid_state", requestId, {
      title: "Invalid State",
      detail: `wire_transfer ${wireId} is ${wire.status}; only 'submitted' can be ${action}ed`,
    });
  }
  if (!wire.blnk_transaction_id && !funding) {
    return apiError(409, "not_held", requestId, {
      title: "Not Held",
      detail: "wire has no inflight Blnk transaction to resolve",
    });
  }

  // No claim means nothing was sent under one, so an approval that is missing
  // settles it without asking the ledger. A claimed wire is read first.
  if (action === "confirm" && !wire.release_by) {
    const missing = refused ?? approvalMissing(wire as unknown as WireRow, requestId);
    if (missing) return missing;
  }

  // An earlier release may have reached the ledger without its record.
  let outcome;
  try {
    outcome = await releaseOutcome(db, cfg, wire as ReleaseRow);
  } catch (err) {
    if (err instanceof BlnkError) return bankErrorResponse(requestId);
    return internalErrorResponse(requestId, err);
  }
  const paid = action === "confirm" && outcome.state === "paid";
  // Only the bank ends a release that started, so for it the ledger's answer
  // about the payout counts as it does for any wire.
  const interrupted = action === "cancel" && bank && funding === "releasing";
  if (!paid) {
    if (refused) return refused;
    // A wire paid from placements has its own lease and answers in resolveFunded.
    const wait = funding && !interrupted ? null : voidRefused(outcome, wire as ReleaseRow, requestId);
    if (wait) return wait;
    if (action === "confirm" && outcome.state === "voided") {
      return apiError(409, "not_held", requestId, { title: "Not Held", detail: "The hold was released. Cancel this wire." });
    }
  }

  if (action === "confirm" && !paid) {
    const missing = approvalMissing(wire as unknown as WireRow, requestId);
    if (missing) return missing;
  }

  // A partial confirm is TERMINAL — the wire settles for less, and the rest
  // of the hold is given back.
  let cents = paid ? outcome.cents : wire.amount as number;
  if (action === "confirm") {
    const asked = await confirmAmount(req, wire.amount, requestId);
    if (asked instanceof Response) return asked;
    if (asked !== null && funding && asked !== wire.amount) {
      return validationError(requestId, [{
        type: "invalid_value", field: "amount_cents", message: "a wire paid from program banks is sent whole",
      }]);
    }
    if (paid && asked !== null && asked !== cents) return otherAmount(requestId, cents);
    if (!paid && asked !== null) cents = asked;
  }

  if (interrupted && !reason) {
    return validationError(requestId, [{
      type: "invalid_value", field: "reason", message: "required to undo a release that already started: say why",
    }]);
  }
  if (funding) {
    return await resolveFunded(db, cfg, requestId, ctx, wire as WireRow & ReleaseRow, action, paid ? outcome.hold : null,
      { interrupted, reason });
  }

  try {
    if (action === "cancel") {
      // A cancel also finishes a decline whose money did not go back. The wire
      // stays rejected, and the answer says so.
      const declined = wire.closing_as === "rejected" && wire.dual_control_status === "rejected";
      const stop = await closeWire(db, cfg, wire as ReleaseRow, declined ? "rejected" : "canceled", requestId, ctx, outcome, reason);
      if (stop) return stop;
    } else {
      // The database takes the decision now, before any money moves. A payment
      // made before claims existed takes its claim here, for what was paid.
      const part = cents < wire.amount;
      const again = !paid && part && !!wire.release_by;
      if (again) {
        const stop = await settlePartRelease(cfg, wire as ReleaseRow, outcome.hold!, cents, requestId);
        if (stop) return stop;
      } else if (!paid || !wire.release_by) {
        const stop = await claimRelease(db, wire.id, cents, part && !paid, requestId, ctx);
        if (stop) return stop;
      }
      if (!paid && !again) {
        const stop = await payRelease(cfg, wire as ReleaseRow, outcome.hold!, cents, requestId);
        if (stop) return stop;
      }
      await recordRelease(db, cfg, wire as ReleaseRow, outcome.hold!, ctx);
    }
  } catch (err) {
    if (err instanceof BlnkError) return bankErrorResponse(requestId);
    return internalErrorResponse(requestId, err);
  }
  return await resolvedWire(db, wire.id, requestId, ctx);
}

/**
 * EPS-06. The prepare/confirm split was two CALLS, not two PEOPLE: anyone
 * holding a token could prepare and immediately confirm. A wire may only be
 * confirmed once a DIFFERENT actor has approved it. The release claim checks
 * this again in the database.
 */
function approvalMissing(wire: WireRow, requestId: string): Response | null {
  const stop = releaseRefusal(wire);
  if (stop) return releaseRefused(stop, requestId, wire.id, "sending");
  const dcs = (wire as unknown as Record<string, unknown>).dual_control_status;
  if (dcs === "rejected") {
    return apiError(409, "dual_control_rejected", requestId, {
      title: "Dual Control Rejected",
      detail: `wire ${wire.id} was rejected by its second approver and cannot be confirmed`,
    });
  }
  if (dcs !== "approved" && dcs !== "not_required") {
    return apiError(409, "dual_control_required", requestId, {
      title: "Dual Control Required",
      detail:
        `wire ${wire.id} needs a second approver before it can be confirmed ` +
        `(EPS-06); POST /payments/wire/${wire.id}/approve as a different actor`,
    });
  }
  return null;
}

/** The amount a confirm names, null when it names none, or the refusal. */
async function confirmAmount(req: Request, held: number, requestId: string): Promise<number | null | Response> {
  const body = await parseJsonBody(req).catch(() => null);
  const raw = body && typeof body === "object" ? (body as Record<string, unknown>).amount_cents : undefined;
  if (raw === undefined) return null;
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw <= 0 || raw > held) {
    return validationError(requestId, [{
      type: "invalid_value",
      field: "amount_cents",
      message: `must be a positive integer no greater than the held amount (${held})`,
    }]);
  }
  return raw;
}

const otherAmount = (requestId: string, sent: number) => apiError(409, "release_amount_is_final", requestId, {
  title: "Release Amount Is Final", detail: `This wire was already sent for ${sent} cents.`,
});

async function resolvedWire(db: SupabaseClient, id: string, requestId: string, ctx: PartnerContext): Promise<Response> {
  const { data, error } = await db.schema("core").from("wire_transfer")
    .select(`id, amount, status, beneficiary, purpose, imad, ${CLOSING_COLS}, dual_control_status, created_by, blnk_transaction_id, blnk_reference, created_at`)
    .eq("id", id).eq("partner_id", ctx.ownerPartnerId).single();
  if (error) return internalErrorResponse(requestId, error);
  return jsonResponse(wireResponse(data as unknown as WireRow, ctx), 200, requestId);
}

/** Cancel or send a wire whose money was set aside from placements. */
async function resolveFunded(
  db: SupabaseClient, cfg: BlnkConfig, requestId: string, ctx: PartnerContext, wire: WireRow & ReleaseRow, action: "confirm" | "cancel",
  paidHold: string | null, undo: { interrupted: boolean; reason?: string },
): Promise<Response> {
  const conflict = (type: string, detail: string) => apiError(409, type, requestId, { detail, resourceId: wire.id });
  try {
    if (action === "cancel") {
      const undone = await undoWire(db, cfg, wire.id, undo.interrupted ? "interrupted" : "canceled",
        { closer: closerOf(ctx), note: undo.reason });
      if (undone.outcome === "busy") return idempotencyInProgressResponse(requestId);
      if (undone.outcome === "paid") return voidRefused({ state: "paid", hold: null, cents: 0 }, wire, requestId)!;
      if (undone.outcome === "releasing") {
        return conflict("release_started", "The wire is being sent and can no longer be canceled. If sending it stopped part way, only the bank can undo it.");
      }
      if (undone.status !== "canceled") return conflict("invalid_state", `The wire is already ${undone.status}. Its money is released.`);
    } else if (paidHold) {
      await recordRelease(db, cfg, wire, paidHold, ctx, () => finishRelease(db, wire.id));
    } else {
      const released = await releaseWire(db, cfg, wire.id, ctx.client!.session_id, wire.purpose ?? "outbound wire");
      if (released.outcome === "denied") return apiError(403, "payment_access_refused", requestId);
      if (released.outcome === "busy") return idempotencyInProgressResponse(requestId);
      if (released.outcome === "unapproved") return conflict("dual_control_required", "A different approver must approve this wire first.");
      if (released.outcome === "restricted") {
        return conflict("account_restricted", "The account cannot move money now. Nothing is lost. Send the wire again once the restriction ends.");
      }
      if (released.outcome === "expired") {
        await undoWire(db, cfg, wire.id, "expired");
        return conflict("reservation_expired", "The money was set aside for too long and has been released. Prepare the wire again.");
      }
      if (released.outcome === "none" || released.outcome === "lost") return conflict("invalid_state", "The wire can no longer be sent.");
      if (released.outcome === "sent") {
        await recordRelease(db, cfg, wire, released.holdId, ctx, () => finishRelease(db, wire.id));
      }
    }
  } catch (err) {
    console.error(`[${requestId}] funded wire ${action} ${wire.id}: ${err instanceof Error ? err.message : String(err)}`);
    return serviceUnavailableResponse(requestId, "The ledger did not confirm. Send the same request again after a minute. Finished steps are kept.");
  }
  return await resolvedWire(db, wire.id, requestId, ctx);
}

/**
 * POST /payments/wire/{id}/reject — the network refused the wire (card 38).
 *
 * 'rejected' has been in the wire_transfer status CHECK since the core schema,
 * but the only way to reach it was a runGate block at prepare — i.e. WE refused
 * it. There was no path for the Fed or the beneficiary bank refusing a wire we
 * successfully submitted, which is the far more common rejection in practice
 * (bad beneficiary account, closed institution, OFAC hit downstream).
 *
 * Distinct from all three neighbouring transitions, and the distinctions are
 * load-bearing rather than cosmetic:
 *   cancel — we withdrew it            (submitted -> canceled)
 *   reject — the network refused it    (submitted -> rejected)
 *   return — it settled, then came back (completed -> returned, via reversal)
 * Reject and cancel both void the hold and move no money, so they are ledger
 * -identical; they stay separate states because "our decision" and "their
 * decision" answer different questions in a Reg J / UCC 4A dispute.
 */
export async function postWireReject(
  req: Request,
  wireId: string,
  db: SupabaseClient,
  cfg: BlnkConfig,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const cols =
    `id, amount, status, beneficiary, purpose, imad, originator, ${CLOSING_COLS}, blnk_transaction_id, blnk_reference, created_at`;
  const { data: wire, error: selErr } = await db.schema("core").from("wire_transfer")
    .select(`${cols}, ${RELEASE_COLS}`)
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).maybeSingle();
  if (selErr) return internalErrorResponse(requestId, selErr);
  if (!wire) return notFoundResponse(requestId, "wire_transfer", wireId);

  if (wire.status === "rejected") {
    return jsonResponse(wireResponse(wire as unknown as WireRow, ctx), 200, requestId, {
      "Idempotent-Replayed": "true",
    });
  }
  // Only an in-flight submission can be rejected. A completed wire that comes
  // back is a RETURN — it needs a compensating reversal, not a void, because
  // the funds already left.
  const body = await parseJsonBody(req).catch(() => null);
  const rawReason = body && typeof body === "object"
    ? (body as Record<string, unknown>).reason
    : undefined;
  const missingReason = () => validationError(requestId, [{
    type: "missing_field",
    field: "reason",
    message: "a rejection reason is required (e.g. beneficiary account closed)",
  }]);
  // The bank approved this wire over its limit, but it never got submitted.
  if (!ctx.client && ctx.actorType === "cu_admin" && ["pending_approval", "in_review"].includes(wire.status)) {
    try {
      const { approved, declined } = await limitDecision(db, wire.id);
      if (approved || declined) {
        if (!isNonEmptyString(rawReason)) return missingReason();
        const closed = await closeUnsubmitted(db, cfg, wire, "rejected", rawReason, requestId, ctx);
        if (closed.ok) {
          await emitWireEvent(db, wire.id, "rejected", "wire_transfer.rejected", {
            reason: rawReason, rejected_by: ctx.tokenId, closed_by_party: "bank", released_cents: 0,
          }, ctx);
        }
        return closed;
      }
    } catch (err) {
      return internalErrorResponse(requestId, err);
    }
  }
  if (wire.status !== "submitted") {
    return apiError(409, "invalid_state", requestId, {
      title: "Invalid State",
      detail:
        `wire_transfer ${wireId} is ${wire.status}; only a submitted wire can be rejected — ` +
        `a completed wire must be returned`,
    });
  }
  let funding: string | null;
  try {
    funding = await fundingState(db, wire.id);
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  if (!wire.blnk_transaction_id && !funding) {
    return apiError(409, "not_held", requestId, {
      title: "Not Held",
      detail: "wire has no inflight Blnk transaction to release",
    });
  }

  if (!isNonEmptyString(rawReason)) return missingReason();

  try {
    if (funding) {
      const undone = await undoWire(db, cfg, wire.id, "refused", { closer: closerOf(ctx), note: rawReason });
      if (undone.outcome !== "undone") {
        return apiError(409, "release_started", requestId, { detail: "The wire is changing. Read it again before rejecting it." });
      }
    } else {
      const row = wire as unknown as ReleaseRow;
      const stop = await closeWire(db, cfg, row, "rejected", requestId, ctx, await releaseOutcome(db, cfg, row), rawReason);
      if (stop) return stop;
    }
  } catch (err) {
    if (funding) return serviceUnavailableResponse(requestId, "The ledger did not confirm. Send the same request again after a minute.");
    if (err instanceof BlnkError) return bankErrorResponse(requestId);
    return internalErrorResponse(requestId, err);
  }

  // return_reason shares the column with the return trail; both are "why this
  // wire did not end up where it was sent". The first rejection's reason stays.
  const { data: updated, error: updErr } = await db.schema("core").from("wire_transfer").select(cols)
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).eq("status", "rejected").single<WireRow>();
  if (updErr) return internalErrorResponse(requestId, updErr);

  // No bookkeeping entry — the hold was voided, nothing moved. The event fires
  // because a rejection releases held funds and the originator's downstream
  // systems need to know the wire is dead rather than still in flight.
  try {
    await recordMovementArtifacts(db, {
      bkeId: `bke_${wireId}_rejected`,
      evtId: `evt_${wireId}_rejected`,
      code: "wire_transfer.rejected",
      resourceType: "wire_transfer",
      resourceId: wireId,
      amountCents: 0,
      accountId: (wire.originator as { account_id?: string } | null)?.account_id ?? null,
      payload: {
        reason: updated.return_reason ?? rawReason,
        customer_reason: updated.customer_reason ?? null,
        closed_by_party: updated.closer?.party ?? null,
        released_cents: wire.amount,
        blnk_transaction_id: wire.blnk_transaction_id,
      },
    });
  } catch (artErr) {
    console.error(`wire rejection artifacts failed for ${wireId}: ${artErr}`);
  }

  return jsonResponse(wireResponse(updated, ctx), 200, requestId);
}


// ------------------------------------------------------------- wire returns
//
// Card 37: "a return request resolves to RETURNED or COMPLETED with reasons."
// Two-step, matching the schema's state machine (`return_requested` sits
// between `completed` and `returned`): a completed wire cannot simply be
// voided — the funds already left for @FedWire — so requesting a return holds
// the claim open, and only an ACCEPTED resolution posts a compensating
// reversal (@FedWire -> the originating member balance, leg ":return"). A
// REJECTED resolution restores `completed` and keeps the reason trail. Both
// paths stay append-only: settled history is never mutated.

const RETURN_COLS =
  "id, amount, status, beneficiary, purpose, imad, originator, return_reason, customer_reason, closer, partner_id, return_settlement_id, blnk_transaction_id, blnk_reference, created_at";

// Staff can read across partners. A return, including a replay, must
// always belong to the owner resolved by authentication for this instance.
function returnWire(db: SupabaseClient, wireId: string, ctx: PartnerContext) {
  return db.schema("core").from("wire_transfer").select(RETURN_COLS)
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).maybeSingle();
}

/** POST /payments/wire/{id}/return — request the return of a completed wire. */
export async function postWireReturn(
  req: Request,
  wireId: string,
  db: SupabaseClient,
  _cfg: BlnkConfig,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req).catch(() => null);
  const reason = body && typeof body === "object"
    ? (body as Record<string, unknown>).reason
    : undefined;
  if (!isNonEmptyString(reason)) {
    return validationError(requestId, [{
      type: "missing_field",
      field: "reason",
      message: "a return reason is required (e.g. beneficiary fraud claim)",
    }]);
  }

  const { data: wire, error: selErr } = await returnWire(db, wireId, ctx);
  if (selErr) return internalErrorResponse(requestId, selErr);
  if (!wire) return notFoundResponse(requestId, "wire_transfer", wireId);

  if (wire.status === "return_requested") {
    return jsonResponse(wireResponse(wire as WireRow, ctx), 200, requestId, {
      "Idempotent-Replayed": "true",
    });
  }
  if (wire.status !== "completed") {
    return apiError(409, "invalid_state", requestId, {
      title: "Invalid State",
      detail:
        `wire_transfer ${wireId} is ${wire.status}; only a completed wire can be returned — a held wire should be canceled`,
    });
  }

  const { data: updated, error: updErr } = await db.schema("core").from("wire_transfer")
    .update({ status: "return_requested", return_reason: reason, customer_reason: customerWords(ctx, reason) })
    .eq("id", wire.id).eq("partner_id", ctx.ownerPartnerId).eq("status", "completed").is("return_settlement_id", null)
    .select(RETURN_COLS)
    .maybeSingle();
  if (updErr) return internalErrorResponse(requestId, updErr);
  if (!updated) return idempotencyInProgressResponse(requestId);

  return jsonResponse(wireResponse(updated as WireRow, ctx), 200, requestId);
}

/**
 * POST /payments/wire/{id}/return/resolve — settle the pending return claim.
 * `{outcome: "accepted"}` reverses the funds and lands `returned`;
 * `{outcome: "rejected", reason?}` restores `completed`, appending why.
 */
export async function postWireReturnResolve(
  req: Request,
  wireId: string,
  db: SupabaseClient,
  cfg: BlnkConfig,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req).catch(() => null);
  const rec = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const outcome = rec.outcome;
  if (outcome !== "accepted" && outcome !== "rejected") {
    return validationError(requestId, [{
      type: "invalid_value",
      field: "outcome",
      message: 'must be "accepted" or "rejected"',
    }]);
  }

  const { data: wire, error: selErr } = await returnWire(db, wireId, ctx);
  if (selErr) return internalErrorResponse(requestId, selErr);
  if (!wire) return notFoundResponse(requestId, "wire_transfer", wireId);

  if (wire.status === "returned") {
    return jsonResponse(wireResponse(wire as WireRow, ctx), 200, requestId, {
      "Idempotent-Replayed": "true",
    });
  }
  if (wire.status !== "return_requested") {
    return apiError(409, "invalid_state", requestId, {
      title: "Invalid State",
      detail: `wire_transfer ${wireId} is ${wire.status}; only 'return_requested' can be resolved`,
    });
  }

  if (outcome === "rejected") {
    const why = isNonEmptyString(rec.reason) ? rec.reason : "unspecified";
    const trail = `${wire.return_reason ?? "return requested"} | rejected: ${why}`;
    const { data: updated, error: updErr } = await db.schema("core").from("wire_transfer")
      .update({
        status: "completed", return_reason: trail,
        // The outcome is everyone's to know. The bank's words about it are not.
        customer_reason: `${wire.customer_reason ?? "return requested"} | rejected${customerWords(ctx, why) ? `: ${why}` : ""}`,
      })
      .eq("id", wire.id).eq("partner_id", ctx.ownerPartnerId).eq("status", "return_requested").is("return_settlement_id", null)
      .select(RETURN_COLS)
      .maybeSingle();
    if (updErr) return internalErrorResponse(requestId, updErr);
    if (!updated) return apiError(409, "invalid_state", requestId);
    return jsonResponse(wireResponse(updated as WireRow, ctx), 200, requestId);
  }

  // The URL can contain multiple spellings of a UUID. Only the canonical row
  // ID may key the original debit, reservation, return leg and audit records.
  const id = wire.id as string;
  const accountId = wire.originator?.account_id;
  if (!accountId) return apiError(409, "not_reversible", requestId);
  const core = db.schema("core");
  const [account, completion] = await Promise.all([
    core.from("account").select("blnk_balance_id").eq("id", accountId).eq("partner_id", ctx.ownerPartnerId).maybeSingle(),
    // Older confirmations copied the path casing. The UUID comes from the
    // row, and escaped separators are literal. Multiple matches fail closed.
    core.from("event").select("payload").ilike("id", `evt\\_${id}\\_completed`)
      .ilike("resource_id", id).eq("code", "wire_transfer.completed").maybeSingle(),
  ]);
  if (account.error || completion.error) return internalErrorResponse(requestId, account.error ?? completion.error);
  const member = account.data?.blnk_balance_id;
  const evidence = completion.data?.payload;
  const amount = evidence?.amount_cents;
  const pending = () => serviceUnavailableResponse(requestId, "Awaiting reconciliation of the settled wire.");
  if (!member || !evidence?.blnk_transaction_id || !Number.isSafeInteger(amount) ||
    amount <= 0 || amount > wire.amount || evidence.held_cents !== wire.amount) return pending();

  const resource = { table: "wire_transfer", id };
  const reference = `wire_transfer:${id}:return`;
  try {
    // The webhook may already have replaced the row's hold ID with a commit,
    // void or return. The completion event permanently identifies the hold.
    // A funded wire left from its own balance, but a return always credits
    // the customer's operating balance.
    const payer = await wirePayer(db, id) ?? member;
    const settlement = await settledWire(cfg, id, payer, wire.amount, amount, evidence.blnk_transaction_id);
    if (!settlement) return pending();
    if (wire.return_settlement_id === null) {
      // Only one decision can claim the pending request. From now on a crash
      // can resume acceptance, but a rejection cannot race the ledger write.
      const claim = await core.from("wire_transfer").update({ return_settlement_id: settlement.id })
        .eq("id", id).eq("partner_id", ctx.ownerPartnerId).eq("status", "return_requested").eq("return_reason", wire.return_reason)
        .is("return_settlement_id", null).select("id").maybeSingle();
      if (claim.error) return internalErrorResponse(requestId, claim.error);
      if (!claim.data) return idempotencyInProgressResponse(requestId);
    } else if (wire.return_settlement_id !== settlement.id) return pending();

    // On resumption an indexed transaction is a hint only. The unique
    // reference also protects a simultaneous post or a lagging search index.
    let leg = wire.return_settlement_id ? await getTransactionByReference(cfg, reference) : null;
    if (!leg) {
      const transfer = {
        coreResource: resource, leg: "return", amountCents: amount, currency: CURRENCY,
        source: settlement.clearing, destination: member, description: "wire return",
        metaData: { settlement_id: settlement.id },
      };
      try {
        leg = (await recordTransaction(cfg, transfer)).transaction;
      } catch (err) {
        // A definitive synchronous refusal records nothing. Only the demo
        // external clearing position can be negative, as for inbound receipts.
        // Never retry a timeout, duplicate, ambiguous result or member debit.
        const code = err instanceof BlnkError
          ? (err.body as { error_detail?: { code?: string } } | null)?.error_detail?.code : null;
        if (!(err instanceof BlnkError) || err.status !== 400 || code !== "TXN_INSUFFICIENT_FUNDS" ||
          ctx.evidenceProvenance !== "demo" ||
          Deno.env.get("SUPABASE_URL") !== "https://jynsipdvrgqdkeqrlzcv.supabase.co" ||
          cfg.apiUrl.replace(/\/$/, "") !== "https://pynthia-pynthia-test.deploy.blnkfinance.com") throw err;
        leg = (await recordTransaction(cfg, {
          ...transfer, allowOverdraft: true, metaData: { ...transfer.metaData, clearing_refusal: code },
        })).transaction;
      }
    }
    const credit = await getTransaction(cfg, leg.transaction_id);
    if (credit.status !== "APPLIED" || credit.reference !== reference || credit.source !== settlement.clearing ||
      credit.destination !== member || credit.currency !== CURRENCY || credit.precision !== 100 ||
      Number(credit.precise_amount) !== amount || credit.meta_data?.settlement_id !== settlement.id) return pending();

    // Both deterministic upserts must complete before replay can report success.
    await recordMovementArtifacts(db, {
      bkeId: `bke_${id}_returned`, evtId: `evt_${id}_returned`, code: "wire_transfer.returned",
      resourceType: "wire_transfer", resourceId: id, amountCents: amount, accountId,
      payload: {
        amount_cents: amount, reason: wire.return_reason, customer_reason: wire.customer_reason ?? null,
        blnk_transaction_id: credit.transaction_id,
      },
    });
    const updated = await core.from("wire_transfer").update({ status: "returned", synced_at: new Date().toISOString() })
      .eq("id", id).eq("partner_id", ctx.ownerPartnerId).eq("status", "return_requested").eq("return_settlement_id", settlement.id)
      .select(RETURN_COLS).maybeSingle();
    if (updated.error) return internalErrorResponse(requestId, updated.error);
    if (!updated.data) return idempotencyInProgressResponse(requestId);
    return jsonResponse(wireResponse(updated.data as WireRow, ctx), 200, requestId);
  } catch (err) {
    if (err instanceof BlnkError) {
      const code = (err.body as { error_detail?: { code?: string } } | null)?.error_detail?.code;
      console.error("Wire return ledger refusal", requestId, err.status, /^[A-Z_]{1,60}$/.test(code ?? "") ? code : "unknown");
      return bankErrorResponse(requestId);
    }
    return internalErrorResponse(requestId, err);
  }
}

// A hold alone is not proof of settlement. A terminal partial confirmation
// has one APPLIED child and may also have a VOID child for the remainder.
export async function settledWire(
  cfg: BlnkConfig, id: string, member: string, held: number, amount: number, holdId: string,
) {
  const parent = await getTransaction(cfg, holdId);
  if (parent.reference !== `wire_transfer:${id}` || parent.status !== "INFLIGHT" ||
    parent.source !== member || !parent.destination || parent.destination === member ||
    parent.precision !== 100 || parent.currency !== CURRENCY || Number(parent.precise_amount) !== held) return null;
  const [children, clearing, customer] = await Promise.all([
    searchTransactions(cfg, {
      q: "*", queryBy: "reference", filterBy: `parent_transaction:=${holdId}`, perPage: 3,
    }),
    getBalance(cfg, parent.destination),
    getBalance(cfg, member),
  ]);
  const applied = children.filter(t => t.status === "APPLIED");
  if (applied.length !== 1 || children.length > 2 || clearing.indicator !== FEDWIRE_BALANCE ||
    clearing.balance_id !== parent.destination || clearing.currency !== CURRENCY ||
    customer.balance_id !== member || customer.ledger_id !== customerLedgerId() || customer.currency !== CURRENCY) return null;
  const debit = await getTransaction(cfg, applied[0].transaction_id);
  if (debit.parent_transaction !== holdId || debit.status !== "APPLIED" ||
    debit.source !== member || debit.destination !== clearing.balance_id || debit.currency !== CURRENCY ||
    debit.precision !== 100 || Number(debit.precise_amount) !== amount) return null;
  return { id: debit.transaction_id, clearing: clearing.balance_id };
}

// ---------------------------------------------------------------- reads

/**
 * The columns a wire read serves. `dual_control_status` is here and absent
 * from wireResponse because it is the whole point of reading a wire back:
 * GET /eps/pending-approvals hands out a resource_id and nothing else, and
 * without this field there is no way to tell an approved wire from one still
 * waiting. The inner join confines both reads to this instance before
 * pagination. The owner key selects the projection and is never returned.
 */
const WIRE_READ_COLS =
  "id, amount, beneficiary, purpose, imad, status, dual_control_status, return_reason, customer_reason, closer, " +
  "control_results, blnk_transaction_id, blnk_reference, originator, created_at, limit_cents, hold_reason, business_prior_cents, " +
  "prepared_by_person, payee_check, callback, beneficiary_screening, partner_id, partner!inner(instance_id)";

// Only dedicated, unbound staff credentials have instance-wide history.
// The shared demo credential also authenticates as operations.
function canReadWireHistory(ctx: PartnerContext): boolean {
  return ctx.tokenId !== "tok_demo_bootstrap" && ctx.partnerId === null &&
    (ctx.actorType === "pynthia_ops" || ctx.actorType === "cu_admin");
}

const WIRE_STATUSES = [
  "pending_approval",
  "in_review",
  "submitted",
  "completed",
  "return_requested",
  "returned",
  "rejected",
  "canceled",
];

type WireReadRow = WireRow & {
  partner_id: string;
  callback?: Record<string, unknown> | null;
  beneficiary_screening?: Record<string, unknown> | null;
  dual_control_status: string;
  control_results?: { control_id: string; decision: string }[] | null;
  limit_exception?: Record<string, unknown> | null;
};

const LIMIT_EVENTS = ["wire_transfer.limit_exception.reviewed", "wire_transfer.limit_exception.decided"];
interface LimitEvent { id: string; code: string; resource_id: string; payload: Record<string, unknown>; created_at: string }

/**
 * A held wire's limit exception, read back from its events: the analyst's
 * recommendation, then the bank's decision (null until each exists). One
 * query for a whole page of wires. Staff screens show who recommended, who
 * decided, the limit and the reasons; without this the record existed only in
 * the event log.
 */
async function attachLimitExceptions(db: SupabaseClient, rows: WireReadRow[]): Promise<WireReadRow[]> {
  if (!rows.length) return rows;
  const byWire = new Map<string, LimitEvent[]>();
  const ids = rows.map((r) => `wire_transfer:${r.id}`);
  // In batches: a full page is 200 wires, too long for one request's URL.
  for (let i = 0; i < ids.length; i += 60) {
    const { data, error } = await db.schema("core").from("event").select("id, code, resource_id, payload, created_at")
      .in("code", LIMIT_EVENTS).in("resource_id", ids.slice(i, i + 60)).order("created_at", { ascending: true });
    if (error) throw new Error(`limit exception lookup: ${error.message}`);
    for (const e of (data ?? []) as LimitEvent[]) byWire.set(e.resource_id, [...byWire.get(e.resource_id) ?? [], e]);
  }
  return rows.map((r) => {
    const events = byWire.get(`wire_transfer:${r.id}`) ?? [];
    const review = events.find((e) => e.code === LIMIT_EVENTS[0])?.payload;
    // The last one stands. The bank can approve again after an attempt that
    // failed, or decline while nothing was submitted.
    const decision = events.filter((e) => e.code === LIMIT_EVENTS[1]).at(-1)?.payload;
    if (!review && !decision && r.status !== "in_review") return { ...r, limit_exception: null };
    return {
      ...r,
      limit_exception: {
        amount_cents: (review ?? decision)?.amount_cents ?? r.amount,
        limit_cents: r.limit_cents ?? (review ?? decision)?.limit_cents ?? MONEY_MOVEMENT.limits.daily_outbound_limit,
        hold_reason: r.hold_reason ?? "daily_outbound_limit",
        recommendation: review?.recommendation ?? null,
        recommendation_reason: review?.reason ?? null,
        document_id: review?.document_id ?? null,
        recommended_by: review?.recommended_by ?? null,
        recommended_at: review?.recommended_at ?? null,
        outcome: decision?.outcome ?? null,
        decision_reason: decision?.reason ?? null,
        decided_by: decision?.decided_by ?? null,
        decided_at: decision?.decided_at ?? null,
      },
    };
  });
}

// Read the archive after the review events. A staff note can discuss an
// invoice without citing it. Only the shared demo needs this extra lookup.
async function filedInvoices(db: SupabaseClient, rows: WireReadRow[], ctx: PartnerContext) {
  if (ctx.tokenId !== "tok_demo_bootstrap") return;
  const ids = rows.filter((row) => row.limit_exception).map((row) => row.id);
  const filed = new Set<string>();
  for (let i = 0; i < ids.length; i += 80) {
    const { data, error } = await db.schema("core").from("onboarding_document").select("wire_id")
      .eq("partner_id", ctx.ownerPartnerId).eq("type", "invoice").in("wire_id", ids.slice(i, i + 80));
    if (error || !data) throw new Error("invoice lookup failed");
    for (const invoice of data) filed.add(invoice.wire_id);
  }
  return filed;
}

// Only fetch the active owner's control and review evidence. Keep the
// original ordering when a page mixes current and historical instructions.
async function attachWireEvidence(db: SupabaseClient, rows: WireReadRow[], ctx: PartnerContext) {
  const owned = rows.filter((row) => row.partner_id === ctx.ownerPartnerId);
  const enriched = await attachLimitExceptions(db, await attachControlResults(db, owned));
  const byId = new Map(enriched.map((row) => [row.id, row]));
  return rows.map((row) => byId.get(row.id) ?? row);
}

function wireReadResponse(row: WireReadRow, ctx: PartnerContext, filed?: ReadonlySet<string>): Record<string, unknown> {
  if (row.partner_id !== ctx.ownerPartnerId) {
    // Keep an explicit allowlist. In particular, a beneficiary can contain
    // bank details and staff may have discussed an invoice without citing it.
    const name = (row.beneficiary as { name?: unknown } | null)?.name;
    const account = row.originator?.account_id;
    return {
      id: row.id,
      account_id: typeof account === "string" ? account : null,
      amount_cents: row.amount,
      beneficiary: { name: typeof name === "string" ? name : null },
      purpose: row.purpose,
      status: row.status,
      dual_control_status: row.dual_control_status,
      created_at: row.created_at,
    };
  }
  if (ctx.client) {
    // The client sees the limit and the bank's outcome, never who at the bank
    // or TFE reviewed it or what they wrote.
    const review = row.limit_exception;
    return {
      ...wireResponse(row, ctx),
      dual_control_status: row.dual_control_status,
      account_id: row.originator?.account_id ?? null,
      per_wire_limit_cents: row.business_prior_cents == null ? null : row.limit_cents,
      limit_exception: review
        ? { limit_cents: review.limit_cents, hold_reason: review.hold_reason, outcome: review.outcome, decided_at: review.decided_at }
        : null,
      callback_required: callbackRequired(row),
    };
  }
  const staff = ctx.actorType === "cu_admin" || ctx.actorType === "pynthia_ops";
  // The bank's reason for its decision is for bank and operations staff.
  const review = row.limit_exception && !isStaff(ctx) ? { ...row.limit_exception, decision_reason: null } : row.limit_exception;
  const hideReview = ctx.tokenId === "tok_demo_bootstrap" &&
    (!filed || filed.has(row.id) || row.limit_exception?.document_id != null);
  return {
    ...wireResponse(row, ctx, row.control_results ?? []),
    dual_control_status: row.dual_control_status,
    account_id: (row.originator as { account_id?: string } | null)?.account_id ?? null,
    per_wire_limit_cents: row.business_prior_cents == null ? null : row.limit_cents,
    limit_exception: hideReview ? null : review ?? null,
    callback_required: callbackRequired(row),
    callback: staff ? row.callback : undefined,
    beneficiary_screening: staff ? row.beneficiary_screening : undefined,
  };
}

function reservationResponse(r: Awaited<ReturnType<typeof wireReservation>> | undefined) {
  if (!r) return r;
  return {
    run_id: r.run_id,
    status: r.status,
    outcome: r.outcome,
    operating_cents: r.operating_cents,
    remainder_cents: r.remainder_cents,
    returned_cents: r.returned_cents,
    placements: r.placements.map((p) => ({
      program_bank: p.program_bank, name: p.name, run_id: p.run_id, amount_cents: p.amount_cents,
    })),
    reserved_at: r.reserved_at,
    expires_at: r.expires_at,
    released_at: r.released_at,
  };
}

interface StaffActions {
  situation: "approval_unfinished" | "closing_unfinished" | "release_interrupted";
  allowed: ("approve" | "decline" | "cancel" | "undo")[];
  wait: "running" | "unknown" | "paid" | null;
  retry_at: string | null;
  to_operating_cents?: number;
  placed_cents?: number;
  undo_started?: boolean;
}

/**
 * For staff on one wire that stopped part way: what the core would accept
 * from this credential now, or why nobody can act yet. It asks the same
 * questions the actions ask, the ledger included, so a screen need not guess.
 */
async function staffActions(
  db: SupabaseClient, wire: WireReadRow & ReleaseRow & { created_by: string | null; exception_attempt_at: string | null }, ctx: PartnerContext,
): Promise<StaffActions | null> {
  const bank = ctx.actorType === "cu_admin";
  if (["pending_approval", "in_review"].includes(wire.status)) {
    const { recorded, approved, declined } = await limitDecision(db, wire.id);
    if (!recorded) return null;
    const until = wire.status === "pending_approval" && wire.exception_attempt_at
      ? Date.parse(wire.exception_attempt_at) + ATTEMPT_MS : 0;
    const running = until > Date.now();
    const closingNow = declined || !!wire.closer;
    // The preparer and the recommender cannot decide it. Either can still stop it.
    const mayDecide = wire.created_by !== ctx.tokenId && wire.limit_exception?.recommended_by !== ctx.tokenId;
    return {
      situation: closingNow ? "closing_unfinished" : "approval_unfinished",
      allowed: !bank || running ? [] : closingNow ? ["cancel"] : approved && mayDecide ? ["approve", "decline", "cancel"] : ["cancel"],
      wait: running ? "running" : null,
      retry_at: running ? new Date(until).toISOString() : null,
    };
  }
  if (wire.status !== "submitted") return null;
  const { data, error } = await db.schema("core").rpc("interrupted_release", { p_actor: ctx.tokenId, p_wire: wire.id });
  if (error) throw new Error(`interrupted release: ${error.message}`);
  if (!data) return null;
  let wait: StaffActions["wait"] = data.busy_until ? "running" : null;
  if (!wait && !data.undoing) {
    // Only the ledger knows whether a payment that was started went out.
    const outcome = await releaseOutcome(db, blnkConfigFromEnv(), wire).catch(() => null);
    if (!outcome || outcome.state === "unclear") wait = "unknown";
    else if (outcome.state === "paid") wait = "paid";
  }
  return {
    situation: "release_interrupted",
    allowed: bank && data.reviewer && !wait ? ["undo"] : [],
    wait, retry_at: data.busy_until ?? null,
    to_operating_cents: data.operating_cents, placed_cents: data.placed_cents, undo_started: data.undoing,
  };
}

/** GET /wire-transfers */
export async function getWireTransfers(
  req: Request,
  db: SupabaseClient,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const q = new URL(req.url).searchParams;
  if (q.has("request_ref")) return examWirePage("wire", q, db, requestId, ctx);
  const { limit, after, errors } = parsePageParams(q);

  const status = q.get("status");
  if (status !== null && !WIRE_STATUSES.includes(status)) {
    errors.push({
      type: "invalid_value",
      field: "status",
      message: `must be one of: ${WIRE_STATUSES.join(", ")}`,
    });
  }
  const dualControl = q.get("dual_control_status");
  if (dualControl !== null && !DUAL_CONTROL_STATUSES.includes(dualControl)) {
    errors.push({
      type: "invalid_value",
      field: "dual_control_status",
      message: `must be one of: ${DUAL_CONTROL_STATUSES.join(", ")}`,
    });
  }
  const accountId = q.get("account_id");
  if (errors.length) return validationError(requestId, errors);

  let query = db.schema("core").from("wire_transfer").select(WIRE_READ_COLS)
    .eq("partner.instance_id", ctx.instanceId)
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (!canReadWireHistory(ctx)) query = query.eq("partner_id", ctx.ownerPartnerId);
  if (status) query = query.eq("status", status);
  // The sending account lives in the originator record.
  if (accountId) query = query.eq("originator->>account_id", accountId);
  if (dualControl) query = query.eq("dual_control_status", dualControl);
  if (after) query = query.lt("created_at", after);

  const { data, error } = await query;
  if (error) return internalErrorResponse(requestId, error);

  const { page, has_more, next_after } = paginate(
    (data ?? []) as unknown as Record<string, unknown>[],
    limit,
  );
  let rows;
  let filed;
  try {
    rows = await attachWireEvidence(db, page as unknown as WireReadRow[], ctx);
    filed = await filedInvoices(db, rows, ctx);
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  return jsonResponse(
    pageEnvelope(rows.map((row) => wireReadResponse(row, ctx, filed)), {
      limit,
      has_more,
      next_after,
    }),
    200,
    requestId,
    { "Cache-Control": "private, no-store" },
  );
}

/**
 * GET /wire-transfers/{id}
 *
 * Return the same 404 for an absent wire and one outside the caller's
 * history scope. A readable history entry grants no payment authority.
 */
export async function getWireTransfer(
  _req: Request,
  wireId: string,
  db: SupabaseClient,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  // 404, not 400: an id that cannot be a uuid is an id that does not exist,
  // and answering the two cases identically is what keeps "does this id exist"
  // unlearnable — the same reason the cross-partner case below is 404.
  if (!isUuid(wireId)) return notFoundResponse(requestId, "wire_transfer", wireId);

  let query = db.schema("core").from("wire_transfer").select(`${WIRE_READ_COLS}, created_by, exception_attempt_at, ${RELEASE_COLS}`)
    .eq("partner.instance_id", ctx.instanceId).eq("id", wireId);
  if (!canReadWireHistory(ctx)) query = query.eq("partner_id", ctx.ownerPartnerId);
  const { data, error } = await query.maybeSingle();
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return notFoundResponse(requestId, "wire_transfer", wireId);
  let row;
  let filed;
  let record: Awaited<ReturnType<typeof clientWireRecord>> | null = null;
  let names = new Map<string, string>();
  // Stays undefined on another partner's wire, which answers payment history fields only.
  let r: Awaited<ReturnType<typeof wireReservation>> | undefined;
  let actions: StaffActions | null = null;
  try {
    if (ctx.client && !await ownsWireAccount(db, ctx, (data as unknown as WireReadRow).originator?.account_id)) {
      return notFoundResponse(requestId, "wire_transfer", wireId);
    }
    [row] = await attachWireEvidence(db, [data as unknown as WireReadRow], ctx);
    filed = await filedInvoices(db, [row], ctx);
    if (row.partner_id === ctx.ownerPartnerId) r = await wireReservation(db, row.id);
    if (canReadWireHistory(ctx) && row.partner_id === ctx.ownerPartnerId) {
      [record, actions] = await Promise.all([clientWireRecord(db, row.id), staffActions(db, row as Parameters<typeof staffActions>[1], ctx)]);
      const a = record.approval;
      names = await personNames(db, [row.prepared_by_person, a?.approved_by_person, a?.rejected_by_person]);
    }
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  const a = record?.approval;
  const c = record?.call;
  const contact = c?.contact as Record<string, unknown> | undefined;
  const decider = a?.approved_by_person ?? a?.rejected_by_person;
  return jsonResponse({
    ...wireReadResponse(row, ctx, filed),
    reservation: reservationResponse(r),
    staff_actions: record ? actions : undefined,
    client_approval: record && row.prepared_by_person
      ? {
        prepared_by: names.get(row.prepared_by_person) ?? row.prepared_by_person,
        prepared_role: "administrator",
        prepared_session: (data as unknown as { created_by: string }).created_by,
        prepared_at: row.created_at,
        outcome: a?.approved_at ? "approved" : a?.rejected_at ? "declined" : null,
        decided_by: decider ? names.get(decider) ?? decider : null,
        decided_role: a?.decided_by_role ?? null,
        decided_session: a?.approved_by ?? a?.rejected_by ?? null,
        decided_at: a?.approved_at ?? a?.rejected_at ?? null,
        note: a?.decision_note ?? null,
      }
      : undefined,
    payee_callback: c
      ? {
        contact_name: contact?.name, contact_phone: contact?.phone, contact_verified_at: c.contact_verified_at,
        contact_verified_by: contact?.verified_by, verification_method: contact?.verification_method,
        reference: c.reference, outcome: c.outcome, performed_by: c.performed_by, performed_at: c.performed_at,
        recorded_by: c.recorded_by, recorded_at: c.recorded_at, linked_by: c.linked_by, linked_at: c.linked_at,
        evidence_text: c.evidence_text, evidence_sha256: c.evidence_sha256,
      }
      : undefined,
  }, 200, requestId, { "Cache-Control": "private, no-store" });
}

// ------------------------------------------------------------- limit exceptions
//
// An over-limit wire is parked `in_review` by the gate. Two people outside the client
// decide it, in order: a TFE analyst reviews it and recommends release or
// decline, then the bank decides. Approval sends the wire through the gate
// again with the exception recorded, so the alerts and the funds check still
// apply, and then into the ordinary two-approver path; the client's own
// approvals alone can never send it. Both steps are kept as events on the wire
// (who, when, the limit, the reason).

// Longer than any request can run, so an attempt this old is over.
const ATTEMPT_MS = 5 * 60_000;

/**
 * The bank's decisions on record, first to last. `approved`: the last word is
 * an approval. `declined`: the bank declined it, at once or after approving.
 */
async function limitDecision(db: SupabaseClient, wireId: string) {
  const { data, error } = await db.schema("core").from("event").select("id, payload")
    .eq("code", LIMIT_EVENTS[1]).eq("resource_id", `wire_transfer:${wireId}`).order("created_at", { ascending: true });
  if (error) throw new Error(`limit decision lookup: ${error.message}`);
  const all = (data ?? []) as { id: string; payload: Record<string, unknown> }[];
  const declined = all.some((e) => e.payload.outcome === "decline");
  return { all, recorded: all.length > 0, approved: all.length > 0 && !declined, declined };
}

/**
 * Take a held wire to act on the bank's decision. The move out of in_review
 * is the lock: only one request changes the row. An attempt that died keeps
 * the wire in pending_approval, and can be taken over once it must have ended.
 * Null when another request has it.
 */
async function claimAttempt(db: SupabaseClient, wireId: string, ctx: PartnerContext, limit = true) {
  const at = new Date().toISOString();
  const take = () => db.schema("core").from("wire_transfer").update({ status: "pending_approval", exception_attempt_at: at })
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId);
  let taken = await take().eq("status", "in_review").select("id").maybeSingle();
  if (!taken.error && !taken.data) {
    const ended = new Date(Date.now() - ATTEMPT_MS).toISOString();
    taken = await take().eq("status", "pending_approval")
      .or(`exception_attempt_at.is.null,exception_attempt_at.lt.${ended}`).select("id").maybeSingle();
  }
  if (taken.error) throw new Error(`limit exception attempt: ${taken.error.message}`);
  if (!taken.data) return null;
  return {
    /** Nothing was submitted: back to review, where the bank can approve again, decline or cancel. */
    giveBack: async () => {
      // A wire that was never over its limit has no review to go back to.
      const { error } = await db.schema("core").from("wire_transfer")
        .update(limit ? { status: "in_review" } : { exception_attempt_at: null })
        .eq("id", wireId).eq("status", "pending_approval").eq("exception_attempt_at", at);
      if (error) console.error(`wire ${wireId} not returned to review: ${error.message}`);
    },
  };
}

const attemptInProgress = (wireId: string, requestId: string) =>
  apiError(409, "already_decided", requestId, {
    title: "Already Decided",
    detail: `another request is already completing the bank's decision for wire_transfer ${wireId}; reload the wire`,
  });

/**
 * End a wire that was never submitted: one whose limit exception the bank
 * approved, or whose prepare stopped part way. A failed attempt may have left
 * money on hold, so that is given back first. Who decided it, and why, is
 * saved before the ledger is asked: from then on the wire can only be closed.
 * A failure after that leaves it open for a repeat.
 */
async function closeUnsubmitted(
  db: SupabaseClient, cfg: BlnkConfig,
  wire: { id: string; amount: number; originator?: unknown; hold_reason?: string | null }, as: "canceled" | "rejected",
  reason: string | undefined, requestId: string, ctx: PartnerContext, decided?: () => Promise<Response | null>,
): Promise<Response> {
  const { id: wireId, amount } = wire;
  const accountId = (wire.originator as { account_id?: string } | null)?.account_id;
  const attempt = await claimAttempt(db, wireId, ctx, !!wire.hold_reason);
  if (!attempt) return attemptInProgress(wireId, requestId);
  const table = () => db.schema("core").from("wire_transfer");
  try {
    const refused = await decided?.();
    if (refused) {
      await attempt.giveBack();
      return refused;
    }
    // The first decision and its reason stay, whoever finishes it.
    const saved = await table().update(closing(ctx, reason)).eq("id", wireId).eq("status", "pending_approval").is("closer", null);
    if (saved.error) throw new Error(saved.error.message);
    if (await fundingState(db, wireId)) {
      const undone = await undoWire(db, cfg, wireId, as === "canceled" ? "canceled" : "refused", { closer: closerOf(ctx), note: reason });
      if (undone.outcome !== "undone") {
        await attempt.giveBack();
        return idempotencyInProgressResponse(requestId);
      }
    } else {
      const { data: account, error: found } = await db.schema("core").from("account").select("blnk_balance_id")
        .eq("id", accountId).maybeSingle();
      if (found) throw found;
      const source = account?.blnk_balance_id as string | null | undefined;
      if (!source) throw new Error(`account ${accountId} has no ledger balance`);
      // A failed attempt may have sent its hold without hearing back. Own that
      // reference first, so nothing can land after the wire is closed.
      const reference = blnkReference({ table: "wire_transfer", id: wireId });
      const hold = await lookupReference(cfg, reference) ?? await takeHold(cfg, wireId, amount, source, "outbound wire, not sent");
      if (!hold) {
        // Refused for lack of funds now. A request sent moments ago could still
        // land once money arrives, so wait until it must have been answered.
        const asked = await table().select("blnk_reference, synced_at").eq("id", wireId).single();
        if (asked.error) throw new Error(asked.error.message);
        if (asked.data.blnk_reference && Date.parse(asked.data.synced_at) > Date.now() - 60_000) throw new Error("a hold may still be on its way");
      }
      if (hold) {
        const end = await settleHold(cfg, { id: hold.transaction_id, reference }, "void");
        if (end.status !== "VOID" || Number(end.precise_amount) !== amount) throw new Error(`hold ${hold.transaction_id} is ${end.status}`);
      }
      if (as === "canceled") await recordCanceled(db, wireId, ctx);
      const { data, error } = await table()
        .update({ status: as, blnk_transaction_id: hold?.transaction_id ?? null, blnk_reference: hold ? reference : null })
        .eq("id", wireId).eq("status", "pending_approval").select("id").maybeSingle();
      if (error || !data) throw new Error(error?.message ?? "the wire changed");
    }
  } catch (err) {
    console.error(`[${requestId}] unsubmitted wire ${wireId}: ${err instanceof Error ? err.message : String(err)}`);
    await attempt.giveBack();
    return serviceUnavailableResponse(requestId, "The ledger did not confirm that nothing is held. Send the same request again after a minute.");
  }
  return await resolvedWire(db, wireId, requestId, ctx);
}

const LIMIT_SELECT =
  "id, amount, status, beneficiary, purpose, imad, originator, dual_control_status, created_by, blnk_transaction_id, blnk_reference, created_at, limit_cents, hold_reason, " +
  "beneficiary_screening, " + CLOSING_COLS;

/** `unfinished` also accepts one whose decision is recorded but was not carried out. */
async function heldWire(db: SupabaseClient, wireId: string, requestId: string, ctx: PartnerContext, unfinished = false) {
  const { data, error } = await db.schema("core").from("wire_transfer").select(LIMIT_SELECT)
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).maybeSingle<WireRow & { created_by: string | null }>();
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return notFoundResponse(requestId, "wire_transfer", wireId);
  if (data.status !== "in_review" && !(unfinished && data.status === "pending_approval" &&
    (await limitDecision(db, data.id)).recorded)) {
    return apiError(409, "invalid_state", requestId, {
      title: "Invalid State",
      detail: `wire_transfer ${wireId} is ${data.status}; only a wire held 'in_review' has a limit exception`,
    });
  }
  if (data.created_by === ctx.tokenId) {
    return apiError(409, "dual_control_violation", requestId, {
      detail: "The preparer cannot recommend or decide a limit exception.",
    });
  }
  return data;
}

async function readEvent(db: SupabaseClient, id: string) {
  const { data, error } = await db.schema("core").from("event").select("payload, created_at").eq("id", id).maybeSingle();
  if (error) throw new Error(`event lookup ${id}: ${error.message}`);
  return data as { payload: Record<string, unknown>; created_at: string } | null;
}

/** A choice plus its reason. The handlers read the body's fields by name, so the request-shape generator sees them. */
function choiceWithReason(field: string, value: unknown, reason: unknown, allowed: string[]) {
  const errors: ValidationErrorItem[] = [];
  if (typeof value !== "string" || !allowed.includes(value)) {
    errors.push({ type: "invalid_value", field, message: `must be one of ${allowed.join(", ")}` });
  }
  if (!isNonEmptyString(reason) || !reason.trim()) errors.push({ type: "missing_field", field: "reason", message: "is required" });
  return { value: value as string, reason: reason as string, errors };
}

/**
 * POST /payments/wire/{id}/limit-exception — the TFE analyst's review of a
 * held wire: a recommendation (release or decline) and the reason. Once only.
 */
export async function postWireLimitException(
  req: Request,
  wireId: string,
  db: SupabaseClient,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req);
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (b.recommendation === undefined || b.recommendation === null) {
    return validationError(requestId, [{ type: "missing_field", field: "recommendation", message: "is required" }]);
  }
  const parsed = choiceWithReason("recommendation", b.recommendation, b.reason, ["release", "decline"]);
  if (parsed.errors.length) return validationError(requestId, parsed.errors);
  if (!isUuid(wireId)) return notFoundResponse(requestId, "wire_transfer", wireId);
  const wire = await heldWire(db, wireId, requestId, ctx);
  if (wire instanceof Response) return wire;
  // Canonical database UUIDs keep alternate path casing from splitting the review history.
  wireId = wire.id;
  const documentId = b.document_id;
  if (documentId !== undefined) {
    if (!isNonEmptyString(documentId) || !documentId.startsWith("odoc_") || !isUuid(documentId.slice(5)) || ctx.tokenId === "tok_demo_bootstrap") {
      return validationError(requestId, [{ type: "invalid_value", field: "document_id", message: "Identify the filed invoice." }]);
    }
    // The archive enforces the account and business relationship on insert.
    // The exact exhibit is immutable, even if a later document has the same name.
    const { data, error } = await db.schema("core").from("onboarding_document").select("id")
      .eq("partner_id", ctx.ownerPartnerId).eq("type", "invoice").eq("wire_id", wireId).eq("id", documentId).maybeSingle();
    if (error) return internalErrorResponse(requestId, error);
    if (!data) return notFoundResponse(requestId, "document", documentId);
  }
  try {
    if (await readEvent(db, `evt_${wireId}_limit_exception_reviewed`)) {
      return apiError(409, "already_reviewed", requestId, {
        title: "Already Reviewed",
        detail: `wire_transfer ${wireId} already has an analyst recommendation; the bank decides next`,
      });
    }
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  const recommendedAt = new Date().toISOString();
  const record = {
    wire_id: wireId,
    recommendation: parsed.value,
    document_id: documentId ?? null,
    reason: parsed.reason,
    recommended_by: ctx.tokenId,
    recommended_at: recommendedAt,
    amount_cents: wire.amount,
    limit_cents: wire.limit_cents ?? MONEY_MOVEMENT.limits.daily_outbound_limit,
    hold_reason: wire.hold_reason ?? "daily_outbound_limit",
  };
  const { error } = await db.schema("core").from("event").insert({
    id: `evt_${wireId}_limit_exception_reviewed`,
    code: "wire_transfer.limit_exception.reviewed",
    resource_type: "wire_transfer",
    resource_id: `wire_transfer:${wireId}`,
    payload: record,
    provenance: provenanceFor("core", ctx),
  });
  if (error?.code === "23505") return apiError(409, "already_reviewed", requestId, {
    detail: "An analyst recommendation is already on file.",
  });
  if (error) return internalErrorResponse(requestId, error);
  return jsonResponse(record, 201, requestId);
}

/**
 * POST /payments/wire/{id}/limit-exception/decision — the bank's decision on a
 * held wire, after the analyst's recommendation. Decline rejects the wire.
 * Approve runs the gate again with the exception and, if it passes, submits
 * the wire for the client's second approver exactly as an under-limit wire.
 */
export async function postWireLimitExceptionDecision(
  req: Request,
  wireId: string,
  db: SupabaseClient,
  cfg: BlnkConfig,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const body = await parseJsonBody(req);
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (b.outcome === undefined || b.outcome === null) {
    return validationError(requestId, [{ type: "missing_field", field: "outcome", message: "is required" }]);
  }
  const parsed = choiceWithReason("outcome", b.outcome, b.reason, ["approve", "decline"]);
  if (parsed.errors.length) return validationError(requestId, parsed.errors);
  if (!isUuid(wireId)) return notFoundResponse(requestId, "wire_transfer", wireId);
  let wire;
  try {
    wire = await heldWire(db, wireId, requestId, ctx, true);
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  if (wire instanceof Response) return wire;
  wireId = wire.id;

  let review;
  try {
    review = await readEvent(db, `evt_${wireId}_limit_exception_reviewed`);
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  if (!review) {
    return apiError(409, "review_required", requestId, {
      title: "Review Required",
      detail: `wire_transfer ${wireId} needs a TFE analyst's recommendation ` +
        `(POST /payments/wire/${wireId}/limit-exception) before the bank decides`,
    });
  }
  if (review.payload.recommended_by === ctx.tokenId) {
    return apiError(409, "dual_control_violation", requestId, {
      title: "Dual Control Violation",
      detail: "the bank's decision must come from someone other than the analyst who recommended it",
    });
  }

  // An approval sends the wire on to second approval. One held before every
  // payee was screened has no comparison on record, and can only be declined.
  if (parsed.value === "approve" && screeningMissing(wire)) {
    return releaseRefused("screening_required", requestId, wireId, "approval", "Decline the exception");
  }

  // The decided event is written first: its id is unique, so it is the lock
  // that stops two bank decisions racing. Events are append-only (Decision 4),
  // so if a later step fails the event stays and the wire stays held. The same
  // reviewer with the same reason then finishes the work from the recorded
  // decision. While an approval has not submitted the wire, any reviewer can
  // approve again or decline, each kept as its own event. After a decline
  // nothing else is accepted.
  let decision: Record<string, unknown> = {
    wire_id: wireId,
    outcome: parsed.value,
    reason: parsed.reason,
    decided_by: ctx.tokenId,
    decided_at: new Date().toISOString(),
    recommended_by: review.payload.recommended_by,
    recommendation: review.payload.recommendation,
    amount_cents: wire.amount,
    limit_cents: wire.limit_cents ?? MONEY_MOVEMENT.limits.daily_outbound_limit,
    hold_reason: wire.hold_reason ?? "daily_outbound_limit",
  };
  // Null when it is recorded, now or by an earlier try of the same decision.
  const record = async (suffix: string): Promise<Response | null> => {
    const id = `evt_${wireId}_limit_exception_${suffix}`;
    const { error } = await db.schema("core").from("event").insert({
      id,
      code: "wire_transfer.limit_exception.decided",
      resource_type: "wire_transfer",
      resource_id: `wire_transfer:${wireId}`,
      payload: decision,
      provenance: provenanceFor("core", ctx),
    });
    if (!error) return null;
    if ((error as { code?: string }).code !== "23505") return internalErrorResponse(requestId, error);
    const prior = await readEvent(db, id);
    if (prior && prior.payload.outcome === parsed.value && prior.payload.decided_by === ctx.tokenId &&
      prior.payload.reason === parsed.reason) {
      decision = prior.payload;
      return null;
    }
    return apiError(409, "already_decided", requestId, {
      title: "Already Decided",
      detail: `the bank already decided the limit exception for wire_transfer ${wireId}` +
        (prior ? ` (${prior.payload.outcome})` : ""),
    });
  };
  const alreadyDeclined = () => apiError(409, "already_decided", requestId, {
    title: "Already Decided", detail: `the bank already declined wire_transfer ${wireId}. Cancel it to finish the decline`,
  });
  let earlier: Awaited<ReturnType<typeof limitDecision>>;
  try {
    earlier = await limitDecision(db, wireId);
    const withdrawn = earlier.declined && earlier.all.length > 1;
    // Once the bank decided to cancel it, only that can be finished.
    if (wire.closer && !earlier.declined) return wireClosing(requestId, wireId);
    if (parsed.value === "decline" && (earlier.approved || withdrawn)) {
      const closed = await closeUnsubmitted(db, cfg, wire, "rejected", undefined, requestId, ctx,
        () => record("withdrawn")); // Its reason stays in the decision, which only staff see.
      if (!closed.ok) return closed;
      return jsonResponse({ ...await closed.json(), limit_exception: decision }, 200, requestId);
    }
    if (earlier.declined && parsed.value === "approve") return alreadyDeclined();
    // The first decision is written before anything else. A further approval is
    // written once this request holds the wire, below.
    const same = earlier.all.find((e) => e.payload.decided_by === ctx.tokenId && e.payload.reason === parsed.reason &&
      e.payload.outcome === parsed.value);
    if (same) decision = same.payload;
    else if (!earlier.recorded) {
      const refused = await record("decided");
      if (refused) return refused;
    } else if (parsed.value === "decline") return alreadyDeclined();
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }

  if (parsed.value === "decline") {
    const { data: rejected, error } = await db.schema("core").from("wire_transfer")
      .update({ status: "rejected", ...closing(ctx, undefined) })
      .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).eq("status", "in_review")
      .select(LIMIT_SELECT).maybeSingle<WireRow>();
    if (error) return internalErrorResponse(requestId, error);
    if (!rejected) return attemptInProgress(wireId, requestId);
    return jsonResponse({ ...wireResponse(rejected, ctx), limit_exception: decision }, 200, requestId);
  }

  const accountId = (wire.originator as { account_id?: string } | null)?.account_id;
  const { data: account, error: acctErr } = await db.schema("core").from("account")
    .select("id, account_type, balance, blnk_ledger_id, blnk_balance_id, balance_synced_at, lock_type, status, created_at")
    .eq("id", accountId ?? "").eq("partner_id", ctx.ownerPartnerId).maybeSingle();
  if (acctErr) return internalErrorResponse(requestId, acctErr);
  if (!account) return notFoundResponse(requestId, "account", accountId ?? "");

  // Back to pending_approval while the gate runs again, so the velocity sum
  // sees the same state it sees for any wire being prepared. Another request
  // finishing the same decision at the same moment gets a 409 and changes nothing.
  let attempt;
  try {
    attempt = await claimAttempt(db, wireId, ctx);
  } catch (err) {
    return internalErrorResponse(requestId, err);
  }
  if (!attempt) return attemptInProgress(wireId, requestId);

  // Anything that fails before the wire is submitted puts it back in review.
  // The approval stays recorded, so approving again goes on from there.
  let own: BlnkTransaction | null = null;
  if (earlier.recorded) {
    try {
      // Another request may have decided to stop it since it was read.
      const now = await limitDecision(db, wireId);
      const row = await db.schema("core").from("wire_transfer").select("closer, blnk_reference").eq("id", wireId).single();
      if (row.error) throw new Error(row.error.message);
      const refused = now.declined ? alreadyDeclined() : row.data.closer ? wireClosing(requestId, wireId)
        : decision.decided_by === ctx.tokenId && now.all.some((e) => e.payload.decided_at === decision.decided_at) ? null
        : await record(`decided_${now.all.length + 1}`);
      if (refused) {
        await attempt.giveBack();
        return refused;
      }
      own = await heldEarlier(db, cfg, { id: wireId, amount: wire.amount, blnk_reference: row.data.blnk_reference }, account.blnk_balance_id);
    } catch (err) {
      console.error(`[${requestId}] earlier hold of ${wireId}: ${err instanceof Error ? err.message : String(err)}`);
      await attempt.giveBack();
      return serviceUnavailableResponse(requestId, UNCONFIRMED);
    }
  }
  let gate;
  try {
    gate = own ? await gatePassed(db, wireId) : await runGate(db, cfg, WIRE_RESOURCE(wireId), account as AccountRow, null, wire.amount, ctx, {
      reviewable: true,
      placedFunds: await placedFunds(db, wireId),
      limitException: true,
    });
  } catch (err) {
    await attempt.giveBack();
    return internalErrorResponse(requestId, err);
  }
  if (gate.blocked) return jsonResponse({ ...gate.body, limit_exception: decision }, gate.status, requestId);

  const submitted = await submitWire(db, cfg, wireId, account as AccountRow, wire.amount, wire.purpose, ctx, requestId, own);
  if (submitted instanceof Response) {
    await attempt.giveBack();
    return submitted;
  }
  return jsonResponse(
    { ...wireResponse(submitted, ctx, gate.controlResults), limit_exception: decision },
    200,
    requestId,
  );
}
