// What stands between a held business application and the bank's decision:
// the identity file, the bank's release of the identity hold, and the
// separate review of a savings request. None of these opens an account.
// The database decides every refusal, under the business lock.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type PartnerContext } from "./auth.ts";
import { ownershipGaps, traceOwnership } from "./beneficial_owners.ts";
import { apiError, internalErrorResponse, jsonResponse, notFoundResponse, parseJsonBody, validationError } from "./lib.ts";

const privateHeaders = { "Cache-Control": "private, no-store" };

const PROBLEMS: Record<string, string> = {
  missing: "no provider check on file",
  no_record_of_subject: "no record of this owner",
  no_trustee: "this trust has no trustee on file",
  no_owners_on_file: "this company has no owners on file, and a control person does not replace them",
  ownership_loop: "its recorded owners lead round in a loop or past ten layers",
  simulated: "the result is simulated",
  partner_attested: "the partner vouched, no provider checked",
  no_provider: "the check names no provider result",
  sanctions_stop: "the sanctions screen stopped the check",
  denied: "the check was denied",
  denied_since: "a later check was denied",
  undecided: "the provider has not decided",
  test_environment: "a test result cannot support a production account",
  not_screened: "no Treasury screen is tied to the check",
  sanctions_hold: "a sanctions hold is open",
  stale: "owners, roles or identity details changed after the check",
  check_too_old: "the check is older than the provisional limit",
  list_read_too_old: "the sanctions list was read longer ago than the provisional limit",
  another_subject: "the check is about someone not on this file",
  more_than_one_record: "name one check per subject",
};

const REFUSALS: Record<string, string> = {
  identity_file_changed: "The owners or roles changed while this was being recorded. Read the file again.",
  identity_already_released: "The hold is already released on this application.",
  no_identity_hold: "This business has no identity hold.",
  control_person_required: "Record the control person before releasing the hold.",
  savings_terms_required: "Savings needs its own signed savings terms as well as identity checks. The bank cannot release it yet.",
  savings_not_reviewable: "Only a new savings request, filed after checking opened, can be reviewed.",
  savings_advice_required: "Wait for the analyst's recommendation on this request.",
  savings_review_is_final: "This note is already recorded and cannot be replaced.",
};

function refused(requestId: string, error: { code?: string; message: string; details?: string | null }): Response {
  if (error.code === "P4003") {
    return apiError(403, error.message, requestId, {
      detail: "Someone who filed or recommended an application for this business cannot release its hold.",
    });
  }
  if (error.code !== "P4009") return internalErrorResponse(requestId, error);
  let detail = REFUSALS[error.message];
  if (error.message === "identity_evidence_incomplete") {
    const problems = JSON.parse(error.details ?? "[]") as { name?: string; entity_id?: string; verification_id?: string; problem: string }[];
    detail = "The hold stays. " + problems.map((p) =>
      `${p.name ?? p.entity_id ?? p.verification_id}: ${PROBLEMS[p.problem] ?? p.problem}`).join("; ") + ".";
  }
  return apiError(409, error.message, requestId, { detail });
}

/** A body with only these fields and a written reason, or the refusal. */
async function written(req: Request, requestId: string, fields: string[]) {
  const body = await parseJsonBody(req) as Record<string, unknown> | null;
  const invalid = (field: string, message: string) =>
    validationError(requestId, [{ type: "invalid_value", field, message }]);
  if (!body || typeof body !== "object" || Array.isArray(body)) return invalid("body", "Give a written reason.");
  const unknown = Object.keys(body).find((key) => !fields.includes(key));
  if (unknown !== undefined) return invalid(unknown, "Unexpected field.");
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length > 2000 || !/\p{L}/u.test(reason) || reason.includes("\0")) {
    return invalid("reason", "Explain in writing, up to 2000 characters.");
  }
  return { body, reason };
}

