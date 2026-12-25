// Demo end-of-day sweep for one signed account (post-pilot). The signer acts
// through a sweep session. Only the bank starts a run, and the core chooses
// the destinations. Program banks are examples. Blnk holds the money and
// core.sweep_* holds what was signed, planned and confirmed.
//
// Recovery: every posting has a reference fixed by its saved row, so Blnk
// refuses a repeat. The one operating debit goes to the account's clearing
// balance, then one posting per program bank leaves it. That debit is a hold
// first: it is committed only if what is left still covers the signed target.
// Submitting the same account and date again finishes an interrupted run from
// whatever Blnk already holds. A new driver waits for the last one's 60 second
// lease. Before a new run, anything a refused run left behind is returned.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  type BlnkConfig, blnkConfigFromEnv, blnkReference, type BlnkTransaction, createCustomerBalance, getBalance,
  getTransaction, holdOutcome, insufficientFunds, lookupReference, recordOnce, settleHold,
} from "../_shared/blnk.ts";
import { extractToken, type PartnerContext } from "./auth.ts";
import { sweepDemo, sweepSession } from "./client_sessions.ts";
import { GATE_RULE_SET, SWEEP_PLACEMENT as G } from "./gate_rules.gen.ts";
import { availableCents } from "./inbound.ts";
import {
  apiError, claimIdempotency, idempotencyInProgressResponse, internalErrorResponse, isNonEmptyString,
  jsonResponse, parseJsonBody, serviceUnavailableResponse, sha256Hex, storeIdempotencyResponse, validationError,
} from "./lib.ts";
import { exact, safeText, unavailable } from "./sweep_access.ts";

const privateHeaders = { "Cache-Control": "private, no-store" };
const LEDGER_TIMEOUT_MS = 20_000; // well inside the 60 second lease
const RETRY = "The ledger did not confirm. Submit the same account and date again after a minute. Confirmed postings are kept.";
const invalid = (rid: string, field: string, message: string) =>
  validationError(rid, [{ type: "invalid_value", field, message }]);

interface Decision {
  eligible: boolean; excluded: boolean; amount: number; placed: number; bank_limit: number;
  debited: boolean; operating_after: number; target: number;
}

export function placementDecision(input: Decision) {
  const rule = G.order.find((id) => G.when[id](input));
  return { fires: rule ? [rule] : [], alerts: 0, held: false, refused: !!rule, ruleSets: [GATE_RULE_SET] };
}

interface Run {
  id: string; account_id: string; as_of: string; status: string; amount_cents: number;
  transaction_id: string | null; posted_at: string | null;
}
interface Placement {
  id: string; program_bank: string; amount_cents: number; limit_cents: number; placed_cents: number; excluded: boolean;
}
interface Saved {
  account_id: string; entity_id: string; operating_ref: string; balances: Record<string, string>;
  run: Run | null; credited_cents: number;
  placements: { program_bank: string; name: string; amount_cents: number; reserved_cents: number; wires: string[] }[];
  operating_reserved_cents: number; releasing: string[];
  enrollment: Record<string, unknown> | null; disclosure: Record<string, unknown>;
}

export function bounded(cfg: BlnkConfig): BlnkConfig {
  return {
    ...cfg,
    fetchFn: ((url: string | URL | Request, init?: RequestInit) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(LEDGER_TIMEOUT_MS) })) as typeof fetch,
  };
}

const ledger = () => bounded(blnkConfigFromEnv());

async function ledgerCents(balanceId: string): Promise<number> {
  const found = await getBalance(ledger(), balanceId);
  if (found.balance_id !== balanceId || found.currency !== "USD" || !Number.isSafeInteger(found.balance)) {
    throw new Error("unusable ledger balance");
  }
  return found.balance as number;
}

/** The session's hash, or null for a caller that is not a sweep session. */
async function sessionHash(req: Request, ctx: PartnerContext): Promise<string | null> {
  return sweepSession(ctx) ? await sha256Hex(extractToken(req)!) : null;
}

