// KYC (cards 39-42): one adapter, several providers, an OFAC floor under all
// of them.
//
// The adapter is the seam (card 42): every provider — real or simulated —
// answers the same question the same way, so swapping providers never touches
// the verification flow. In the demo slice all three are deterministic sims.
// Their results are labelled simulated and can never release an identity hold.
// Real provider evidence comes only through verification_provider.ts, which
// refuses until a provider's settings exist.
//
// OFAC is a FLOOR control (card 41): it runs on every path and its verdict
// cannot be overridden — not by a full-trust partner attestation, not by a
// forced simulation outcome, not by provider choice. Every run leaves a
// CG-OFAC-01 control_result even on a clean pass: a screen that leaves no
// evidence is indistinguishable from a screen that never ran.
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  apiError,
  claimIdempotency,
  idempotencyInProgressResponse,
  internalErrorResponse,
  isNonEmptyString,
  jsonResponse,
  notFoundResponse,
  parseJsonBody,
  serviceUnavailableResponse,
  sha256Hex,
  storeIdempotencyResponse,
  validationError,
  type ValidationErrorItem,
} from "./lib.ts";
import { scopeToPartner } from "./ownership.ts";
import { provenanceFor, raiseAlert } from "./bsa.ts";
import { startRetentionFor } from "./retention.ts";
import { type PartnerContext } from "./auth.ts";
import { screenSender } from "./sdn.ts";
import {
  askVendor, type ConfiguredVendor, configuredVendor, type Inquiry, InquiryMissing, ProviderRefusal, type ProviderReceipt,
  vendorFormLink, type VerificationSubject,
} from "./verification_provider.ts";

interface KycDecision {
  decision: "approved" | "denied";
  raw: Record<string, unknown>;
}

type Provider = (entityName: string, simulate: string | null) => KycDecision;

// Card 40: sims force outcomes. Absent a forced outcome the sims approve —
// the interesting denials in the demo come from the OFAC floor below.
const simProvider = (name: string): Provider => (_entityName, simulate) => ({
  decision: simulate === "deny" ? "denied" : "approved",
  raw: { provider: name, simulated: simulate ?? "default" },
});

const PROVIDERS: Record<string, Provider> = {
  alloy: simProvider("alloy"),
  socure: simProvider("socure"),
  middesk: simProvider("middesk"),
};
const DEFAULT_PROVIDER = "alloy";
const TRUST_LEVELS = ["full", "partial", "none"];

// Sandbox OFAC list: any entity whose name carries the SDN test marker hits.
function ofacScreen(entityName: string): "clear" | "hit" {
  return /\bSDN\b/i.test(entityName) ? "hit" : "clear";
}

