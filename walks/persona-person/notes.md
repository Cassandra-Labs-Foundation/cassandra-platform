# What remains unverified

No live run on 2026-12-25. The missing-key run used denied network access and Deno reported the whole flow ignored. Formatting, lint and type checking succeeded. No demo or Persona request was made.

## Basis for the checks

- Lorenzo chose Persona for people only. The core’s simulated answer cannot satisfy an independent check. Persona’s own Sandbox action exercises the real API but verifies no real identity. A test approval cannot establish production clearance or approve a bank application.
- Nichol and Steff supply the owner and separate reviewer. The checklist explicitly dates the business check. Applying that requirement to Ana’s screen is an inference. The analyst, handoff, decline follow-up and exact evidence a reviewer needs are builder assumptions. No actual TFE output was available.
- The builder proposed a reference, a decision, its time, a test label and no duplicate inquiry. These have partial independent support in core/core-api.yaml at 8d45e6f, under the entity verifications route and Verification schema. The walk maps Persona declined to core denied and completed to pending. It compares final provider_checked_at to Persona’s decisioned-at by instant. A pending timestamp records a check, never a decision.
- For an unchanged inquiry the test accepts the existing check or the specific already-filed conflict, then requires unchanged history. Same-key retries must replay the original result. A new key after a decision must file exactly one additional row. Treating every subsequent refresh as the same inquiry and expecting 404 for another partner are provisional choices.

## Limits

- FORM_PATH was a guess when the walk was written. The core now has that route and shape (post_verification_link in core/core-api.yaml), so only the comment and the step name changed. The step checks the association claimed by core. It cannot prove the link opens the correct form, delivery, completion by Ana, or the absence of an extra inquiry never exposed to core.
- The history projection at this revision omits provider_reference and screening_reference. The test requires them on the POST and stored rows, and matches history by verification ID. Reviewer access to the full file and subsequent action remain untested. The partner token represents TFE, without an individual analyst login.
- The local Persona OpenAPI bundle dated 2026-09-29 supplies the action sequence and response fields. Sandbox substitutes a sample name, so the checks follow the entity ID and inquiry ID. They cannot establish a name match. The template must allow a completed inquiry to remain undecided. The test checks that state directly before refreshing core. It assumes the decision is available on the next request.
- No business verification, account opening, real messages or live clearance are in scope.

## Future demo run

The flow is core/verifier/flows/persona_identity.test.ts. The harness needs DEMO_API_KEY, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for the same demo, plus CONTRACT_API_URL if overriding the default. Configure that demo for Persona Sandbox and use PERSONA_SANDBOX_KEY for the same Sandbox only. The test sends that key exclusively to perform-simulate-actions.

Run `scripts/flow.sh --no-deploy -f "Persona Sandbox"`. Missing credentials ignore the flow. An explicit provider-not-configured response stops setup with NOT RUN and a nonzero exit before any case passes. Other unexpected responses fail. The harness revokes test tokens. The isolation step temporarily reassigns only its newly created test person to a temporary partner, restores ownership and removes that partner. The temporary partner is marked offboarded, as in the transfer, ACH and role flows. A second active partner makes the core refuse every staff token on the instance, which failed this step and would have locked out other staff while it ran. Run-specific demo evidence and Sandbox inquiries remain on file.

## Checked against Persona's published spec, 2026-12-25

By the builder (Claude Code), once, outside the repository. The spec is persona-id/persona-openapi, version 2026-09-29, commit cd55ea9. It is not committed here.

- Each request the entry builds was validated against the published request schema: look up by reference, start, read, and one-time link. All fit. Only the name, birth date, template and reference are sent.
- Persona's own published examples were passed to the entry's reader, with the status changed to each of the eight documented values. An unknown status, another reference, another inquiry and a decision without a time were refused.
- No network, server or stand-in for Persona was used. This shows the shapes agree with the document. It does not show that Persona behaves as documented.

## Fix round after the first review, 2026-12-25

By the builder, outside the repository, with the reviewer's throwaway local responder answering in Persona's place on a private Postgres. That is not Persona and not the demo.

- The whole flow above passed there, including the isolation step that had failed.
- An inquiry missing at Persona, nine errors that must not count as missing, four simultaneous requests for a new inquiry, refused form links and 36 name pairs behaved as the core README says. Two pairs that had matched wrongly no longer do: "Ana M." with "Anam", and "C. Ruz" with "Cruz".
- The person's record and the identity evidence were read at 1440 and 390 px for each status.

## Unverified until a Sandbox key exists

- Everything in the flow above, on the demo.
- That Persona returns our `reference-id` on every read. The spec still accepts it on creation but marks it deprecated in favor of an account reference. If it does not come back, the core refuses the answer and records nothing.
- That a new inquiry is found by reference at once. The lookup is a second line of defense after the shared key.
- Which name Sandbox returns. The core expects a mismatch and records `details_match` false.
- Persona creates an account for each inquiry by default. Whether TFE wants one per person instead is a setting to choose with the template.
- That Persona answers a missing inquiry with 404 and the title "Record not found", as its spec shows. Any other wording is treated as no usable answer, and the person stays blocked.
- What Persona returns for an inquiry redacted there. If our `reference-id` is gone from it, the core refuses the answer and the check stays open.
- Which error Persona gives when a link is asked for too late. The core reads the inquiry's status to say why.
