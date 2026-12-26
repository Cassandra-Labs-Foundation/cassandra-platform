// Server-side core-API WRITE client — the UI's only write doors. NEVER import
// this from a component.
//
// Its read counterpart (coreApi.js) is an allowlist of GET paths because the
// alternative would hand the browser the server credential and the whole write
// half of the API with it. This module is the deliberate, narrow exception, and
// it is a fixed list, not a generic write proxy, and must never become one:
//
//   - coreFlag: route an escalation from a flagged compliance event
//     (POST /compliance/dashboard/flag), with the server's key.
//   - coreStaffWrite: the staff actions in STAFF_WRITES below (opening and wire
//     recommendations and decisions, identity hold releases, savings reviews,
//     sweep and payment access approvals, the end-of-day sweep, EDD sign-off, support
//     referrals and exam requests), each pinned to one core path, sent
//     with the SIGNED-IN PERSON's own core token (from the roster,
//     lib/staff.js). The core then checks that person's actor type and records
//     them as the one who acted.
//
// Every other write (POST /transfers moves real money) stays reachable only
// through the core API directly, never from a browser holding this UI.
//
// Keys and tokens are read from server-only env and never cross to the client.

import { CoreApiError } from "./coreApi";

const BASE_URL = process.env.CORE_API_URL;
const API_KEY = process.env.CORE_API_KEY;

// The one path this door opens. A literal, not a parameter: there is no caller
// that should be able to choose a different write target through here.
const FLAG_PATH = "compliance/dashboard/flag";

/**
 * Route an escalation for a flagged event. Throws CoreApiError on a non-2xx so
 * the route can pass the core's own status and error body straight through.
 */
export async function coreFlag(payload) {
  if (!BASE_URL || !API_KEY) {
    throw new CoreApiError(503, {
      detail:
        "CORE_API_URL and CORE_API_KEY are unset — copy ui/.env.local.example to " +
        "ui/.env.local and fill them in. See ui/README.md.",
    });
  }

  const res = await fetch(`${BASE_URL.replace(/\/$/, "")}/${FLAG_PATH}`, {
    method: "POST",
    headers: {
      "X-Api-Key": API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new CoreApiError(res.status, body);
  return body;
}

// The staff writes. Each names its one core path; the caller chooses only the
// id in it, and the id must look like an id.
const STAFF_WRITES = {
  recommendOpening: (id) => `account-openings/${id}/recommend`,
  approveOpening: (id) => `account-openings/${id}/approve`,
  releaseIdentity: (id) => `account-openings/${id}/identity-release`,
  recommendSavings: (id) => `account-openings/${id}/savings-recommendation`,
  followUpSavings: (id) => `account-openings/${id}/savings-follow-up`,
  wireRecommend: (id) => `payments/wire/${id}/limit-exception`,
  wireDecide: (id) => `payments/wire/${id}/limit-exception/decision`,
  wireCancel: (id) => `payments/wire/${id}/cancel`,
  sweepApprove: (id) => `sweep-access/${id}/approve`,
  paymentApprove: (id) => `payment-access/${id}/approve`,
  sweepRun: () => "sweep/runs",
  eddComplete: (id) => `bsa/edd/${id}/complete`,
  supportReferral: () => "referrals",
  examRequest: () => "exam-requests",
  examInspect: (id, subject) => `exam-requests/${id}/inspect?subject_ref=${encodeURIComponent(subject)}`,
  examWorkingCopy: (id, subject) => `exam-requests/${id}/working-copy?subject_ref=${encodeURIComponent(subject)}`,
  examReview: (id, subject) => `exam-requests/${id}/review?subject_ref=${encodeURIComponent(subject)}`,
  examRelease: (id, subject) => `exam-requests/${id}/release?subject_ref=${encodeURIComponent(subject)}`,
};
// EDD file ids carry the client id and the category, so they run longer.
const ID = /^[A-Za-z0-9_:-]{1,160}$/;

/**
 * One staff write, as `person`. Returns the core's status and body whatever
 * they are, so a 409 ("already reviewed", "the recommender cannot decide")
 * reaches the screen in the core's own words.
 */
export async function coreStaffWrite(person, kind, id, payload, idempotencyKey, subject) {
  const pathFor = STAFF_WRITES[kind];
  if (!pathFor) throw new Error(`not a staff write: ${kind}`);
  const validId = ["examRequest", "supportReferral"].includes(kind) ? /^[A-Za-z0-9_:-]{1,200}$/ : ID;
  if (!validId.test(id)) return { status: 400, body: { detail: "that is not a record id" } };
  if (!BASE_URL) {
    throw new CoreApiError(503, { detail: "CORE_API_URL is unset. See ui/README.md." });
  }
  if (!person?.core_token) {
    return { status: 403, body: { detail: "your staff account has no core token; ask an administrator" } };
  }
  const res = await fetch(`${BASE_URL.replace(/\/$/, "")}/${pathFor(id, subject)}`, {
    method: "POST",
    headers: {
      "X-Api-Key": person.core_token,
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body: body ?? { detail: `core API responded ${res.status}` } };
}