export async function signSweepEnrollment(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const client = sweepSession(ctx);
  if (!client) return unavailable(requestId);
  if (client.role !== "administrator") return apiError(403, "sweep_administrator_required", requestId);
  const body = await parseJsonBody(req);
  if (!exact(body, ["account_id", "target_balance_cents", "disclosure_version", "accept_disclosure"]) ||
    body.accept_disclosure !== true || !isNonEmptyString(body.disclosure_version)) {
    return invalid(requestId, "accept_disclosure", "Accept one exact disclosure version for your own account.");
  }
  const target = body.target_balance_cents;
  if (typeof target !== "number" || !Number.isSafeInteger(target) || target < 0) {
    return invalid(requestId, "target_balance_cents", "Use whole cents, zero or more.");
  }
  if (body.account_id !== client.account_id) return unavailable(requestId);
  const { data, error } = await db.schema("core").rpc("sign_sweep_enrollment", {
    p_hash: await sessionHash(req, ctx), p_instance: ctx.instanceId, p_account: client.account_id,
    p_target: target, p_version: body.disclosure_version, p_event: { code: "sweep_enrollment.signed" },
  });
  if (error?.code === "P4003") return apiError(409, "sweep_disclosure_changed", requestId);
  if (error?.code === "P4009") return apiError(409, "sweep_already_signed", requestId);
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({
    id: data.id, account_id: data.account_id, target_balance_cents: data.target_balance_cents,
    disclosure_version: data.disclosure_version, signed_by: data.signed_by, signed_at: data.signed_at,
  }, data.fresh ? 201 : 200, requestId, privateHeaders);
}

export async function excludeSweepBank(
  req: Request, enrollment: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const client = sweepSession(ctx);
  if (!client) return unavailable(requestId);
  if (client.role !== "administrator") return apiError(403, "sweep_administrator_required", requestId);
  const body = await parseJsonBody(req);
  if (!exact(body, ["program_bank", "reason"]) || !isNonEmptyString(body.program_bank)) {
    return invalid(requestId, "program_bank", "Name one program bank and your reason.");
  }
  if (!safeText(body.reason, 1024)) return invalid(requestId, "reason", "Give your reason in writing.");
  const { data, error } = await db.schema("core").rpc("exclude_sweep_bank", {
    p_hash: await sessionHash(req, ctx), p_instance: ctx.instanceId, p_enrollment: enrollment,
    p_bank: body.program_bank, p_reason: body.reason, p_event: { code: "sweep_exclusion.recorded" },
  });
  if (error?.code === "P4003") return invalid(requestId, "program_bank", "Choose a program bank from the signed disclosure.");
  if (error?.code === "P4009") return apiError(409, "sweep_bank_already_excluded", requestId);
  if (error?.code === "P4010") return apiError(409, "sweep_run_in_progress", requestId);
  if (error) return internalErrorResponse(requestId, error);
  if (!data) return unavailable(requestId);
  return jsonResponse({
    program_bank: data.program_bank, reason: data.reason, excluded_by: data.excluded_by, excluded_at: data.excluded_at,
  }, data.fresh ? 201 : 200, requestId, privateHeaders);
}

function readSweep(db: SupabaseClient, ctx: PartnerContext, hash: string | null, account: string) {
  return db.schema("core").rpc("read_sweep", {
    p_actor: hash ? null : ctx.tokenId, p_hash: hash, p_instance: ctx.instanceId, p_account: account,
  });
}

