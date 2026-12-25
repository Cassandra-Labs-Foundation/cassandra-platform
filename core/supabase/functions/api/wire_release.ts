// Sending a protected wire: the database allows the release first, then the
// ledger pays, then the wire is marked completed (20261226021100_wire_release).
// If the last step is lost, the claim says who released how much from which
// hold, so a retry can read the ledger and finish the record without paying twice.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type BlnkConfig, searchTransactions } from "../_shared/blnk.ts";
import type { PartnerContext } from "./auth.ts";
import { apiError, internalErrorResponse, serviceUnavailableResponse } from "./lib.ts";
import { settledWire } from "./wires.ts";

export interface ReleaseRow {
  id: string;
  amount: number;
  originator?: { account_id?: string } | null;
  blnk_transaction_id: string | null;
  release_by?: string | null;
  release_person?: string | null;
  release_amount_cents?: number | null;
  release_hold_id?: string | null;
  release_pending?: boolean | null;
}

/** What the ledger did with a claimed hold. `none`: nothing. `unclear`: do not send or cancel yet. */
export async function releaseOutcome(
  db: SupabaseClient, cfg: BlnkConfig, wire: ReleaseRow,
): Promise<"none" | "paid" | "voided" | "unclear"> {
  const hold = wire.release_hold_id;
  if (!wire.release_by || !hold) return "none";
  const moves = await searchTransactions(cfg, {
    q: "*", queryBy: "reference", filterBy: `parent_transaction:=${hold}`, perPage: 3,
  });
  // The webhook replaces the row's id with the payment's, often before search has it.
  if (!moves.length) return wire.blnk_transaction_id === hold ? "none" : "unclear";
  if (moves.every((t) => t.status === "VOID")) return "voided";
  const account = await db.schema("core").from("account").select("blnk_balance_id")
    .eq("id", wire.originator?.account_id ?? "").maybeSingle();
  if (account.error) throw new Error(`account lookup: ${account.error.message}`);
  const member = account.data?.blnk_balance_id;
  return member && await settledWire(cfg, wire.id, member, wire.amount, Number(wire.release_amount_cents), hold)
    ? "paid" : "unclear";
}

export function releaseInProgress(requestId: string): Response {
  return apiError(409, "release_in_progress", requestId, {
    title: "Release In Progress",
    detail: "This wire is already being sent. Read it again shortly; if it is still submitted, repeat the request.",
  });
}

/** Null when a hold may be voided. A claimed wire that was paid, or may have been, may not. */
export function voidRefused(
  outcome: Awaited<ReturnType<typeof releaseOutcome>>, wire: ReleaseRow, requestId: string,
): Response | null {
  if (outcome === "paid") {
    return apiError(409, "already_released", requestId, {
      title: "Already Released", detail: "The ledger already sent this wire. Confirm it to finish its record.",
    });
  }
  if (wire.release_pending) return releaseInProgress(requestId);
  return outcome === "unclear"
    ? serviceUnavailableResponse(requestId, "Awaiting reconciliation of the released wire.") : null;
}

/** Record the release. The database checks the approval, the payee and, on a client's wire, the live administrator. */
export async function claimRelease(
  db: SupabaseClient, wireId: string, amountCents: number, requestId: string, ctx: PartnerContext,
): Promise<Response | null> {
  const { data, error } = await db.schema("core").from("wire_transfer")
    .update({ release_by: ctx.tokenId, release_amount_cents: amountCents, release_at: new Date().toISOString() })
    .eq("id", wireId).eq("partner_id", ctx.ownerPartnerId).eq("status", "submitted")
    .select("id").maybeSingle();
  if (error?.code === "P4003") return apiError(403, error.message, requestId);
  if (error?.code === "P4009") {
    return error.message === "release_in_progress" ? releaseInProgress(requestId) : apiError(409, error.message, requestId);
  }
  if (error) return internalErrorResponse(requestId, error);
  return data ? null : releaseInProgress(requestId);
}