/** POST /entities/{id}/verifications — run KYC through the adapter. */
export async function postVerification(
  req: Request,
  entityId: string,
  db: SupabaseClient,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const raw = await parseJsonBody(req).catch(() => null);
  const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};

  const errors: ValidationErrorItem[] = [];
  const provider = isNonEmptyString(body.provider) ? body.provider : DEFAULT_PROVIDER;
  // A real provider runs when the caller names one that is configured here.
  // `independent` asks for provider evidence or a plain refusal, never a sim.
  const independent = body.independent === true;
  const vendor = isNonEmptyString(body.provider) && body.simulate == null && body.attestation == null
    ? configuredVendor(provider)
    : null;
  if (body.independent !== undefined && typeof body.independent !== "boolean") {
    errors.push({ type: "invalid_value", field: "independent", message: "must be true or false" });
  }
  if (independent && (body.simulate != null || body.attestation != null || !isNonEmptyString(body.provider))) {
    errors.push({
      type: "invalid_value",
      field: "independent",
      message: "name the provider, without a simulation or attestation",
    });
  }
  // Starting over is asked for by name, so a repeat can never open one unseen.
  if (body.new_inquiry !== undefined && (typeof body.new_inquiry !== "boolean" || !(vendor || independent))) {
    errors.push({
      type: "invalid_value",
      field: "new_inquiry",
      message: "must be true or false, on a check by an outside provider",
    });
  }
  if (!vendor && !independent && !Object.hasOwn(PROVIDERS, provider)) {
    errors.push({
      type: "invalid_value",
      field: "provider",
      message: `must be one of: ${Object.keys(PROVIDERS).join(", ")}`,
    });
  }
  const simulate = isNonEmptyString(body.simulate) ? body.simulate : null;
  if (simulate !== null && simulate !== "approve" && simulate !== "deny") {
    errors.push({ type: "invalid_value", field: "simulate", message: 'must be "approve" or "deny"' });
  }
  const attestation = body.attestation && typeof body.attestation === "object"
    ? body.attestation as Record<string, unknown>
    : null;
  let trustLevel: string | null = null;
  if (attestation) {
    if (!isNonEmptyString(attestation.trust_level) || !TRUST_LEVELS.includes(attestation.trust_level)) {
      errors.push({
        type: "invalid_value",
        field: "attestation.trust_level",
        message: `must be one of: ${TRUST_LEVELS.join(", ")}`,
      });
    } else {
      trustLevel = attestation.trust_level;
    }
  }
  if (errors.length) return validationError(requestId, errors);

  const { data: ent, error: selErr } = await scopeToPartner(
    db.schema("core").from("entity").select("id, type, name, status").eq("id", entityId),
    ctx,
  ).maybeSingle();
  if (selErr) return internalErrorResponse(requestId, selErr);
  if (!ent) return notFoundResponse(requestId, "entity", entityId);
  const entity = ent as Record<string, unknown>;
  if (vendor) return await providerVerification(req, entity, vendor, body.new_inquiry === true, db, requestId, ctx);
  if (independent) return providerNotConfigured(provider, requestId);

  // ---- the OFAC floor: first, always, and decisive ----
  const ofac = ofacScreen(String(entity.name ?? ""));
  const verificationId = `ver_${crypto.randomUUID()}`;
  const entityHash = await sha256Hex(entityId);

  // BSA-21: a CIP verification record retains 5 years from when it was MADE,
  // and an OFAC screen result retains 10 years. Hooked here because this is
  // the point the record comes into existence.
  try {
    await startRetentionFor(db, "cip_verification", verificationId, new Date(), "core", ctx);
    await startRetentionFor(db, "ofac_blocked", verificationId, new Date(), "core", ctx);
  } catch (retErr) {
    console.error(`verification retention clock failed: ${retErr}`);
  }

  const { error: crErr } = await db.schema("core").from("control_result").insert({
    id: `cr_${crypto.randomUUID()}`,
    // the only control_result writer that omitted this: OFAC evidence landed
    // as `unknown` for every caller, so it could never support a coverage claim
    provenance: provenanceFor("core", ctx),
    control_id: "CG-OFAC-01",
    decision: ofac === "hit" ? "reject" : "pass",
    event: verificationId,
    subject_ref: entityId,
  });
  if (crErr) return internalErrorResponse(requestId, crErr);

  let status: "approved" | "denied";
  let providerRaw: Record<string, unknown>;
  if (ofac === "hit") {
    status = "denied";
    providerRaw = { skipped: "ofac floor denied before provider ran" };
    await raiseAlert(db, {
      ctx,
      alertType: "ofac",
      entityHash,
      causeType: "verification",
      causeId: verificationId,
      details: `OFAC hit during verification (entity=${entityId}, verification=${verificationId})`,
    });
  } else if (trustLevel === "full") {
    // full-trust partner attestation stands in for a provider run — but never
    // for the screen above
    status = "approved";
    providerRaw = { attested_by: attestation?.partner ?? null, trust_level: trustLevel };
  } else {
    const run = PROVIDERS[provider](String(entity.name ?? ""), simulate);
    status = run.decision;
    providerRaw = run.raw;
  }

  const row: Record<string, unknown> = {
    id: verificationId,
    // WHO was verified. The 201 below has always returned this field; until
    // 20260727000100 there was no column to put it in, so the handler told the
    // caller which member it verified and then forgot. 179 rows had to be
    // recovered from event payloads to answer a question this row should have
    // answered itself.
    entity_id: entityId,
    type: "kyc",
    provider,
    provider_result: JSON.stringify(providerRaw),
    status,
    trust_level: trustLevel,
    ofac_result: ofac,
    match_status: ofac === "hit" ? "match" : "no_match",
    // CIP evidence carries its provenance like every other evidence row; it
    // was omitted here, so verifications read back as 'unknown' under any
    // credential (caught by the contract suite, D5-A15)
    provenance: provenanceFor("core", ctx),
  };
  const { error: insErr } = await db.schema("core").from("verification").insert(row);
  if (insErr) return internalErrorResponse(requestId, insErr);

  const { error: evtErr } = await db.schema("core").from("event").insert({
    id: `evt_${crypto.randomUUID()}`,
    code: `verification.${status}`,
    type: "verification",
    resource_id: verificationId,
    entity_hash: entityHash,
    payload: { entity_id: entityId, provider, ofac_result: ofac, trust_level: trustLevel },
    created_at: new Date().toISOString(),
  });
  if (evtErr) console.error(`event emit failed (verification.${status}): ${evtErr.message}`);

  return jsonResponse({
    id: verificationId,
    entity_id: entityId,
    type: "kyc",
    provider,
    status,
    trust_level: trustLevel,
    ofac_result: ofac,
    evidence_kind: ofac === "hit" ? "sanctions_stop" : trustLevel === "full" ? "partner_attested" : "simulated",
    created_at: new Date().toISOString(),
  }, 201, requestId);
}

