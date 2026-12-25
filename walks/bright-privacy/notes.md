# Bright privacy check limits

Lorenzo’s request in chat, as supplied to the independent walk writer on
2026-12-25, was “Go ahead and set up that goal for all four scenarios.
Start with Cedar Health and keep iterating until everything passes end to end.
You have my authorization to deploy to the demo environment and push after
independent review.”

This is a provisional companion to Bright opening step 7 and Bright agreement.
A review prompted the checking-consent case. The parent builder requested
the deposit-disclosure extension, citing TIS-01 in core/core-api.yaml.
The scenario source establishes Ana’s application, consent and signed
documents. It supplies no detailed notice workflow or real example.

## Assumptions requiring confirmation

- Ana can sign while pending. The demo membership eligibility determination
  is separate from checking approval. It supplies an actual membership ID
  for the deposit disclosure without creating a funded account.
- Checking permission is limited to the agreement. A separately captured
  electronic notice consent for the same business covers both the privacy
  notice and ordinary deposit disclosure. Neither another business’s valid
  consent nor an unrelated permission works, even after valid permission
  exists. A refused attempt leaves no receipt or success event.
- Email and E-SIGN require permission. Paper needs no electronic permission.
  The specific notices, other demo businesses, role assignments, filing
  sequence, timestamps and unchanged pending status are assumed. No legal
  sufficiency finding is intended.
- The API mechanics assume a consent-specific conflict for missing or
  inapplicable permission. Adjust the error names or record identifiers to
  the final interface while preserving the reason and evidence checks.

## Scope of verification

Place bright_privacy.test.ts in core/verifier/scenarios beside
bright_agreement.test.ts. Run through the Deno scenario harness against
the demo only. A skipped flow is unverified. The script uses real MFA,
application and staff API calls, and reads back the recorded evidence.
It closes Ana’s session and disposable login. The harness revokes staff
and partner keys. Labeled business, membership, template and audit records
remain on demo under the suite’s additive isolation convention.

The notice API records a staff assertion of demonstrated access for a
business. It cannot prove who gave that separate permission, what the
person saw or whether access was actually demonstrated. The channel
values test the saved record only. Neither external mail nor an actual
inbox, postal delivery, legal wording, long-term retention or correction
of a bad file is exercised. No real recipients or delivery addresses are
provided. The full opening, visual presentation and decision require
their own walks. No test, deployment or live verification was performed
by the walk writer.