export async function getSweep(
  req: Request, account: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const hash = await sessionHash(req, ctx);
  if (!hash && !(sweepDemo(ctx) && ctx.actorType === "cu_admin")) return unavailable(requestId);
  // Two systems hold this picture. Accept it only when nothing that moves the
  // total changed between the reads, so money is never missing or counted twice.
  for (let attempt = 0; attempt < 3; attempt++) {
    const first = await readSweep(db, ctx, hash, account);
    if (first.error) return internalErrorResponse(requestId, first.error);
    if (!first.data) return unavailable(requestId);
    const saved = first.data as Saved;
    const debited = saved.run?.status === "posting" && !!saved.run.transaction_id;
    const clearing = debited ? null : saved.balances.clearing;
    // While a wire is being sent, a return reaches the ledger just before it
    // is saved. Then the ledger alone answers for every balance.
    const moving = saved.releasing.length > 0;
    const refs = moving
      ? [saved.balances.clearing, ...saved.releasing.map((k) => saved.balances[k]), ...saved.placements.map((p) => saved.balances[p.program_bank])]
      : [clearing];
    const read = () => Promise.all(refs.map((ref) => ref ? ledgerCents(ref) : 0));
    let operating: number, spendable: number | null, before: number[], after: number[];
    try {
      before = await read();
      [operating, spendable] = await Promise.all([ledgerCents(saved.operating_ref), availableCents(saved.operating_ref)]);
      after = await read();
      if (moving && operating !== await ledgerCents(saved.operating_ref)) continue;
    } catch {
      return serviceUnavailableResponse(requestId, "The ledger balance is unavailable.");
    }
    if (spendable === null) return serviceUnavailableResponse(requestId, "The ledger balance is unavailable.");
    const second = await readSweep(db, ctx, hash, account);
    if (second.error) return internalErrorResponse(requestId, second.error);
    if (!second.data) return unavailable(requestId);
    // A first run can create clearing and debit into it between the reads, and
    // a wire can reserve or return a placement.
    // Placements of a run already debited only move money within the total.
    const key = (v: Saved) => JSON.stringify([
      v.balances.clearing, v.run?.id, debited || v.run?.transaction_id, v.releasing, v.operating_reserved_cents,
      v.placements.filter((p) => p.reserved_cents).map((p) => [p.program_bank, p.reserved_cents]),
    ]);
    if (key(saved) !== key(second.data as Saved) || before.join() !== after.join()) continue;
    const banks = moving ? before.length - saved.placements.length : 0;
    const placements = saved.placements.map((p, i) => ({ ...p, amount_cents: moving ? before[banks + i] : p.amount_cents }));
    const transit = moving ? before.slice(0, banks).reduce((sum, cents) => sum + cents, 0)
      : debited ? saved.run!.amount_cents - saved.credited_cents : before[0];
    const placed = placements.reduce((sum, p) => sum + p.amount_cents, 0);
    const reserved = saved.placements.reduce((sum, p) => sum + p.reserved_cents, 0);
    const swept = placed + transit;
    const run = saved.run && {
      id: saved.run.id, as_of: saved.run.as_of, status: saved.run.status,
      amount_cents: saved.run.amount_cents, posted_at: saved.run.posted_at,
    };
    return jsonResponse({
      account_id: saved.account_id, entity_id: saved.entity_id, total_balance_cents: operating + swept,
      operating_balance_cents: operating, sweep_balance_cents: swept, in_transit_cents: transit,
      reserved_cents: reserved + saved.operating_reserved_cents,
      // What a new wire could use now: operating less every hold on it, and
      // placements no wire has reserved. Money in transit is neither.
      available_cents: Math.max(spendable, 0) + Math.max(placed - reserved, 0),
      run_id: run?.id ?? null, run, placements,
      enrollment: saved.enrollment, disclosure: saved.disclosure,
    }, 200, requestId, privateHeaders);
  }
  return serviceUnavailableResponse(requestId, "Balances are changing. Try again shortly.");
}