const providerNotConfigured = (provider: string, requestId: string) =>
  apiError(503, "verification_provider_not_configured", requestId, {
    detail: `No independent check ran. ${provider} is not set up on this instance.`,
  });

/** Why this provider cannot check this subject for this caller, or null. */
function unsuitable(
  vendor: ConfiguredVendor, entity: Record<string, unknown>, provenance: string, requestId: string,
): Response | null {
  if ((vendor.environment === "live") !== (provenance === "production")) {
    return apiError(409, "verification_environment_mismatch", requestId, {
      detail: `${vendor.name} is set to its ${vendor.environment} environment, which cannot supply ${provenance} evidence.`,
    });
  }
  if (!vendor.vendor.kinds.includes(String(entity.type))) {
    return apiError(409, "verification_provider_unsuitable", requestId, {
      detail: `${vendor.name} does not check a ${entity.type}.`,
    });
  }
  return null;
}

/** The provider says it has no such inquiry. What that means for our record, and what to do. */
const inquiryMissing = (vendor: ConfiguredVendor, inquiry: Inquiry, requestId: string) =>
  apiError(409, "verification_inquiry_missing", requestId, {
    detail: `${vendor.name} says it has no inquiry ${inquiry.provider_reference}. Nothing was recorded. ` +
      (inquiry.closed_at
        ? "What is already on file stays. To check this person again, ask with new_inquiry and a new Idempotency-Key."
        : "The check is still open here. To close it as expired and start a new one, ask with new_inquiry and a new Idempotency-Key."),
  });

/**
 * One check by a real provider, after a real Treasury name screen.
 *
 * The provider may decide later, so asking again reads the same inquiry. The
 * database keeps one open inquiry per person, and its id is both the key and
 * the reference sent to the provider. Neither a retry nor two requests at
 * once can start a second one. Any failure files nothing: no answer is not a
 * result.
 *
 * A request for a new inquiry is refused while one is open. The exception is
 * one the provider says it does not have, which could never be answered. That
 * one is closed as expired, with the provider's own answer as the reason.
 */
