// The browser's JSON read proxy. Private attachments use the staff download route.
//
// Everything the UI reads goes through here so the API key stays server-side
// (see ../../../lib/coreApi.js). This handler deliberately does no mapping —
// it forwards an allowlisted read and returns the core API's own body, so a
// 400 from the core arrives at the client as that same 400 with its own error
// envelope intact, rather than as a 500 that hides which field was wrong.

import { staffFromRequest } from "../../../lib/staff";
import { seatCan } from "../../../lib/seats";
import { CoreApiError, coreGet } from "../../../lib/coreApi";

const CLIENT_READS = { sweep: "sweep.run", "sweep-access": "sweep.approve", "payment-access": "payment.approve" };

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ detail: "this proxy is read-only" });
  }

  const segments = Array.isArray(req.query.path) ? req.query.path : [req.query.path];
  const path = segments.join("/");

  // Parse from the raw URL rather than req.query: req.query has already merged
  // the catch-all `path` segments in among the real query params.
  const search = new URL(req.url, "http://localhost").searchParams;

  try {
    // A company file can include signed agreements and invoices. Both
    // individual copies and lists require the signed-in staff credential.
    const filing = /^exam-requests(?:\/|$)/.test(path);
    // A JSON round trip would change the reviewed bytes and log a download.
    if (filing && path.endsWith("/download")) {
      res.setHeader("Cache-Control", "private, no-store");
      return res.status(404).json({ detail: "Not available through the JSON proxy." });
    }
    const examWires = path === "wire-transfers" && search.has("request_ref");
    const inbox = path === "support/inbox";
    const examRecords = examWires || path === "bsa/alerts" || path === "support/contacts" || path === "referrals";
    const exam = filing || examRecords;
    // A client's sweep, and the bank-held resolutions and claims behind its
    // sweep and payment access.
    const client = path.match(/^accounts\/[^/]+\/(sweep|sweep-access|payment-access)$/)?.[1];
    // Names, owners and provider references behind one application.
    const identity = /^account-openings\/[^/]+\/identity-review$/.test(path);
    const staffOnly = inbox || exam || client || identity || path === "inbound-wires" || path === "account-openings" ||
      /^entities\/[^/]+\/(account-agreement|cash-permissions)$/.test(path) || /^documents(?:\/|$)/.test(path);
    const wires = /^wire-transfers(?:\/|$)/.test(path);
    if (staffOnly || wires) {
      res.setHeader("Cache-Control", "private, no-store");
      const person = await staffFromRequest(req);
      if (person) {
        if (exam && !seatCan(person.seat, "exam.read")) {
          return res.status(403).json({ detail: "Your seat cannot view exam requests." });
        }
        if (inbox && !seatCan(person.seat, "support.refer")) {
          return res.status(403).json({ detail: "Your seat cannot view the support inbox." });
        }
        if (client && !seatCan(person.seat, CLIENT_READS[client])) {
          return res.status(403).json({ detail: "Your seat cannot view a client's sweep or signing access." });
        }
        if (identity && !seatCan(person.seat, "opening.review")) {
          return res.status(403).json({ detail: "Your seat cannot view identity evidence." });
        }
        // coreGet forwards only the first value of each parameter.
        if (filing && search.getAll("subject_ref").length !== 1) {
          return res.status(400).json({ detail: "Choose one business." });
        }
        if (examRecords || inbox) {
          const subject = examWires ? "account_id" : "subject_ref";
          const filters = [subject, "limit", "after"];
          if (examRecords) filters.push("request_ref");
          if (!search.get(subject) || (examRecords && !search.get("request_ref")) ||
              [...search.keys()].some(key => !filters.includes(key) || search.getAll(key).length !== 1)) {
            return res.status(400).json({ detail: inbox ? "Choose one business." : "Choose one request and its subject." });
          }
        }
        if (!person.core_token) return res.status(403).json({ detail: "Staff credential unavailable" });
        return res.status(200).json(await coreGet(path, search, person.core_token));
      }
      if (staffOnly) return res.status(401).json({ detail: "Sign in to review staff records" });
      // Keep public demo wire statuses without exposing invoice references or notes.
      const body = await coreGet(path, search);
      for (const row of body.data ?? [body]) {
        if (row.limit_exception?.document_id) row.limit_exception = null;
      }
      return res.status(200).json(body);
    }
    // The core tells only staff whether a freeze stops an account, so a
    // signed-in person reads accounts with their own credential.
    if (/^accounts(?:\/[^/]+)?$/.test(path)) {
      res.setHeader("Cache-Control", "private, no-store");
      const person = await staffFromRequest(req);
      return res.status(200).json(await coreGet(path, search, person?.core_token || undefined));
    }
    return res.status(200).json(await coreGet(path, search));
  } catch (e) {
    if (e instanceof CoreApiError) return res.status(e.status).json(e.body ?? { detail: e.message });
    console.error("core proxy failed:", e);
    return res.status(502).json({ detail: "could not reach the core API" });
  }
}