export async function runSweep(
  req: Request, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  if (!sweepDemo(ctx) || ctx.actorType !== "cu_admin") return unavailable(requestId);
  const key = req.headers.get("Idempotency-Key")?.trim();
  if (!key || key.length > 200) return apiError(400, "idempotency_key_required", requestId);
  const body = await parseJsonBody(req);
  if (!exact(body, ["account_id", "as_of"]) || !isNonEmptyString(body.account_id)) {
    return invalid(requestId, "body", "Supply only the account and date. The core chooses the program banks and amounts.");
  }
  const { account_id: account, as_of: asOf } = body;
  if (!isNonEmptyString(asOf) || !/^\d{4}-\d\d-\d\d$/.test(asOf) || Number.isNaN(Date.parse(asOf)) ||
    new Date(asOf).toISOString().slice(0, 10) !== asOf) {
    return invalid(requestId, "as_of", "Use one calendar date.");
  }
  const path = "POST /sweep/runs";
  const hash = await sha256Hex(JSON.stringify([path, account, asOf]));
  const claim = await claimIdempotency(db, ctx.idempotencyScope, key, hash, `swreq_${crypto.randomUUID()}`, path);
  if (claim.kind === "conflict") return apiError(409, "idempotency_key_reused", requestId);
  if (claim.kind === "in_progress") return idempotencyInProgressResponse(requestId);
  if (claim.kind === "replay") {
    return jsonResponse(claim.responseBody, claim.responseStatus, requestId, { "Idempotent-Replayed": "true" });
  }
  const answer = async (status: number, value: unknown) => {
    await storeIdempotencyResponse(db, ctx.idempotencyScope, key, status, value);
    return jsonResponse(value, status, requestId, privateHeaders);
  };
  // Only an outcome that no retry of this key could change is saved.
  const refuse = async (type: string) => {
    const refusal = apiError(409, type, requestId);
    await storeIdempotencyResponse(db, ctx.idempotencyScope, key, 409, await refusal.clone().json());
    return refusal;
  };

  const seen = await readSweep(db, ctx, null, account);
  if (seen.error) return internalErrorResponse(requestId, seen.error);
  if (!seen.data) return unavailable(requestId);
  const saved = seen.data as Saved;
  try {
    await recoverRefused(db, ctx, saved);
  } catch (e) {
    console.error(`[${requestId}] sweep recovery ${account}: ${e instanceof Error ? e.message : String(e)}`);
    return serviceUnavailableResponse(requestId, RETRY);
  }
  const available = await availableCents(saved.operating_ref);
  if (available === null) return serviceUnavailableResponse(requestId, "The ledger balance is unavailable.");
  const lease = crypto.randomUUID();
  const started = await db.schema("core").rpc("begin_sweep_run", {
    p_actor: ctx.tokenId, p_instance: ctx.instanceId, p_account: account, p_as_of: asOf, p_available: available,
    p_seen: saved.run?.id ?? null, p_lease: lease, p_event: { code: "sweep_run.started" },
  });
  if (started.error) return internalErrorResponse(requestId, started.error);
  if (!started.data) return unavailable(requestId);
  const run = started.data.run as Run;
  switch (started.data.outcome) {
    case "posted": return await answer(200, runBody(run));
    case "unsigned": return await refuse("sweep_not_signed");
    case "nothing": return await refuse("sweep_nothing_to_place");
    case "wrong_date": return await refuse("sweep_date_not_today");
    case "restricted": return apiError(409, "sweep_account_restricted", requestId);
    case "unfinished":
      return apiError(409, "sweep_run_unfinished", requestId, {
        title: "Unfinished Sweep Run", detail: `Finish the run for ${run.as_of} first by submitting that date again.`,
      });
    case "posting": break;
    default: return apiError(409, "sweep_run_in_progress", requestId);
  }

  let result: Run | Stop;
  try {
    result = await post(db, ctx, saved, run, lease);
  } catch (e) {
    console.error(`[${requestId}] sweep run ${run.id}: ${e instanceof Error ? e.message : String(e)}`);
    return serviceUnavailableResponse(requestId, RETRY);
  }
  if ("stop" in result) return result.final ? await refuse(result.stop) : apiError(409, result.stop, requestId);
  return await answer(201, runBody(result));
}

function runBody(run: Run) {
  return {
    id: run.id, account_id: run.account_id, as_of: run.as_of, status: run.status, amount_cents: run.amount_cents,
    transaction_id: run.transaction_id, posted_at: run.posted_at,
  };
}

export function matchesPosting(
  t: BlnkTransaction, source: string | undefined, destination: string | undefined, amount: number,
): boolean {
  return !!source && !!destination && t.source === source && t.destination === destination &&
    Number(t.precise_amount) === amount && t.precision === 100 && t.currency === "USD";
}

/**
 * A refused run took no money, but a slow request of its own can still land
 * afterwards. Void its hold, or bring its debit back from clearing, before
 * any new run counts the money. Throws until the ledger is certain.
 */
async function recoverRefused(db: SupabaseClient, ctx: PartnerContext, saved: Saved): Promise<void> {
  const core = db.schema("core");
  const actor = { p_actor: ctx.tokenId, p_instance: ctx.instanceId };
  const { data, error } = await core.rpc("refused_sweep_runs", { ...actor, p_account: saved.account_id });
  if (error) throw new Error(`refused runs: ${error.message}`);
  const cfg = ledger();
  const resource = { table: "account", id: saved.account_id };
  const { operating_ref: operating, balances: { clearing } } = saved;
  for (const run of data as { id: string; amount_cents: number; settled: boolean }[]) {
    const reference = blnkReference(resource, run.id);
    let debit = await lookupReference(cfg, reference);
    if (debit && !matchesPosting(debit, operating, clearing, run.amount_cents)) throw new Error(`${reference} does not match its run`);
    if (debit?.status === "INFLIGHT") {
      debit = await holdOutcome(cfg, debit.transaction_id, reference) ??
        await settleHold(cfg, { id: debit.transaction_id, reference }, "void");
    }
    let back: BlnkTransaction | null = null;
    if (debit?.status === "APPLIED") {
      back = await recordOnce(cfg, {
        coreResource: resource, leg: `${run.id}:return`, amountCents: run.amount_cents, currency: "USD",
        source: clearing, destination: operating, description: "Demo sweep debit returned, run was refused",
        metaData: { sweep_run_id: run.id },
      });
      if (back.status !== "APPLIED" || !matchesPosting(back, clearing, operating, run.amount_cents)) {
        throw new Error(`return for ${run.id} is not applied`);
      }
    } else if (debit && debit.status !== "VOID") {
      throw new Error(`${reference} is ${debit.status}`);
    } else if (!debit && !run.settled) {
      continue; // A late request can still arrive. Look again on the next run.
    }
    const closed = await core.rpc("close_refused_sweep_run", {
      ...actor, p_run: run.id, p_debit: back ? debit!.transaction_id : null, p_return: back?.transaction_id ?? null,
      p_operating: operating, p_clearing: clearing ?? null, p_amount: back ? run.amount_cents : null,
      p_event: { code: "sweep_run.returned" },
    });
    if (closed.error || !closed.data) throw new Error(`refused run ${run.id} not closed: ${closed.error?.message ?? "refused"}`);
    if (back) await refreshOperating(db, saved.account_id, operating);
  }
}