async function providerVerification(
  req: Request, entity: Record<string, unknown>, vendor: ConfiguredVendor, newInquiry: boolean,
  db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const entityId = String(entity.id);
  const provenance = provenanceFor("core", ctx);
  const refusal = unsuitable(vendor, entity, provenance, requestId);
  if (refusal) return refusal;
  const key = req.headers.get("Idempotency-Key")?.trim();
  if (!key || key.length > 200) return apiError(400, "idempotency_key_required", requestId);

  const core = db.schema("core");
  const read = await core.rpc("identity_subject", { p_entity: entityId });
  if (read.error || !read.data) return internalErrorResponse(requestId, read.error);
  const { read_at, status: _status, ...details } = read.data;
  const subject = details as VerificationSubject;
  const missing = Object.entries(vendor.vendor.needs)
    .filter(([field, shape]) => !shape.test(String(subject[field as keyof VerificationSubject] ?? ""))).map(([field]) => field);
  if (missing.length) {
    return apiError(409, "verification_details_missing", requestId, {
      detail: `${vendor.name} cannot check this person without a usable ${missing.join(" and ")}. A date is YYYY-MM-DD.`,
    });
  }
  // The details are part of the claim. After an edit the same key conflicts
  // instead of returning the decision made on the earlier details.
  const path = "POST /entities/{id}/verifications";
  const hash = await sha256Hex(JSON.stringify([path, vendor.name, vendor.environment, subject, newInquiry]));
  const claim = await claimIdempotency(
    db, ctx.idempotencyScope, key, hash, `ver_${crypto.randomUUID()}`, path,
  );
  if (claim.kind === "conflict") return apiError(409, "idempotency_key_reused", requestId);
  if (claim.kind === "in_progress") return idempotencyInProgressResponse(requestId);
  if (claim.kind === "replay") {
    return jsonResponse(claim.responseBody, claim.responseStatus, requestId, { "Idempotent-Replayed": "true" });
  }
  const id = claim.transferId;

  const entityHash = await sha256Hex(entityId);
  let screening, receipt: ProviderReceipt | null = null;
  try {
    const list = await screenSender(subject.name);
    screening = {
      name: subject.name, matches: list.matches, checked_at: list.checked_at,
      published_at: list.primary.modified,
      list_version: `OFAC-SDN:${list.primary.sha256}:${list.aliases.sha256}`,
    };
  } catch (e) {
    console.error(`[${requestId}] sanctions screen: ${e instanceof Error ? e.message : "failed"}`);
    return serviceUnavailableResponse(requestId,
      "The current Treasury SDN list could not be used, so no check was recorded. Retry with the same Idempotency-Key.");
  }
  // The sanctions floor still comes first, whoever the provider is. Neither
  // screen can clear what the other one stopped.
  const matched = screening.matches.length > 0 || ofacScreen(subject.name) === "hit";
  if (matched) {
    if (!screening.matches.length) screening.matches = [{ uid: "", name: subject.name, alias: false }];
  } else {
    const open = () => core.rpc("open_provider_inquiry", {
      p_id: id, p_entity: entityId, p_provider: vendor.name, p_environment: vendor.environment, p_new: newInquiry,
    });
    let opened = await open(), closedMissing = false;
    if (opened.error?.code === "P4009") {
      const { data: held, error: heldErr } = await core.from("provider_inquiry")
        .select("id, attempt, provider_reference, closed_at").eq("entity_id", entityId).eq("provider", vendor.name)
        .eq("environment", vendor.environment).is("closed_at", null).maybeSingle();
      if (heldErr) return internalErrorResponse(requestId, heldErr);
      let missing: InquiryMissing | null = null;
      if (held?.provider_reference) {
        try {
          await askVendor(vendor, subject, held as Inquiry);
        } catch (e) {
          if (!(e instanceof InquiryMissing)) {
            console.error(`[${requestId}] verification provider: ${e instanceof Error ? e.message : "failed"}`);
            return serviceUnavailableResponse(requestId,
              "This person already has an open check, and the provider gave no usable answer about it. Nothing was changed. Retry with the same Idempotency-Key.");
          }
          missing = e;
        }
      }
      if (held && missing) {
        const lostId = `ver_${crypto.randomUUID()}`;
        const lost = { code: "verification.expired" };
        const { data: row, error } = await core.rpc("record_provider_verification", {
          p_id: lostId, p_entity: entityId, p_provider: vendor.name, p_provenance: provenance,
          p_entity_hash: entityHash, p_read_at: read_at, p_screening: screening,
          p_receipt: {
            id: held.provider_reference, inquiry: held.id, environment: vendor.environment, status: "expired",
            result: "inquiry_missing", checked_at: missing.checked_at, details_match: null, raw_sha256: missing.raw_sha256,
          },
          p_event: lost.code, p_hold_event: "ofac.hold.placed",
        });
        // Another request may have closed it first. Opening decides who goes on.
        if (error && !["23505", "P4009"].includes(error.code)) return internalErrorResponse(requestId, error);
        if (row) {
          closedMissing = true;
          await startCheckRetention(lostId, row.created_at, db, ctx);
        }
        opened = await open();
      }
    }
    if (opened.error?.code === "P4009") {
      return apiError(409, "verification_still_open", requestId, {
        detail: "This person already has an open check with this provider. Ask again without new_inquiry to read it.",
      });
    }
    if (opened.error) return internalErrorResponse(requestId, opened.error);
    const inquiry = opened.data as Inquiry;
    try {
      receipt = await askVendor(vendor, subject, inquiry);
    } catch (e) {
      if (e instanceof InquiryMissing) return inquiryMissing(vendor, inquiry, requestId);
      if (e instanceof ProviderRefusal && e.keyed && !inquiry.provider_reference) {
        // The provider would repeat this refusal under the same key. The next
        // request looks for the inquiry first, then starts it under a new key.
        const { error: retryErr } = await core.from("provider_inquiry")
          .update({ attempt: inquiry.attempt + 1, started_at: new Date().toISOString() })
          .eq("id", inquiry.id).eq("attempt", inquiry.attempt).is("provider_reference", null);
        if (retryErr) console.error(`[${requestId}] provider inquiry: ${retryErr.message}`);
      }
      console.error(`[${requestId}] verification provider: ${e instanceof Error ? e.message : "failed"}`);
      return serviceUnavailableResponse(requestId,
        (closedMissing ? "The earlier check was closed as expired, because the provider no longer has it. For the new one, t" : "T") +
          "he provider gave no usable answer, so no check was recorded. Retry with the same Idempotency-Key.");
    }
  }

  const status = receipt?.status ?? "denied";
  const event = {
    approved: { code: "verification.approved" },
    denied: { code: "verification.denied" },
    pending: { code: "verification.created" },
    expired: { code: "verification.expired" },
  }[status];
  const hold = { code: "ofac.hold.placed" };
  const { data: row, error } = await core.rpc("record_provider_verification", {
    p_id: id, p_entity: entityId, p_provider: vendor.name, p_provenance: provenance, p_entity_hash: entityHash,
    p_read_at: read_at, p_screening: screening, p_receipt: receipt, p_event: event.code,
    p_hold_event: hold.code,
  });
  if (error?.code === "23505" && receipt) {
    // Nothing new to file. Return the check already on file when it says the
    // same, and refuse when the provider has since changed a final answer.
    const { data: filed, error: filedErr } = await core.from("verification").select(PROVIDER_CHECK_COLS)
      .eq("entity_id", entityId).eq("provider", vendor.name).eq("environment", vendor.environment)
      .eq("provider_reference", receipt.id);
    if (filedErr) return internalErrorResponse(requestId, filedErr);
    const rows = (filed ?? []) as unknown as Record<string, unknown>[];
    const latest = rows.find((check) => check.status !== "pending") ?? rows[0];
    if (latest?.status === receipt.status) {
      const result = providerCheck(latest);
      await storeIdempotencyResponse(db, ctx.idempotencyScope, key, 201, result);
      return jsonResponse(result, 201, requestId);
    }
    return apiError(409, "provider_reference_reused", requestId, {
      detail: "A different answer is already on file under this reference, so nothing was recorded. " +
        "To check this person again, ask with new_inquiry.",
    });
  }
  if (error) return internalErrorResponse(requestId, error);
  if (row.ofac_result === "hit") {
    await raiseAlert(db, {
      ctx, alertType: "ofac", entityHash, causeType: "verification", causeId: id,
      details: `Treasury SDN name match during verification (entity=${entityId}, verification=${id})`,
    });
  }
  await startCheckRetention(id, row.created_at, db, ctx);
  const result = providerCheck(row);
  await storeIdempotencyResponse(db, ctx.idempotencyScope, key, 201, result);
  return jsonResponse(result, 201, requestId);
}

