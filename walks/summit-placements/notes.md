# Summit Bio acceptance notes

Written independently by Codex on 2026-12-25 UTC from the client Word source, a goal coordinator's brief and existing test conventions at 4fdbd7e. Provisional and unverified. No application was opened, no credential files inspected and no live requests made by the author. All code is for integration under walks/summit-placements/.

## Independent jobs

- access-walk.md, access.ts and access-staff.cjs cover limited existing-customer access without a receipt, sweep or payment. The access-only launch adds a separate held applicant. The source does not specify these access mechanics. The bank must substantiate the resolution and its linkage to each login outside this test. Ownership by itself cannot confer a signing role.
- walk.md, check.ts and staff.cjs cover the independently funded demo and the first four sweep steps, first through authenticated API calls, then optionally through staff sign-in for the actual bank action. Staff see their own seat and the saved result after reloading. The separate signed-in staff action uses the same case prepared in that run. It cannot count as Dan's customer experience.
- The API exports makeSummit(), unsigned(s), signed(s), exclude(s, enrollmentId), placeOnce(s) (also exported as place) and read(s, runId) for the existing scored harness. Always call s.close() in finally after successful setup. The helper handles setup failures. Never serialize the object or personal tokens. A single bank action is followed by independent reads. Do not retry an uncertain write or replay a confirmed action. Duplicate submission behavior remains untested. Preserve original check counts, controls, gaps and scope.

## Integration

Use the project's isolated launcher, dedicated demo API and project, real Supabase sign-in, test credentials and existing cleanup rules. Set SUMMIT_POST_PILOT_DEMO=1 and CONTRACT_SINGLE_SEND=1. Run deno test -A walks/summit-placements/access.ts and separately deno test -A walks/summit-placements/check.ts. Require each selected test to register and execute. Set SUMMIT_STAFF=1, CONSOLE_URL to the isolated local console and PW to the absolute Playwright package for each corresponding browser case. Follow the shared browser-profile rules and route browser work to a dedicated authorized worker. Never use a shared browser or production project.

These are proposed HTTP contracts, database field names and UI labels. Adjust paths, names and rendering mechanics to the reviewed spec without weakening the job. The absent walks/bright-funding directory at this revision was covered by bright_inbound.test.ts and bright_wire_staff.ts for mechanics. For the scoped ledger check, adapt the independent bank posting read to the actual persistent ledger shape. A list of proposed allocations, a repeated account total or a returned success code alone cannot establish balanced postings. If proof is missing, leave the check red.

## Assumptions to resolve with Lorenzo and the bank

- Are Dan and Lily existing authorized account signers? What independent process validates the bank-held resolution, identity linkage and individual scope? The 60/40 ownership, signing copy, registration sequence and sweep-only roles are E2E assumptions. The separate sign-in helper uses real password and TOTP and cleans up temporary users. The bank's legacy account decision proves no independent KYC or KYB.
- Does the sponsor approve the example network and cap, disclosure version, customer signature method, exclusion procedure, return timing, accounting treatment and operational cutoff? The script uses a same-day example and a manual bank run for the current UTC date. The draft's sample values provide no actual insurance, bank relationship or release authorization.
- The Series A sender name, domestic activity, $1.2 million per-wire limit and payroll assumption are setup data. The test only records a labeled bank receipt on the demo ledger. No external screening, approval of a wire limit, provider evidence or cash receipt in the real world follows.
- Must TFE see read-only account details? This first walk assumes no TFE action and a bank-only detailed register. The script tests that TFE cannot direct the sweep even with valid inputs.
- Does a freeze suspend sweep access or end it? The access check, extended on 2026-12-25 by the independent reviewer, provisionally assumes it suspends access and that the earlier approval counts again after release. Whether a session opened before the freeze resumes is left undecided. The case uses a labeled fraud hold on the run's own account and does not cover recording, claiming or approving while an account is frozen.

## Explicit gaps

No customer-facing browser journey, real overnight wait, scheduled cutoff execution, network report, external settlement, insurer determination, legally approved text, external identity validation, counsel approval, brokered deposit determination, signed original, actual report filing, three-way reconciliation, exception ownership, later payment, return or interest proof is supplied. The separate staff job covers only the local signed-in console. Until confirmed on the real deployed demo surface the implementation remains unverified. Real network and legal obligations must stay separate even after a demo pass.