/** GET /account-openings/{id}/identity-review, for the bank and the TFE analyst. */
export async function getIdentityReview(
  _req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const { data: file, error } = await db.schema("core").rpc("identity_review", {
    p_actor: ctx.tokenId, p_instance: ctx.instanceId, p_opening: id,
  });
  if (error) return internalErrorResponse(requestId, error);
  if (!file) return notFoundResponse(requestId, "account_opening", id);
  const chain = await traceOwnership(db, file.entity_id, ctx);
  const subjects = file.subjects as { problem: string | null }[];
  return jsonResponse({
    opening_id: file.opening_id,
    entity_id: file.entity_id,
    status: file.status,
    identity_hold: file.identity_hold,
    savings_terms_required: file.savings_terms_required,
    control_person_recorded: file.control_person_recorded,
    ownership_complete: chain.complete,
    ownership_gaps: ownershipGaps(chain),
    // Below 25%: shown with the reason the trace stops, and never refused.
    ownership_notes: file.ownership_notes,
    // False warns, and never refuses: scenario decision Q4 is open.
    owners_recorded: file.owners_recorded,
    provisional_limits: file.provisional_limits,
    subjects,
    releases: file.releases,
    // For this caller, now. The release itself checks everything again.
    can_release: ctx.actorType === "cu_admin" && file.identity_hold && file.separate_reviewer &&
      !file.savings_terms_required && file.control_person_recorded && chain.complete &&
      subjects.every((s) => s.problem === null),
  }, 200, requestId, privateHeaders);
}

/** POST /account-openings/{id}/identity-release, bank only. */
export async function releaseIdentityHold(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const input = await written(req, requestId, ["reason", "verification_ids"]);
  if (input instanceof Response) return input;
  const ids = input.body.verification_ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 || new Set(ids).size !== ids.length ||
    !ids.every((v) => typeof v === "string" && /^[A-Za-z0-9_:-]{1,160}$/.test(v))) {
    return validationError(requestId, [{
      type: "invalid_value", field: "verification_ids", message: "Name each verification relied on, once.",
    }]);
  }
  const core = db.schema("core");
  const target = await core.from("account_opening").select("entity_id").eq("id", id).maybeSingle();
  if (target.error) return internalErrorResponse(requestId, target.error);
  if (!target.data) return notFoundResponse(requestId, "account_opening", id);
  const chain = await traceOwnership(db, target.data.entity_id, ctx);
  if (!chain.complete) {
    return apiError(409, "ownership_incomplete", requestId, {
      detail: `Complete ownership review before releasing the hold. ${ownershipGaps(chain).join("; ")}.`,
    });
  }
  const event = { code: "account.opening_identity.released" };
  const { data: release, error } = await core.rpc("release_identity_hold", {
    p_actor: ctx.tokenId, p_instance: ctx.instanceId, p_opening: id, p_reason: input.reason,
    p_verifications: ids, p_event: event.code,
  });
  if (error) return refused(requestId, error);
  if (!release) return notFoundResponse(requestId, "account_opening", id);
  const saved = await core.from("identity_release").select("id,opening_id,entity_id,released_by,released_at,reason,owners_recorded")
    .eq("id", release).single();
  if (saved.error) return internalErrorResponse(requestId, saved.error);
  return jsonResponse({
    id: saved.data.id,
    opening_id: saved.data.opening_id,
    entity_id: saved.data.entity_id,
    released_by: saved.data.released_by,
    released_at: saved.data.released_at,
    reason: saved.data.reason,
    owners_recorded: saved.data.owners_recorded,
    verification_ids: ids,
  }, 201, requestId, privateHeaders);
}

async function savingsReview(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
  step: { action: "recommend" | "follow_up"; code: string },
): Promise<Response> {
  const input = await written(req, requestId, ["reason"]);
  if (input instanceof Response) return input;
  const { data: review, error } = await db.schema("core").rpc("record_savings_review", {
    p_actor: ctx.tokenId, p_instance: ctx.instanceId, p_opening: id,
    p_action: step.action, p_reason: input.reason, p_event: step.code,
  });
  if (error) return refused(requestId, error);
  if (!review) return notFoundResponse(requestId, "account_opening", id);
  return jsonResponse({ id, savings_review: review }, 201, requestId, privateHeaders);
}

/** POST /account-openings/{id}/savings-recommendation, TFE analyst only. */
export function recommendSavings(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  return savingsReview(req, id, db, requestId, ctx, { action: "recommend", code: "account.opening.reviewed" });
}

/** POST /account-openings/{id}/savings-follow-up, bank only, after the advice. */
export function followUpSavings(
  req: Request, id: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  return savingsReview(req, id, db, requestId, ctx, { action: "follow_up", code: "account.opening.held" });
}