async function startCheckRetention(id: string, createdAt: string, db: SupabaseClient, ctx: PartnerContext) {
  try {
    await startRetentionFor(db, "cip_verification", id, new Date(createdAt), "core", ctx);
    await startRetentionFor(db, "ofac_blocked", id, new Date(createdAt), "core", ctx);
  } catch (retErr) {
    console.error(`verification retention clock failed: ${retErr}`);
  }
}

const PROVIDER_CHECK_COLS =
  "id, entity_id, provider, status, ofac_result, environment, provider_reference, provider_checked_at, " +
  "details_match, screening_reference, created_at";

/** A filed provider check as its caller sees it, new or already on file. */
function providerCheck(row: Record<string, unknown>) {
  return {
    id: row.id,
    entity_id: row.entity_id,
    type: "kyc",
    provider: row.provider,
    status: row.status,
    trust_level: null,
    ofac_result: row.ofac_result,
    evidence_kind: row.ofac_result === "hit" ? "sanctions_stop" : "provider",
    environment: row.environment,
    provider_reference: row.provider_reference,
    provider_checked_at: row.provider_checked_at,
    details_match: row.details_match,
    screening_reference: row.screening_reference,
    created_at: row.created_at,
  };
}

/**
 * POST /entities/{id}/verifications/{provider}/link
 *
 * The person fills in the provider's own form. This hands the caller a fresh
 * one-time link to it, for an open check on a person they may see. Whoever
 * holds the link can act as that person, so it is returned once and is never
 * stored, logged or kept for a replay.
 */