/** Blnk applies a posting before it answers, but a queue can delay it. */
export async function appliedPosting(cfg: BlnkConfig, id: string): Promise<BlnkTransaction> {
  for (const wait of [0, 500, 1000, 2000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const actual = await getTransaction(cfg, id);
    if (actual.status === "APPLIED") return actual;
  }
  throw new Error(`ledger posting ${id} is not applied`);
}

interface Stop { stop: string; final?: true }

/** Drive one run to posted. Throws whenever the ledger or database is unsure. */
async function post(
  db: SupabaseClient, ctx: PartnerContext, saved: Saved, run: Run, lease: string,
): Promise<Run | Stop> {
  const cfg = ledger();
  const core = db.schema("core");
  const actor = { p_actor: ctx.tokenId, p_instance: ctx.instanceId };
  const resource = { table: "account", id: run.account_id };
  const refs: Record<string, string> = { ...saved.balances };

  // A separate resource name keeps the balance webhook from treating this as
  // the customer's operating balance.
  const balanceFor = async (purpose: string) => {
    if (refs[purpose]) return;
    const { balance } = await createCustomerBalance(cfg, {
      coreResource: { table: "sweep_balance", id: `${run.account_id}:${purpose}` }, currency: "USD",
      metaData: { nonce: crypto.randomUUID() },
    });
    const { data, error } = await core.rpc("link_sweep_balance", {
      ...actor, p_account: run.account_id, p_purpose: purpose, p_balance: balance.balance_id,
    });
    if (error || !data) throw new Error(`balance for ${purpose} not saved: ${error?.message ?? "refused"}`);
    refs[purpose] = data;
  };
  const authorize = async (bank: string | null) => {
    const { data, error } = await core.rpc("authorize_sweep_posting", {
      ...actor, p_run: run.id, p_lease: lease, p_bank: bank, p_event: { code: "sweep_run.held" },
    });
    if (error || !data) throw new Error(`posting not authorized: ${error?.message ?? "refused"}`);
    return data as { outcome: string; target_cents: number; placements: Placement[] };
  };
  // Read back by ID and save only what the ledger itself reports as applied.
  // The operating debit is the child of the hold with this run's reference.
  const confirm = async (id: string, leg: string, bank: string | null, amount: number, hold?: string): Promise<Run> => {
    const actual = await appliedPosting(cfg, id);
    const [source, destination] = bank ? [refs.clearing, refs[bank]] : [saved.operating_ref, refs.clearing];
    const linked = hold ? actual.parent_transaction === hold : actual.reference === blnkReference(resource, leg);
    if (!linked || !matchesPosting(actual, source, destination, amount)) throw new Error(`ledger posting ${id} does not match ${leg}`);
    const { data, error } = await core.rpc("record_sweep_posting", {
      ...actor, p_run: run.id, p_bank: bank, p_transaction: actual.transaction_id, p_source: source,
      p_destination: destination, p_amount: amount, p_event: { code: "sweep_run.posted" },
    });
    if (error || !data) throw new Error(`posting ${id} not saved: ${error?.message ?? "refused"}`);
    return data as Run;
  };
  const stopped = (outcome: string): Stop => ({
    stop: outcome === "restricted" ? "sweep_account_restricted" : "sweep_run_in_progress",
  });
  const decide = (p: Placement, eligible: boolean, debited: boolean, operating_after: number, target: number) =>
    placementDecision({
      eligible, excluded: p.excluded, amount: p.amount_cents, placed: p.placed_cents, bank_limit: p.limit_cents,
      debited, operating_after, target,
    });
  const abandon = async (type: string): Promise<Stop> => {
    const { data, error } = await core.rpc("refuse_sweep_run", {
      ...actor, p_run: run.id, p_lease: lease, p_event: { code: "sweep_run.refused" },
    });
    if (error || !data) throw new Error(`run not closed: ${error?.message ?? "lost"}`);
    return { stop: type, final: true };
  };

  if (!run.transaction_id) {
    await balanceFor("clearing");
    const reference = blnkReference(resource, run.id);
    let hold = await lookupReference(cfg, reference);
    let debit = hold?.status === "APPLIED" ? hold : hold && await holdOutcome(cfg, hold.transaction_id, reference);
    if (!debit) {
      const allowed = await authorize(null);
      if (allowed.outcome !== "ready") return stopped(allowed.outcome);
      try {
        hold ??= await recordOnce(cfg, {
          coreResource: resource, leg: run.id, amountCents: run.amount_cents, currency: "USD", inflight: true,
          source: saved.operating_ref, destination: refs.clearing, description: "Demo end-of-day sweep",
          metaData: { sweep_run_id: run.id },
        });
      } catch (e) {
        // Blnk records nothing for this refusal. If an earlier request still
        // lands, the next run finds it through recoverRefused.
        if (insufficientFunds(e)) return await abandon("sweep_balance_changed");
        throw e;
      }
      if (hold.status !== "INFLIGHT" || !matchesPosting(hold, saved.operating_ref, refs.clearing, run.amount_cents)) {
        throw new Error(`ledger hold ${hold.transaction_id} does not match ${run.id}`);
      }
      // The hold is already out of this figure, and so is every payment that
      // got there first. Later ones cannot use the held money.
      const left = await availableCents(saved.operating_ref);
      if (left === null) throw new Error("operating balance unavailable");
      const refused = allowed.placements.some((p) => decide(p, true, false, left, allowed.target_cents).refused);
      debit = await settleHold(cfg, { id: hold.transaction_id, reference }, refused ? "void" : "commit");
    }
    if (debit.status === "VOID") return await abandon("sweep_balance_changed");
    run = await confirm(debit.transaction_id, run.id, null, run.amount_cents,
      debit.transaction_id === hold!.transaction_id ? undefined : hold!.transaction_id);
  }
  await refreshOperating(db, run.account_id, saved.operating_ref);

  const { data: pending, error } = await core.rpc("pending_sweep_placements", { ...actor, p_run: run.id });
  if (error) throw new Error(`placements: ${error.message}`);
  const banks = pending as string[];
  for (let i = 0; i < banks.length; i += 6) await Promise.all(banks.slice(i, i + 6).map(balanceFor));
  // One at a time: every posting draws on the same clearing balance.
  for (const bank of banks) {
    const allowed = await authorize(bank);
    if (allowed.outcome === "lost") return stopped("lost");
    const [placement] = allowed.placements;
    if (!placement) continue;
    const decision = decide(placement, allowed.outcome === "ready", true, 0, allowed.target_cents);
    if (allowed.outcome !== "ready") return stopped(allowed.outcome);
    if (decision.refused) throw new Error(`${bank} refused by ${decision.fires[0]}`);
    const transaction = await recordOnce(cfg, {
      coreResource: resource, leg: placement.id, amountCents: placement.amount_cents, currency: "USD",
      source: refs.clearing, destination: refs[bank], description: "Demo sweep placement, example program bank",
      metaData: { sweep_run_id: run.id, program_bank: bank },
    });
    run = await confirm(transaction.transaction_id, placement.id, bank, placement.amount_cents);
  }
  if (run.status !== "posted") throw new Error("run is not complete");
  return run;
}

// The money has moved. A failed refresh leaves the mirror to the webhook and
// the reconciler, and must not stop the placements.
export async function refreshOperating(db: SupabaseClient, account: string, balanceId: string) {
  try {
    const asOf = new Date().toISOString();
    const balance = await ledgerCents(balanceId);
    const { error } = await db.schema("core").from("account").update({ balance, balance_synced_at: asOf })
      .eq("id", account).eq("blnk_balance_id", balanceId).lt("balance_synced_at", asOf);
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error(`sweep operating mirror ${account}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
