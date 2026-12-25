# G14 review checks and limits

Independent provisional exercise by review_walk on 2026-12-25 UTC.
[Scenario 4](../../core/verifier/scenarios/s4_exam_record_request.test.ts)
requires the full Harbor record. **No scenario credit.** Preserve all
[19 API and 8 console positions](../harbor-request/notes.md), including
API 4, 15, 16, 18 and 19 and console 7 and 8. The overall 106/52 mapping
is unchanged. No scored replay, deployment or live result here.

## Assumptions to confirm with Lorenzo and RiverBank

- [Q13](../../core/verifier/scenarios/DECISIONS.md) leaves contents,
  access, format and timing open. Can an officer separately request just
  written in-app support contacts and the internal referrals for those
  questions? This exercise tests that limited filing only on labeled
  demo records. The default remains full. Never narrow an existing case,
  release part of the full case, or infer authority for other records.
  Check existing direct G16 reads separately. A limited request must
  never open a wider records view.
- Use the exact filing instant and preceding 90 elapsed UTC days. Both
  the question and its referral must fall inside the period for this
  example. Include unreferred questions. Refuse an entirely empty file.
  A choice on cross-boundary referrals, prior open activity and the
  nine-month-old transaction is still needed. This example does not
  measure the lower edge, simultaneous changes or larger populations.
- The reviewing investigator must inspect the exact copy and release
  it separately. Only the requesting officer downloads it. Are those
  the intended permissions? A token ID cannot establish the same
  human after a rotation. Confirm public evidence policy, retention,
  corrections and acceptable file format. Elapsed time runs to internal
  availability. There is no agreed SLA or proof of outside delivery.
- A full-file success still needs genuine identity, account approval,
  the original payment and alert, every other in-scope payment, alert,
  referral and contact, Win evidence and the approved older-case policy.
  Require the unedited seven-section file, both log checks and the
  signed-in actions on that exact case. No credit for missing sections,
  empty placeholders, a button, the limited file or a completion event.
  Do not call the legacy member export.

## Run order for the builders

1. Verify [support intake](../harbor-contacts/walk.md) first. Add
   explicit --harbor-review and --harbor-review-staff options to the
   [runner](../../scripts/scenarios.sh) and the [isolated staff
   launcher](../../scripts/bright-wire-staff.mjs). Both runs require
   CONTRACT_SINGLE_SEND=1. Use only the approved demo. Validate all four
   labeled staff logins and pass just the officer and investigator token
   IDs as HARBOR_OFFICER_ID and HARBOR_INVESTIGATOR_ID for attribution.
   No browser process receives API keys. Follow the shared testing
   and browser rules. Never retry an uncertain submission.
2. Run [check.ts](check.ts) red before the API build. Each [setup](cases.ts)
   creates fresh records with partner and analyst writes, including an
   unrelated company that had nothing at its own earlier cutoff. Its
   limited filing should expose lack of scope support initially. The
   officer files a full case and a separate limited one. Test the latter
   without relying on or changing any score. Move only the two disposable
   credentials created inside the isolation check and verify revocation
   after teardown. This checks authentication in a single deployment.
3. [Staff setup](staff.ts) runs [the screen check](staff.cjs) twice on
   the same isolated console. The signed-in officer files the limited
   request. API actions supply the full and empty controls and the later
   records. The investigator inspects both scopes, reviews only the
   limited file, reopens and releases it. The officer downloads it twice.
   Require a red run before UI changes. No money, provider, messaging,
   webhook sweep or external dispatch. Keep labeled records for audit.
   Reconcile an interrupted run by subject and request. Store run logs
   outside Git and verify no temporary credential remains active.
4. [Evidence checks](evidence.ts) compare original fields, the durable
   manifest, the two real download digests and the private access log.
   Use request-specific evidence for incomplete inspections too. The
   checks count access to file contents. Queue metadata, denied access
   auditing, other G16 views, public event projections and delivery sinks
   require separate verification. The saved source and exact bytes are
   checked across the run. Review database immutability, transaction
   failure, concurrency and retention separately.

## Proposed spellings for the unbuilt contract

Adapt selectors, field names, status names and routes to the eventual
spec without weakening the checks. The limited scope is written_support
on POST /exam-requests. On one case with subject_ref, POST inspect
records any missing sources, or returns a manifest ID, SHA-256 digest
and exact UTF-8 JSON text. POST review and POST release take that
reference and digest only. GET download supplies the attachment.
The inspected file has the original request, support_contacts and
referrals, with no mutable external URL. The separate exam_manifest
and exam_access reads are provisional private evidence sources. Keep
the purpose, requester, inspected copy and release history private.
No record.bulk_export.completed should issue for these cases. No
full-file evidence or production authorization follows from this walk.