export async function postVerificationLink(
  req: Request, entityId: string, provider: string, db: SupabaseClient, requestId: string, ctx: PartnerContext,
): Promise<Response> {
  const raw = await parseJsonBody(req).catch(() => null);
  const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  if (!isNonEmptyString(body.provider_reference)) {
    return validationError(requestId, [{
      type: "missing_field", field: "provider_reference", message: "name the open check's provider_reference",
    }]);
  }
  const { data: entity, error: entErr } = await scopeToPartner(
    db.schema("core").from("entity").select("id, type").eq("id", entityId), ctx,
  ).maybeSingle();
  if (entErr) return internalErrorResponse(requestId, entErr);
  if (!entity) return notFoundResponse(requestId, "entity", entityId);
  const vendor = configuredVendor(provider);
  if (!vendor) return providerNotConfigured(provider, requestId);
  const refusal = unsuitable(vendor, entity as Record<string, unknown>, provenanceFor("core", ctx), requestId);
  if (refusal) return refusal;

  const { data: inquiry, error } = await db.schema("core").from("provider_inquiry")
    .select("id, attempt, provider_reference, closed_at").eq("entity_id", entityId).eq("provider", vendor.name)
    .eq("environment", vendor.environment).eq("provider_reference", body.provider_reference)
    .is("closed_at", null).maybeSingle();
  if (error) return internalErrorResponse(requestId, error);
  let url: string | null = null;
  if (inquiry) {
    try {
      url = await vendorFormLink(vendor, inquiry as Inquiry);
    } catch (e) {
      if (e instanceof InquiryMissing) return inquiryMissing(vendor, inquiry as Inquiry, requestId);
      console.error(`[${requestId}] verification form link: ${e instanceof Error ? e.message : "failed"}`);
      if (e instanceof ProviderRefusal && e.about_request) {
        return apiError(409, "verification_link_refused", requestId, {
          detail: `${vendor.name} refused to give a link, so this check may no longer be waiting for the person. ` +
            "Ask for the check again to see where it stands.",
        });
      }
      return serviceUnavailableResponse(requestId, "The provider gave no usable link. Try again.");
    }
  }
  if (!url) {
    return apiError(409, "verification_not_waiting", requestId, {
      detail: "No open check under this reference is waiting for the person. Ask for the check again to read its answer.",
    });
  }
  return jsonResponse({ provider_reference: body.provider_reference, url }, 200, requestId,
    { "Cache-Control": "no-store" });
}

// ---------------------------------------------------------------- reads

/**
 * What a verification read serves.
 *
 * `provider_result` is deliberately NOT here. It is the raw provider payload —
 * for a full-trust attestation it carries the attesting partner, and for a live
 * run whatever the vendor returned. Member Services needs the DECISION and the
 * OFAC outcome, not the vendor's body, and a projection that widens by accident
 * is how third-party PII leaves a system. The provider's reference and the
 * screen behind a check are read by staff on the application's identity file.
 */
const VERIFICATION_READ_COLS =
  "id, entity_id, type, status, method, result, provider, ofac_result, " +
  "match_status, trust_level, expires_at, provenance, created_at, evidence_kind, environment, " +
  "provider_checked_at, details_match";

/**
 * GET /entities/{id}/verifications
 *
 * core.verification has no partner_id, so it cannot be scoped directly. It is
 * scoped through the ENTITY instead: the caller must be able to see the member
 * before it can see what was run against them, and a partner who cannot see the
 * entity gets the entity's own 404 rather than an empty list. An empty list
 * would say "this member has never been verified", which is a different and
 * much worse claim than "no such member here".
 */
export async function getEntityVerifications(
  _req: Request,
  entityId: string,
  db: SupabaseClient,
  requestId: string,
  ctx: PartnerContext,
): Promise<Response> {
  const { data: entity, error: entErr } = await scopeToPartner(
    db.schema("core").from("entity").select("id").eq("id", entityId),
    ctx,
  ).maybeSingle();
  if (entErr) return internalErrorResponse(requestId, entErr);
  if (!entity) return notFoundResponse(requestId, "entity", entityId);

  const { data, error } = await db.schema("core").from("verification")
    .select(VERIFICATION_READ_COLS)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false });
  if (error) return internalErrorResponse(requestId, error);

  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  return jsonResponse({
    entity_id: entityId,
    verifications: rows,
    count: rows.length,
    // Says the quiet part out loud. 171 verification rows predate the entity_id
    // column (20260727000100) and could not be attributed to anyone: 170
    // estate_claimant rows verify a CLAIMANT rather than the member, and one
    // cip_documentary row points at an entity that does not exist. None of them
    // can appear in any member's list, so an empty or short list here is not
    // proof that nothing was run — and a compliance reader must not read it as
    // proof.
    unattributable_note:
      "verifications recorded before 20260727000100 may have no entity linkage " +
      "and cannot appear here",
  }, 200, requestId);
}
