# TFE sponsor-bank scenarios: end-to-end evals

These four files turn the TFE scenarios for RiverBank into end-to-end tests against the deployed core, and `console_walk.cjs` walks the same steps as staff in the banking console. The point is to find gaps in the core and the console; open decisions do not block that. They use the same harness as `core/verifier/flows/`: real tokens minted per run, real API calls, and evidence read back from the database. Identity checks still use the demo provider simulations described below.

They are **evals, not regression tests**. Each step is one numbered step of a written scenario, split into **checks**, one per thing the step asks for. Each check ends as pass, gap (it failed and names a ledger entry below), blocked (a result it needed was not produced) or error (something that should work broke, or the test is wrong). They live outside `flows/` so a known gap never turns the regression suite (`scripts/flow.sh`) or the request/response shape gates red.

- [COVERAGE.md](COVERAGE.md): the results of the last run, written by `scripts/scenario_coverage.py`. Shows every check, passes that relied on a stand-in, and for each gap whether the routes it needs are built, designed (`x-proposed-paths`) or not in the spec. Do not edit by hand.
- [GAPS.md](GAPS.md): every failure, core and console, in one list tagged **core gap**, **console gap** or **both**, each with the build that would close it and a rough size. Generated; do not edit by hand.
- [CHECKLIST.md](CHECKLIST.md): the same checks as a checklist, core and console side by side, ticked where they pass, each open box naming its gap (T1, K1...), and the assumption written at every step where a decision is still open. Generated; do not edit by hand. A snapshot is in the Claude Doc "TFE scenarios: what works today" (rebuilt 2026-12-08 with the console walk).
- [DECISIONS.md](DECISIONS.md): the step-by-step analysis and the open decisions (Q1–Q15).
- `console_walk.cjs`: the console walk. A real headless Chromium opens the console (`CONSOLE_URL`, default cassandra-platform.vercel.app, bank charter) on the records the API run just created (each scenario keeps their ids as `facts`), and checks what staff can see and do. Since 2026-12-08 the console has staff sign-in, so the walk signs in as labelled test logins, one per seat (`node ui/scripts/staff.mjs add --test`, passwords in the untracked `ui/.env.e2e`). It takes the staff actions through the UI: it requires a fresh $60,000 wire over Bright Labs' recorded limit, submitted from Ana’s authenticated session, then the TFE analyst recommends declining it and the bank reviewer declines it from the console, so no money moves. (The records export control was held back on 2026-12-08 until the core produces a real export, G14.)

**Open decisions do not stop the tests.** Where the TFE team has not decided (Q1–Q13), each gap check tests what the scenario and framework v0.6 expect; `ASSUMPTIONS` in `support.ts` says what that is, and the checklist prints it at the step. If the team decides otherwise, change the assumption and the check together.

```bash
scripts/scenarios.sh                  # all four, against the core in .env.local
scripts/scenarios.sh -f "scenario 1"  # one scenario
ENV_FILE=/path/to/.env.local scripts/scenarios.sh   # from a worktree
PW=/path/to/node_modules/playwright scripts/scenarios.sh   # with the console walk
```

The console walk runs after a full run (not with `-f`) when Playwright is found: `PW`, or `ui/node_modules/playwright`. Without it the walk is skipped and the reports cover the core only.

The runner never deploys, and rebuilds COVERAGE.md at the end of every run (it exits non-zero while any gap is open; the report is the result). Each run writes labelled test data (`cass_test` tokens, `demo` provenance) to the demo core, as the flows do.

## Sources

| File | Scenario | Source |
|---|---|---|
| `s1_founder_account_opening.test.ts` | 1. Bright Labs founder account opening and payments | "Built-out scenarios 3_11.29.2026_Nichol and Steff.docx", scenario 1, and the RiverBank card in Notion |
| `s2_layered_ownership.test.ts` | 2. Cedar Health layered ownership (KYB) | same docx, scenario 2 |
| `s3_sweep.test.ts` | 3. Summit Bio sweep (post-pilot) | same docx, scenario 3 |
| `s4_exam_record_request.test.ts` | 4. Harbor Analytics record request | RiverBank card, fourth scenario page (2026-12-01) |

Control IDs are from Steff's framework v0.6 (2026-12-07).

**Cast mapping:**
- The client, acting through the TFE app, is a partner token.
- The TFE analyst is `pynthia_ops`, and the TFE compliance analyst adds `bsa_investigator`.
- The bank reviewer is `cu_admin`, and the bank BSA officer adds `bsa_officer`.
- Ana, Ben and Kate authenticate separately in the Bright walk. A pending session cannot access an account. Lily still has no client flow.

## Historical run

Baseline (2026-12-08 evening, demo core `jynsipdvrgqdkeqrlzcv`, console = a local production build of the console-gaps worktree at http://localhost:3104, not yet on Vercel): **core 107 checks, 53 pass (7 only through a stand-in), 54 gap; console 51 checks, 25 pass, 26 gap.** By gap: **3 core gaps, 0 console gaps, 15 both** ([GAPS.md](GAPS.md)).

| Scenario | Core checks | Core pass | Console checks | Console pass |
|---|---|---|---|---|
| 1 Bright Labs | 50 | 29 (4 stand-in) | 28 | 18 |
| 2 Cedar Health | 23 | 10 (1 stand-in) | 11 | 2 |
| 3 Sweep (post-pilot) | 15 | 5 (2 stand-in) | 4 | 2 |
| 4 Harbor | 19 | 9 | 8 | 3 |

Six of the seven console-only gaps (K1, K2, K3, K5, K6, K10) were built on 2026-12-08 and their checks pass: wires show on the account, the client's activity and their own page, with the limit exception; the Approvals queue names the client, payee, amount and reason for each held wire; the TFE analyst recommends and the bank seat decides from the wire page (the core refuses the recommender as decider); staff sign in, one login per person with their own core token; the record shows the OFAC result and check time; and the search re-reads the book once when it finds nothing. K7 (record export) was built too, then held back during the pre-push review: the core endpoint it called writes a `record.bulk_export.completed` event with no file, which would tell an auditor an export happened. It returns once the core produces the export (G14), so it now counts as a **both** gap. What is left on the console side needs core work too (the **both** list).

The run before the build (same day, console on Vercel at c5ad87d): console 49 checks, 12 pass; 7 console gaps. It found wires appeared nowhere, the queue listed raw ids, staff could not act or sign in, and the search missed clients created minutes earlier.

Earlier runs scored whole steps, not checks: before G1/G2, S1 passed 4 of 23 steps; after them, 8 of 24. The check-level runs also fixed two false passes (see DECISIONS.md), and the console walk two more of its own (an opening queue matched by the account id on the wire-hold list; a view log matched by the word "reviewed").

## Gap ledger

Each gap names its step, what the core does today, and the build that closes it. Every build starts in `core/core-api.yaml`, per the repo rule.

| # | Step(s) | Core today | Build that closes it |
|---|---|---|---|
| G1 | S1 11, S3 6 | On 2026-12-25 the [provisional API walk](../../../walks/bright-limits/walk.md) passed for separately approved demo companies. Wires use a bank snapshot per business, with a default $25,000 account cap when absent. | Confirm Q1, exercise the actual client flow and verify staff reads. |
| G2 | S1 13–15 | **Closed 2026-12-08 (deployed and verified live 2026-12-08).** `POST /payments/wire/{id}/limit-exception` (TFE analyst, `pynthia_ops`) and `/limit-exception/decision` (bank, `cu_admin`, someone other than the recommender). Approval re-runs the gate with the exception, then the normal two-approver path | — |
| G3 | S1 8–9, S2 8 | Business applications stay off the ledger until a bank reviewer approves. Incomplete ownership and outstanding EDD block release. | Verify each scenario with its own facts. |
| G4 | S1 3b, 4 and S2 3, end | The owning partner can record a verified trustee or control person. The focused sign-in walk also verified three pending client roles on 2026-12-25 UTC. | Verify each identity independently, then activate roles on approval and enforce wire authority (PAY-1, ONB-8). |
| G5 | S2 2, 4, 5, end | The live 2026-12-24 run traced indirect holdings, aggregated Sam’s shares and named John on the trust’s 27% line. | Confirm the Q4 assumptions with the bank. |
| G6 | S2 7 | Complex ownership triggers enhanced diligence and bank BSA officer review in the live demo. | Verify the bank’s preferred classification. |
| G7 | S1 2b, 4 and S2 6 | Cedar has its ownership exhibits and certification. On 2026-12-25 the demo also retained Bright’s formation certificate and board resolution with signer IDs, signed text, partner-supplied signing time and server receipt. | Confirm accepted file types and signature policy. A filed copy grants no authority. |
| G8 | S1 10 | Separate demo receipts passed on 2026-12-25 with SDN name checks and cumulative comparison. The scored application remains blocked. | Verify after genuine Bright approval and confirm screening scope with the bank. |
| G9 | S1 11b | Built 2026-12-25, not deployed: operations file a verified contact, then a call with its evidence, and attach it to the wire. The missing-contact receipt still documents no call (PAY-2). | Verify the contact on file and the actual call for a new or changed beneficiary |
| G10 | S1 6 | The 2026-12-25 demo retained the LOW rating, written rationale, round, payroll, vendor geography and per-wire limit. Legacy text descriptions remain readable. | Confirm risk criteria and separately enforce the limit in G1. |
| G11 | S1 5, 5b, 17b | A permission records the company but not the person who gave it; the client cannot revoke it; views through it are not logged | `granted_by`, a client revoke route, and a view log (SEC-8). Note: v0.6 keeps investor sharing off in the pilot |
| G12 | S1 1 | **Closed 2026-12-20 (deployed and verified live 2026-12-20).** An entity can carry a `business_type`; `POST /entities` refuses one that is on the bank's list (`core.restricted_business_type`) with a validation error of type `restricted_business_type`, creates nothing and records `entity.eligibility.refused`. The list holds the three types the framework draft names (money services business, third-party payment processor, cannabis-related business); RiverBank has not supplied its own (Q11). Still open: no route for the bank to change the list (rows are added by migration), and the wider eligibility screen (consumers, sole proprietors, non-US entities) is not built | RiverBank's list; a write route for it if the bank is to change it without a migration |
| G13 | S3 all | No sweep product. The `/sweep/...` routes in the test are placeholder names, not in the spec | Post-pilot. Declare the operations in the spec first |
| G14 | S4 1–5 | No client-record request or export (the cash examiner package is cash-only; `POST /members/{id}/records/export` logs purpose and requester but exports nothing). `/exam-requests` in the test is a placeholder name | Exam request, export, log, release and fulfilment time (TST-6). Shape waits on Q13 |
| G15 | S1 7 | The 2026-12-25 demo verified the pending administrator’s consent, electronic delivery, exact version, signed copy and separate timestamps. | The signed-in local staff screen reopened the signed checking copy. Confirm bank terms and signature policy, applicant screens and the hosted console. |
| G16 | S4 2 | The bank seat can read an entity, its checks, an account and a payment by id, but cannot list a client's payments, alerts, referrals or support contacts. The routes in the test are placeholder names | Client-level reads for the bank seat, or none if the bank reads only through TFE's released export (Q13) |

Not covered by the core on purpose: Win's answers (S1 16–17). Win is the app's AI layer, and v0.6 keeps it off in the pilot. Step 17 still checks the data boundary under it.

## Completion goal opened 2026-12-24

Lorenzo authorized demo deployment and pushes after independent review. Finish
Cedar Health first, then Bright Labs, Harbor Analytics, and Summit Bio. Require
all 106 original core checks without substitutes, all corresponding signed-in
console workflows on the demo, and passing regression checks. Latest full
baseline at kickoff was the 2026-12-21 live API report in COVERAGE.md. The demo
already includes the restricted-business change. Keep that change when deploying.

The 2026-12-24 focused Cedar Health run passed both roles and the stronger
ownership trace against the demo API. The [provisional document walk](../../../walks/cedar-documents/walk.md)
also passed its exhibit and certification checks. The partner files a text
attestation identifying the control person. See [the limits](../../../walks/cedar-documents/notes.md).
The demo core reached 22/22 and the signed-in local console reached 12/12 after adding [bank approval](../../../walks/cedar-approval/walk.md). The hosted console remains unverified because Vercel returned HTTP 402. Next, Bright Labs. The 2026-12-24 API checks run per scenario passed 73/106 overall, including 36/50 Bright Labs, 10/19 Harbor, 5/15 Summit and 22/22 Cedar. These include provisional substitutes in Bright Labs and Summit. The shared generated reports still reflect December 21 pending a complete combined run. See
[the provisional roles walk](../../../walks/cedar-roles/walk.md) and
[the discussion log](discussion-log.md) for sources, evidence and pending work.

Open for final acceptance: the existing demo KYC adapters in kyc.ts are
simulations even where the scenario score does not flag a stand-in. Verify with
real provider test environments before claiming zero substitutes.
The [walk notes](../../../walks/cedar-roles/notes.md) document how the checks were strengthened.

Cedar pre-push review on 2026-12-24 used the provisional walks and identified two
minor console improvements for Lorenzo to consider. See the [log](discussion-log.md)
for release evidence. Company verification still needs independent confirmation
alongside provider checks. The account opening itself does not prove KYB.

2026-12-25 UTC. Latest combined run on 424455c is in the private evidence
archive linked by [the log](discussion-log.md). Demo API 73/106 including six
substitutes, signed-in local UI 38/52. Cedar 22/22 and 12/12, Bright 36/50
and 20/28, Harbor 10/19 and 4/8, Summit 5/15 and 2/4. The independent review
passed. That review preceded the reporting and retention changes below.

The [reporting regressions](../../../walks/reporting-completeness/walk.md) passed
on the demo on 2026-12-25 UTC. The [dashboard and disposal walk](../../../walks/heartbeat-and-disposal/walk.md)
also passed against the deployed demo. The release history follows.

The 2026-12-25 full suite identified a separate retention sweep timeout
and a repeat cold heartbeat failure. The deployed [dashboard](../../supabase/functions/api/dashboard.ts)
has since passed focused verification with a bounded retry. The [retention sweep](../../../walks/retention-sweep/walk.md) now writes audit events in a batch and passed the focused demo checks. The 2026-12-25 UTC demo flow suite passed all 216 enabled tests at 3d864e3. See [the log](discussion-log.md).

## Release on 2026-12-25 UTC

The independent reviewer returned READY for 29122e1. GitHub now has this
commit on codex/tfe-scenarios-full. Main remained at d31cb42. The deployed
demo API matched the candidate before and after the push. Full regression
passed on the candidate. The combined pre-push run reached 73/106 API
including six substitutes and 38/52 console checks. Cedar passed 22/22 and
12/12. The hosted console still returned HTTP 402. Both signed-in consoles
used isolated local builds with the deployed demo API. The provider and KYB
limits above remain open. All affected post-push walks passed against the deployed demo API
and the signed-in local UI, including Cedar, Bright restricted business refusal
and eight focused flows. Other Bright gaps remain open.

Continue with Bright Labs from /private/tmp/tfe-scenarios-full. The private
review directory is
`~/Lorenzo/qa-evidence/Cassandra/cassandra-platform/2026-12-25-review-29122e1/`.
The sibling `2026-12-25-walk-check-29122e1/` contains the scenario records.
See [the release history](discussion-log.md).

## Acceptance backlog

Open on 2026-12-25 UTC. Lorenzo owns the accept-or-fix decisions below. No due
dates assigned. The source is the independent 29122e1 review. Its private report
and evidence are in the directory above, under `report.md` and `evidence/`.
The earlier 424455c review also flagged the “Payment Approvals” title, which
now covers account decisions. See [the release history](discussion-log.md).
The lists below are distinct from the generated scenario gaps.

### Candidate findings

| Severity and reach | Job | Follow-up |
|---|---|---|
| Major, uncommon | [Correct a controller](../../../walks/cedar-roles/walk.md) | A mistaken appointment cannot be revoked or replaced. Decide how to correct it, preserve the original audit trail and handle prior certifications. |
| Minor, normal | [Find Hill’s exhibits](../../../walks/cedar-documents/walk.md) | Hill reports no evidence even when its documents are filed under Cedar. Identify the application holding the exhibits. |
| Minor, normal | [Find held wires](../../../ui/src/pages/approvals.jsx) | Completed openings push waiting wires far below the initial view. Give staff a way to jump to pending decisions and name both kinds of approval. |
| Minor, normal | [Record a decision](../../../ui/src/components/OpeningQueue.jsx) | A two-paragraph reason overflows the default editor. Expand the field and clarify submission shortcuts. |

### Findings also present on the base

| Severity and reach | Job | Follow-up |
|---|---|---|
| Major, normal | [Check the two-day lookback](../../../walks/reporting-completeness/walk.md) | An entity match can predate a flag or cover multiple flags. Show a qualifying candidate within two days of each flag before claiming deadline compliance. |
| Major, normal | [Correct a Board pack](../../supabase/functions/api/complaints.ts) | A repeat delivery or trend can return fresh totals while its event retains the first payload. Reconcile revisions with saved evidence. |
| Major, normal | [Schedule a retention backlog](../../../walks/retention-sweep/walk.md) | The same first 100 records can occupy every sweep. Confirm that remaining eligible records can progress without premature disposal. |
| Minor, normal | [Complete company verification](../../../walks/cedar-approval/walk.md) | Cedar remains pending after account approval. Verify the company itself, signing authority and coverage status. Separately require real provider sandbox evidence for final acceptance. |
| Minor, uncommon | [Resolve a storage discrepancy](../../../walks/heartbeat-and-disposal/walk.md) | A spaces-only explanation can close a discrepancy. Require meaningful text and confirm the finding remains open on rejection. |

## Bright Labs opening, 2026-12-25 UTC

Codex integrated the provisional [opening](../../../walks/bright-opening/walk.md),
[sharing](../../../walks/bright-sharing/walk.md) and [wire](../../../walks/bright-wires/walk.md)
walks by independent author bright_walk. See [the assumptions](../../../walks/bright-opening/notes.md)
and [discussion log](discussion-log.md). The first change covers formation
and signer evidence and the expected activity file. Sign-in, authenticated
agreement, real provider receipts, funding, limits enforcement and consent
remain separate acceptance work. The previous combined scores predate these
stronger checks. Staff sign-in uses a local console backed by the demo.


The demo API retains all opening evidence in this first change. The 2026-12-25
Bright run preserved all 50 core obligations. Nine passed, two failed and 39
were blocked. The two missing routes cover the disclosure before application
and the written staff recommendation. The restricted business request still
returned 400. Source verification, authenticated client signing and sharing,
and all money movement remain open. No seed funds or substitute approver.
The original 22 Cedar API checks and the five affected live regression
flows passed. See [discussion log](discussion-log.md) for private evidence.
Run the console only for Bright with `node core/verifier/scenarios/console_walk.cjs s1`
after setting PW and CONSOLE_URL. The focused result is saved separately as
`.cache/scenario-coverage/console-focused.json` and never replaces the combined report.

Both the analyst and bank reviewer reopened the original certificate,
board resolution, named signers, signature and receipt times, funding and
payroll amounts, vendor geography, rating rationale and per-wire limit on
the signed-in local UI against the demo on 2026-12-25 UTC. The Bright
console recorded 7 passes, 4 gaps and 17 blocked checks. The four gaps
were pending company verification, three missing client roles, a missing
recommendation field and a missing signed agreement. The [mapping](../../../walks/bright-opening/notes.md)
compares all changed obligations with the earlier 73/106 baseline. The
private archive referenced in the log retains all 106 core and 52 UI
checks. Hosted verification remains blocked by Vercel. Next, Codex should
connect identity receipts and client sessions and complete disclosure
and staff recommendation, with separate review before any push.

The 2026-12-25 UTC documentation refresh reconciled the member page in the
[architecture inventory](../../../docs/architecture/system.json) with the
Bright opening changes at `0c34924`. Scenario results are unchanged.

Independent review passed G7 and G10 at `887e7d0` on 2026-12-25 UTC. The demo has the API changes, while GitHub’s feature branch remains at `29122e1`. Continue with Bright Labs client sessions and signing, then disclosures and recommendation. Use separate real demo flows for downstream work while provider receipts remain unavailable.

## Bright client sessions, 2026-12-25 UTC

The [provisional sign-in walk](../../../walks/bright-opening/sessions.md)
covers the sign-in portion of [step 4](../../../walks/bright-opening/walk.md).
Run `scripts/scenarios.sh --bright-sessions` with the existing demo environment.
The [script](bright_sessions.test.ts) runs independently of the scenario
scores. It does not open an account or contact a verification provider.

The [login helper](bright_clients.ts) creates labeled temporary users on
the demo only. It enrolls TOTP, signs out and signs in again with a fresh
code, then removes the users on teardown. Set SUPABASE_ANON_KEY in the
untracked environment or use the Supabase CLI with SUPABASE_ACCESS_TOKEN.
The operator must enable TOTP enrollment and verification on the demo.
Credentials stay out of coverage evidence. The demo retains the labeled
application, pending roles and revoked session records for audit.

The demo verified three separate sign-ins, pending roles, refusal of
account access, tampering and replay, and independent revocation on
2026-12-25 UTC. The partner submits a pending nomination and co-presents
the authenticated user’s token. The bank must still validate each identity,
confirm the role assignment and approve access. The API has no path to
activate pending roles yet. A login alone does not establish a legal identity.
The staff UI still needs explicit pending labels and live verification.


On 2026-12-25 UTC the [scored scenario](s1_founder_account_opening.test.ts)
kept all 50 core checks. Eleven passed, four exposed gaps and 35 remained
blocked. The main scenario requires independent provider evidence before
Kate’s assignment. Keep the unscored sign-in result separate. The four gaps
are the first disclosure, authenticated agreement, TFE recommendation and
wire initiation. The 28 console obligations remain unchanged and were not
rerun in the sign-in item. See the [evidence index](discussion-log.md).

Independent pending-session review passed at fc7d6a9 on 2026-12-25 UTC. Step 3b proves storage only. Next, the initial disclosure and authenticated agreement.

## Bright checking agreement, 2026-12-25 UTC

The demo API now identifies RiverBank and TFE before application. The pending
administrator can consent to electronic records and sign the delivered checking terms. See [the scope and assumptions](discussion-log.md).
The client screen and the signed-in staff UI remain separate work.

The independent [provisional agreement walk](../../../walks/bright-agreement/walk.md)
passed on the deployed demo API. See [the limits](../../../walks/bright-agreement/notes.md),
[script](bright_agreement.test.ts), [handler](../../supabase/functions/api/agreements.ts)
and [receipt migration](../../supabase/migrations/20261225043000_opening_agreements.sql).
Run `scripts/scenarios.sh --bright-agreement` with the same demo environment
as the session walk. The provisional form is limited to demo evidence.
No approved bank terms, identity proof or account access are implied.

The 2026-12-25 UTC Bright run retained all 50 API checks. Thirteen passed,
35 were blocked and two exposed gaps, the TFE recommendation and wire
initiation. The focus run is separate. All 28 console checks remain unchanged
and await a signed-in run. Codex should next address the recommendation
and the screens while awaiting independent identity evidence. See [the
evidence index](discussion-log.md).

The demo sources match implementation 326149c. The private walk results
are in `~/Lorenzo/qa-evidence/Cassandra/cassandra-platform/2026-12-25-walk-check-bright-agreement/326149c/`.
Six affected live flow files passed. Independent review is pending.

Independent agreement review passed at b40fbc5 on 2026-12-25 UTC. Codex should scope privacy notice consents to the right business and purpose before release. See the [review finding](discussion-log.md).

## Bright opening recommendation, 2026-12-25 UTC

Codex deployed the API for step 8 of the [provisional opening walk](../../../walks/bright-opening/walk.md).
The staff screens and bank release remain separate work. See the [discussion log](discussion-log.md).

See the [independent supplement](../../../walks/bright-opening/recommendation.md),
[script](bright_recommendation.test.ts) and [late refusal regression](../flows/business_opening.test.ts).
The focused check covers staff access, refusal and non-release, independent of the scored scenario.

Run `scripts/scenarios.sh --bright-recommendation` with the demo environment
used by the session walk. The provisional focused walk passed against the
demo on 2026-12-25 UTC. [The staff queue](../../supabase/functions/api/openings.ts)
returns the original analyst, time and note to analyst and bank seats.
The [migration](../../supabase/migrations/20261225052000_opening_recommendations.sql)
records the note and a public event without staff details in one transaction.
The written recommendation itself never opens the account.

Approval is deliberately unavailable across a business with a recommendation,
client nomination, formation certificate, board resolution or signed agreement.
No independent provider receipt, screening reference or bank release exists
for this workflow. The bank receives HTTP 409 even for a sibling application.
A legacy business with none of those records still follows the prior
ownership and EDD path. Cedar uses that path and remains subject to the
separate real provider requirement for final acceptance. The hold covers
a single business entity ID, with no duplicate company matching.

API credentials identify staff seats. One token cannot both recommend and
approve. Confirm distinct people and a stable staff identity across token
rotation before enabling release. The provisional walk assumes approval can
be recommended subject to independent review. The API rejects blank and
nontext reasons. A reviewer still judges the substance.

The scored demo run on 2026-12-25 UTC preserved the wording and order of all 50
Bright checks. Fourteen passed and 34 were blocked. Bank approval (409) and
the wire request (403) remain gaps. No substitute counted. The 28 console
checks were unchanged and not run for this API change. Cedar passed its 22
API checks with the previously documented provider limitation. Next for
Codex are the staff screens and bank-controlled verification.

Seven affected live regression files passed, including the post-approval
refusal check. The [evidence index](discussion-log.md) lists the deployment,
concurrent submission, scored scenario, demo readback and regression results.
Independent review remains pending.

Independent review of 8220d44 identified a provisioning retry race.
[The provisioning guard](../../supabase/migrations/20261225061000_opening_provisioning_guard.sql)
now blocks late recommendations, nominations, checking consent and signing
exhibits throughout approval, provisioning, retries and after opening. This
conservative rule also prevents a later initial filing through a different
product. The bank needs a separate process for subsequent changes to a
business that already has an account. General privacy consent is separate
from checking consent. See the [provisional companion](../../../walks/bright-opening/recommendation.md)
and [evidence index](discussion-log.md). Demo verification on 2026-12-25 UTC
included a real interruption and retry on an unfunded legacy application.
Bright and Cedar scores stayed unchanged. A fresh review is pending.

Independent recommendation and interrupted-approval review passed at 96d3c63 on 2026-12-25 UTC. A risk profile alone still follows the legacy path. Next, signed-in staff screens and privacy consent scope.

## Bright staff review, 2026-12-25 UTC

The independent [provisional staff walk](../../../walks/bright-staff/walk.md)
and [limits](../../../walks/bright-staff/notes.md) cover the signed-in local
console and deployed demo API. The [queue](../../../ui/src/components/OpeningQueue.jsx)
shows the [business-wide identity hold](../../supabase/migrations/20261225065000_opening_identity_hold.sql)
on all affected applications. An absent hold alone cannot establish
verification. The bank cannot approve through the screen while the hold
is active or unknown.

The analyst and reviewer reopened the active controller and both pending
nominations, the checking agreement with three separate times, and the saved
signed copy. The analyst filed conditional advice on a separate pending
savings request through the [staff route](../../../ui/src/pages/api/staff/opening-recommendation.js).
Both seats reloaded the dates, authors and original reasons on checking and
savings. Neither became an account. Kate’s viewer nomination, independent
identity evidence, approval, applicant screens and the hosted console
remain open. The [evidence index](discussion-log.md) distinguishes this
focused replay from the combined report.

For a fresh run, create new scenario applications before each signed-in
write. Use `scripts/scenarios.sh -f "scenario 1"` with the demo environment,
then run `node core/verifier/scenarios/console_walk.cjs s1` with PW and
CONSOLE_URL set as above. The corresponding Cedar suffix is `s2`.
Save each focused result separately before running another scenario.

Bright retained every original obligation. On 2026-12-25 UTC the fresh demo
API replay had 14 passes, 34 blocked and two gaps among 50. The signed-in
local UI had nine passes, 16 blocked and three gaps among 28. Company
verification, all three nominated users and bank approval remain open.
The separate Cedar API regression passed all 22 under the existing provider
limitation. Independent review is pending.

Cedar also passed its 12 signed-in local UI checks, including EDD sign-off,
analyst denial, bank approval and a persisted decision after reload.
The next steps for Codex are independent review and consent scoping.

Independent staff review passed at 31e9dac on 2026-12-25 UTC. Next, enforce consent scope for privacy notices. Hosted UI verification still requires Vercel access.

## Bright consent scope, 2026-12-25 UTC

The [delivery guard](../../supabase/migrations/20261225072000_electronic_delivery_scope.sql)
checks consent while writing a receipt. A checking agreement authorizes
that agreement alone. General electronic consent applies to the same
entity’s [privacy notices](../../supabase/functions/api/privacy.ts) and
[deposit disclosures](../../supabase/functions/api/deposits_member.ts).
Deposit disclosures also check the membership and any account supplied.
The guard applies to new and updated core receipts. It leaves prior records
in place.

The [provisional consent walk](../../../walks/bright-privacy/walk.md), [limits](../../../walks/bright-privacy/notes.md),
[script](bright_privacy.test.ts) and [deposit regression](../flows/deposits.test.ts)
cover invalid and valid references. Run `scripts/scenarios.sh --bright-privacy`
with the same demo environment as the agreement walk. The deployed demo API
passed both walks and the deposit and privacy regressions. A rejected
attempt also left an earlier valid receipt and its events unchanged.

General consent is a staff assertion. The demo records delivery without
contacting anyone. Confirm the scope of general consent with the bank.
Actual dispatch, client presentation, sender identity and bank-approved
wording remain outside this check. See [discussion log](discussion-log.md).

On 2026-12-25 UTC, Bright retained 14 passes, 34 blocked checks and two
gaps among 50. Cedar passed its 22 checks with the existing provider
limitation. All console checks were unchanged and not rerun. Next for
Codex is independent review. Real provider evidence remains open.

## Handoff on 2026-12-25 UTC at 35a87e8

Independent review passed for pending MFA sessions, provisional agreement,
analyst recommendation and interrupted retry, signed-in staff screens, and
privacy consent scope. No Bright push. The GitHub feature branch remains
at 29122e1. The demo API matched 35a87e8. The local UI result at 31e9dac
precedes the consent fix. Bright retained 14 API passes, 34 blocked and
two gaps, and nine UI passes, 16 blocked and three gaps. Cedar retained
22 and 12 under its prior provider limitation. Do not extrapolate totals
from these focused runs. The 106/52 combined evaluation is outstanding.

Next for Codex at /private/tmp/tfe-scenarios-full on codex/tfe-scenarios-full

1. Preserve the genuine provider and company-verification dependency. Cover
   witnessed bank checks, client activation and staff person separation. A
   legacy business without the new filings can still use the old decision
   path. Resolve this when adding real receipts. TOTP was enabled only on
   the demo. No temporary Bright Auth users remained after these runs.
2. Continue the [sharing](../../../walks/bright-sharing/walk.md) and
   [funding](../../../walks/bright-wires/walk.md) work with independently
   tested real flows. Preserve the callback and source verification
   requirements. Do not replace unavailable clearance with seeded authority.
   The direct applicant screens, first enrollment, actual bank terms and
   hosted staff screens remain unverified. Harbor and Summit follow Bright.
3. Before any push, run the full release checks, a complete combined run,
   and mandatory fresh pre-push review for the outgoing commit. Only the
   feature branch is intended. Demo verification does not cover production.
   The private evidence folders and limitations are in [the log](discussion-log.md).

## Bright milestone review, 2026-12-25 UTC

Codex is checking the committed range 29122e1..35a87e8 for the feature
branch only. The first download from demo jynsipdvrgqdkeqrlzcv matched
55 API files. Both isolated signed-in console builds share that demo API.
The hosted console returned HTTP 402. The review concerns the incomplete
application through conditional staff advice and scoped consent, with no
authority to activate access or release funds. See the [log](discussion-log.md)
for release status and evidence.

See [the two wording changes](discussion-log.md) and [mapping](../../../walks/bright-opening/notes.md).
The staff check includes the signed resolution and both seats. The $38,000
wire may not rely on a limit exception. The separate $120,000 case still
requires the full exception, two-person release and balance reconciliation.

The independent Bright review returned READY on 2026-12-25 UTC for the
partial milestone. The regression gate is separate. Use the candidate UI
with the new application records. The old UI failed to render this record
with the newer demo API. See [the review findings](discussion-log.md).
Lorenzo can decide whether to replace the saved credential identifier with
a human-readable name on API-originated notes.

The combined run on 35a87e8 preserved 106 API checks and 52 console checks.
The API had 51 passes including two Summit substitutes, 21 gaps and 34
blocked. The signed-in local UI had 26 passes, 10 gaps and 16 blocked.
These counts do not verify the identity providers. Both seats reread the
original advice after an initial UI read failure. Codex is replaying that
workflow and the full regression suite after one HTTP timeout.

### Release result for 35a87e8 on 2026-12-25 UTC

**FAIL. No push.** The independent review was READY for the Bright milestone,
but the unchanged full replay failed 26 of 216 enabled flows during a burst
of HTTP and database timeouts. Its Bright UI replay passed the savings
recommendation and reached 9/28. The separate Bright API replay reached 13/50
with one error and three gaps. These do not replace the combined scores.
Codex should investigate demo service health during the failure window before
another release run. GitHub remained at 29122e1 at 03:58 UTC. See [the
log](discussion-log.md) and the private review folder’s builder/summary.md.

## Bright inbound funding, 2026-12-25 UTC

The independent [provisional receipt walk](../../../walks/bright-inbound/walk.md)
from funding_walk passed against the deployed demo API. See [assumptions](../../../walks/bright-inbound/notes.md),
[script](bright_inbound.test.ts) and [private evidence index](discussion-log.md).
Run `scripts/scenarios.sh --bright-inbound` with the demo environment.

The first run reached a separately approved, unfunded business account
and failed at the missing register. The [bank receipt API](../../supabase/functions/api/inbound.ts)
now posts Oak and Pine once each. Direct demo ledger readback confirmed
$750,000 available. The [register](../../supabase/migrations/20261225080000_inbound_wires.sql)
held a separate excess instruction, recorded its return without posting and
retained the linked investigation. The investigator closed that alert.
A real listed alias on another demo account remains held for investigation.

The [sender check](../../supabase/functions/api/sdn.ts) uses exact normalized
matching against the US Treasury SDN primary and alternate names. It cannot
establish broader sanctions clearance, beneficial ownership, staff UI
verification or external settlement. A network-denied local source check
failed closed. No outage or interrupted ledger write was induced on the demo.
The original 106 API checks and 52 console checks are unchanged.
The scored Bright application remains blocked, and the release failure above
still requires a full review and rerun before a push.

Independent review of 863a238 exposed a return-key collision. The deployed
demo now binds the key to one bank credential, operation, receipt and trimmed
reason. The [two-return companion](bright_inbound_returns.test.ts) passed on
2026-12-25 UTC alongside the original walk via `scripts/scenarios.sh --bright-inbound`.
A changed target stayed held. Concurrent retries produced one return event.
The [review record](discussion-log.md) includes the private evidence location.

Fresh review passed the return change at dfdcf10 and found a second issue
with intake retries. The demo now replays a finalized reference conflict
or a new destination refusal with its original body and replay header.
The independent probe and both focused walks passed on 2026-12-25 UTC.
A request still running or an interrupted posting keeps its recovery path.
Independent review passed at 3dc78fb. See the [review record](discussion-log.md). No push.

## Pending Bright sharing, 2026-12-25 UTC

Codex verified the independent [provisional pending case](../../../walks/bright-pending-sharing/walk.md)
from sharing_walk. See [the assumptions](../../../walks/bright-pending-sharing/notes.md)
and [supplemental script](bright_pending_sharing.test.ts). No change to
the scored [full case](../../../walks/bright-sharing/walk.md).

The focused command is `scripts/scenarios.sh --bright-pending-sharing`.
Its [demo API](../../supabase/functions/api/sharing.ts) and [receipt storage](../../supabase/migrations/20261225090000_sharing_proposals.sql)
are separate from generic connections. The demo accepts one inactive
instruction per business for Oak Ventures, from the sole pending administrator
to the sole nominated viewer on a pending checking file. The applicant
can recover the receipt with the same key, retrieve it by ID and withdraw.
The instruction cannot activate or be reinstated. Standard third-party
connection and isolation checks also passed. See the [evidence index](discussion-log.md).

The original 106 API checks and 52 console checks remain unchanged. No
successful cash view, legal authority, identity or Oak affiliation has
been established. G11 remains open for effective permission, use and
revocation after genuine clearance. This demo check covers no client UI,
hosted console, production or pilot. Independent review passed at 9e533b1.

## Coordinator handoff at 9e533b1, 2026-12-25 UTC

Codex should continue in /private/tmp/tfe-scenarios-full on
codex/tfe-scenarios-full. GitHub last checked at 29122e1. All 58 downloaded
demo API files matched 9e533b1. Independent reviews passed the focused
[inbound receipt](bright_inbound.test.ts), [return](bright_inbound_returns.test.ts)
and [pending proposal](bright_pending_sharing.test.ts) checks. None grants
Bright authority. Exact Treasury SDN name and alias matching on demo
receipts cannot establish comprehensive screening or legal clearance.
The separate account and pending proposal add no scored passes.

The last combined evaluation was on 35a87e8. It yielded 51/106 API
including two flagged substitutes, and 26/52 signed-in local UI checks.
The [release and review history](discussion-log.md) covers the timeouts,
independent evidence and known limitations. No newer release, production
deployment or push. Vercel returned HTTP 402. External identity and KYB
verification, hosted screens and genuine callback evidence remain open.

Next, continue Bright's [outgoing payments](../../../walks/bright-wires/walk.md)
with the existing scenario and independently tested real controls. Keep the
[sharing](../../../walks/bright-sharing/walk.md) and provider acceptance
steps open until verified. Then Harbor and Summit. Before pushing, run a new
independent release review and all gates for the exact outgoing range.
Reserve the demo for the full regression run without overlapping scenario
loads. Keep the default workers, both lanes, timeouts and all assertions.

## Bright wire limits, 2026-12-25 UTC

Run `scripts/scenarios.sh --bright-limits` for the independent [provisional
limit walk](../../../walks/bright-limits/walk.md), [assumptions](../../../walks/bright-limits/notes.md)
and [script](bright_limits.test.ts) by limit_walk. The [opening and reservation
migration](../../supabase/migrations/20261225100000_wire_limits.sql) fixes the
staff limit at first bank approval. The [wire API](../../supabase/functions/api/wires.ts)
checks the approved limit across accounts under the same business ID. An
over-limit request can receive a bank exception only after an analyst
recommendation. Other [movement checks](../../supabase/functions/api/transfers.ts)
and the second approval still apply.

The demo passed the focused API walk and a separate concurrent check.
[Evidence](discussion-log.md) covers the exact daily boundary, two companies,
holds, competing decisions, cancellation and unchanged posted balances.
Q1, independent person-level authorization, callback and the scored account
remain open. This test never sent the two wires in the full scenario.
The bank detail and analyst list matched all six saved instructions after
cleanup. Staff can read the original limit on ordinary wires too. The
signed-in screens are a separate check. Independent API review is pending.

The independent [callback supplement](../../../walks/bright-callback/walk.md) by callback_walk and its [limits](../../../walks/bright-callback/notes.md) and [script](bright_callback.test.ts) are provisional. A missing verified contact must prevent release. See the callback section below.

The [provisional wire staff walk](../../../walks/bright-wire-staff/walk.md), [assumptions](../../../walks/bright-wire-staff/notes.md) and its [setup](bright_wire_staff.ts) and [UI checks](bright_wire_staff.cjs) reproduced the wrong daily label on a per-wire hold. Use `scripts/scenarios.sh --bright-wire-staff` for the isolated replay against the deployed demo API.

[The launcher](../../../scripts/bright-wire-staff.mjs) requires Node with
`util.parseEnv`, installed UI dependencies, Playwright and its Chromium,
a demo-only `ui/.env.local` with sign-in required, and the labeled analyst
and bank logins in `ui/.env.e2e`. Set `PW` if Playwright is installed outside
`ui/node_modules`. Use the usual demo `ENV_FILE`. The launcher builds a
private copy, picks a loopback port from the checkout path (override with
`CONSOLE_PORT`), refuses a busy port and removes its build after the walk.
It sets its own `CONSOLE_URL`. This supplement adds no scenario credit.

Independent G1 review passed at 4cae5c2. The daily cap equals the per-wire limit on first bank approval pending bank confirmation. A wire held for limit review cannot be released by the decision alone. Staff review and genuine Bright authorization are separate.

On 2026-12-25 UTC the [provisional staff check](../../../walks/bright-wire-staff/walk.md)
passed on a signed-in local production build with the deployed demo API.
The two seats reopened the $120,000 per-wire exception and the daily and
per-wire declines. The exception still needed a second approver. No payment
was sent. The [run record](discussion-log.md) covers the test-only business,
unchanged $500,000 and regression results. The actual Bright workflow,
identity evidence, callback and hosted console remain unverified.

## Bright beneficiary checks, 2026-12-25 UTC

Run `scripts/scenarios.sh --bright-callback` for the [provisional no-contact walk](../../../walks/bright-callback/walk.md)
from callback_walk. See [the assumptions](../../../walks/bright-callback/notes.md),
[script](bright_callback.test.ts), [handler](../../supabase/functions/api/wire_callback.ts),
[migration](../../supabase/migrations/20261225110000_wire_callback.sql) and
[gate comparison](../gates/wire_beneficiary.ts). It supplements G9 without
crediting any of the original checks.

Under an approved business wire limit, each instruction requires its own
Treasury SDN exact normalized name and alias comparison. This limited check
cannot establish sanctions clearance. Absent a verified contact source,
every such beneficiary requires independent confirmation. A receipt records
that no call was made. Neither the receipt nor a bank limit exception permits
approval or release. The default account policy retains its former controls.
Confirm the applicable population and workflow with the bank under Q8.

The demo API passed the provisional no-contact and business-limit checks.
A separate check refused a listed alias and a supplied phone field. Parallel
requests yielded one receipt per destination. The analyst could not approve
and the partner could not confirm the payment after filing. Each Maple hold
was withdrawn and the account balance reconciled. This does not establish
a call, staff UI support, client authority, a usable payment path or external
settlement. The original Bright application and step 11b remain blocked.
See the [run evidence](discussion-log.md).

## Bright client wire authority, 2026-12-25

Built in a separate checkout. Not deployed, migrated or verified live.
[Activation](../../supabase/migrations/20261226020000_client_role_activation.sql),
[wire authority](../../supabase/migrations/20261226020100_client_wire_authority.sql) and the
[callback record](../../supabase/migrations/20261226020200_beneficiary_callback.sql) have a
[database test](../../supabase/tests/05_client_wires.test.sql). Its callback rows are synthetic and say so.

- The bank's opening of an account activates the nominated roles, for the same person and login. The identity hold
  still decides whether a business with nominated logins may be approved.
- Once a business has an active administrator or approver, only an administrator's personal session can prepare or
  release its wires and only an approver's can decide them. Partner and staff tokens can still cancel. A business
  with neither role keeps the partner flow.
- A new or changed payee needs a call filed by operations. The contact must have been verified before the wire was
  prepared, and the name, routing number and account number must match. The core keeps the operator's evidence. It
  cannot prove that a call took place.
- Provisional, for Lorenzo and the bank (Q8): a payee already confirmed and paid by the same business needs no new
  call, a call may predate the wire, and neither has an age limit.

Still needed: identity evidence and release of the hold, a real call for `BRIGHT_CALLBACK_REFERENCE`, a deploy and
the scored run. Other rails still accept the partner's token.

## Payment handoff, 2026-12-25 UTC

Codex should continue in /private/tmp/tfe-scenarios-full on
codex/tfe-scenarios-full. The local head is 2428a70, with 59 deployed
demo API files matching the builder's download. No new push. GitHub last
checked at 29122e1. Fresh independent review passed G1 at 4cae5c2,
[staff limits](../../../walks/bright-wire-staff/walk.md) at 90e07fc and
[callback prevention](../../../walks/bright-callback/walk.md) at 2428a70.
The daily cap provisionally equals the per-wire limit at first bank
approval. Lorenzo and the bank still need to confirm Q1. New callback
protections apply to bank-profiled accounts. No trusted callback source,
actual call, enabled Bright account, individual signing authority or
outgoing payment was demonstrated. G9 remains open.

The signed-in production build ran locally against the deployed demo.
The separate Bright replay reached 14/50 API and 8/28 UI. Both seats
retrieved the original savings advice on new sign-ins after the initial
read failed. Keep the failed score. Cedar retained 22/22 and 12/12 with
the known provider limitation. No new combined run. The separate payment
walks add no credit to 106/52. Hosted verification remains blocked by
Vercel HTTP 402 at last check.

Next for Codex, review the manual architecture gate before release.
On 4cae5c2 and 90e07fc, scripts/check_architecture.py reported stale
reviewed hashes for transfers.ts, index.ts, auth.ts and wires.ts and no
DOMAINS assignments for inbound, sdn and sharing. Recheck all current
files and additions at 2428a70 after actual architectural review. Address
intermittent savings advice reads, then run the independent release review
and full gates on the exact candidate, reserving an exclusive demo window
for regression with unchanged coverage, workers and timeouts. No production
deployment or main push. The open Bright verification, authorization,
effective sharing and payment steps still block final acceptance. Continue
Harbor and Summit after independent Bright work. See the [log](discussion-log.md).

## Architecture review, 2026-12-25 UTC

Codex retraced the payment gate and personal session rules at 2428a70.
The [architecture notes](../../../docs/architecture/discussion-log.md)
explain which business limits apply, why the exception cannot release a
profiled wire and what a pending sharing proposal permits. These changes
carry no scenario credit. Next for Codex are the initial savings advice
read and the release checks described in the payment handoff.

## Bright savings advice, 2026-12-25 UTC

The [provisional staff walk](../../../walks/bright-staff/walk.md) requires
a saved recommendation. The [console check](console_walk.cjs) previously
matched the draft in the editor while the request was still saving. It now
waits for the analyst byline and checks the exact submitted text before
reloading. Both seats must still read the original checking and savings
reasons, author and time after reload. See the [run record](discussion-log.md).

Fresh Bright verification passed the recommendation step on a signed-in
local production build against the deployed demo API. Both applications
remained pending. Bright had 14/50 API and 9/28 UI passes, with no change
to the combined reports. Next for Codex are independent review and the
exclusive release checks. Company verification, Kate's role and bank
approval remain open alongside the hosted console check.

## Bright work remaining after the savings check, 2026-12-25 UTC

The [Bright implementation handoff](bright-next.md) maps the outstanding
API and staff checks to the source at `be0884d`. Independent architecture
review passed. The [log](discussion-log.md) has the evidence location.
After release checks, Codex can exercise a signed-in incoming wire register
and invoice linkage on separate demo accounts while awaiting provider access.
Keep Bright blocked until the actual file clears. The savings check above
covers a pending sibling. Post-opening savings review, client authority,
effective consent and verified callbacks still require separate work.

## Bright release review at a1ae874, 2026-12-25 UTC

**FAIL. No push.** GitHub’s codex/tfe-scenarios-full remained at 29122e1
at 06:44 UTC. Independent handoff and savings checks passed. An independent
review returned READY for the partial Bright milestone and its nine focused
groups. The separate exclusive regression failed when the
[callback trigger](../../supabase/migrations/20261225110000_wire_callback.sql)
cast a [dashboard test](../flows/dashboard.test.ts) payment approval reference
to UUID. The focused repair below followed this release attempt.

The combined evaluation preserved all 106 API and 52 console obligations.
The deployed demo API reached 51/106, including two Summit substitutes.
The signed-in local production build reached 27/52. Cedar reached 22/22 and
12/12. Bright reached 14/50 and 9/28. The provisional walks cannot establish
independent provider clearance. Vercel returned HTTP 402. No post-push run.
Read [the release record](discussion-log.md) and
`~/Lorenzo/qa-evidence/Cassandra/cassandra-platform/2026-12-25-review-a1ae874/builder/summary.md`.

## Wire approval references, 2026-12-25 UTC

The release regression on a1ae874 failed while recording a completed wire
approval with a text reference. The [forward migration](../../supabase/migrations/20261225120000_wire_approval_references.sql)
preserves legacy evidence and still checks every valid wire UUID. The
unchanged [dashboard flow](../flows/dashboard.test.ts) passed on the demo.
The [callback walk](../../../walks/bright-callback/walk.md) and a rollback
probe confirmed that the two canceled test wires could not be approved.
The [limits walk](../../../walks/bright-limits/walk.md), wire, EPS and
records flows passed. No dashboard fixtures remained. See the [log](discussion-log.md)
for evidence. Codex still needs fresh independent review and a full release
run before pushing. No change to scenario scores or verified call status.

## Bright release retry at 9bd90ee, 2026-12-25 UTC

**FAIL. No push.** GitHub’s codex/tfe-scenarios-full remained at 29122e1
at 07:42 UTC. Independent confirmation returned READY for the narrow
approval repair. The demo matched all 59 downloaded API files, the approval
guard, trigger and latest migration. The exclusive regression passed 214
of 216 enabled cases. The dashboard passed. The BSA timer and capital
position cases failed. A separate agreement supplement failed during MFA
enrollment. Nine other supplemental API checks, the signed-in wire review,
contracts, interruption checks and local project checks passed.

The combined run preserved 106 API checks and 52 UI checks. Bright reached
14/50 and 9/28. Cedar reached 22/22 and 12/12. Summit reached 5/15 and 2/4.
Harbor reached 10/19 and 4/8. Total 51/106 API with two Summit substitutes
and 27/52 UI. The signed-in consoles were local production builds using the
deployed demo API. Hosted Vercel returned HTTP 402. No post-push run.
These provisional walks do not establish independent provider clearance,
a completed callback or client authority. The [release record](discussion-log.md)
points to the reports and outstanding work.

### Regression handoff for Codex, 2026-12-25 UTC

- The [timer sweep](../../supabase/functions/api/bsa.ts) repair passed its
  focused demo replay below. Include it in the final exclusive regression.
- The [capital handler](../../supabase/functions/api/capital.ts) looked up
  an existing deadline before the failed 10% position even though that
  position must carry a null deadline. The restricted-only lookup
  passed the focused demo checks below. Keep the original CP-08/CP-09 and capital
  flows, check both directions of restatement and never retry a write
  whose outcome is unknown. See the [log](discussion-log.md).

Private diagnostics are in .cache/triage-9bd90ee/README.md and
.cache/release-9bd90ee/checks/capital-{request,db,read}.log. See the [release
record](discussion-log.md). The [MFA change](#bright-mfa-challenges-2026-12-25-utc)
passed the multi-user demo walks. Check supplements separately from the
combined score. Codex still needs fresh review and all release gates on
the final candidate.

## BSA timer repair, 2026-12-25 UTC

The independent [provisional timer walk](../../../walks/bsa-timers/walk.md)
uses the original [staff flow](../flows/bsa.test.ts). The demo on 9bd90ee
took 25.6 seconds for 168 breaches in a single request. API 698e217 wrote
one batch and returned the same ordered list in 2.23 seconds, then 0.80
seconds on repeat. All saved evidence stayed unchanged. The late escalation,
officer decision and closure checks passed under the original timeout.
See the [readback](discussion-log.md) for historical labels and fresh demo
events. The 100-row cap on each group remains. An unresolved backlog can
keep later rows off the page. The full regression and fresh review remain
open. The capital and agreement failures are separate.

Independent author walks also documented the [provisional capital walk](../../../walks/capital-position/walk.md)
and [its limits](../../../walks/capital-position/notes.md). The [timer notes](../../../walks/bsa-timers/notes.md)
and capital notes list the existing scripts and the evidence outside their scope.

The independent BSA review passed at 0b599f3. See the [run record](discussion-log.md).

## Capital lookup, 2026-12-25 UTC

**Verified on demo at 68473c5.** The [position handler](../../supabase/functions/api/capital.ts)
now reads the earlier deadline only for a restricted position. A lookup
error still stops that request before any write. Unrestricted positions
clear the deadline as before. No retries, test or contract changes.

Independent offline source review passed for 0b599f3..1712695. Demo API
version 145 matched all 59 deployed files at 68473c5. The original
[CP-08/CP-09](../flows/internal_controls.test.ts) and
[capital](../flows/capital.test.ts) checks passed. One demo position
had no deadline at 10%, gained one at 5%, kept it at 3% and cleared it
at 6%. The [verification record](discussion-log.md) lists the
evidence. The original timeout still lacks a direct SQL correlation ID.
No new scenario credit, push or external approval claim.

## Bright MFA challenges, 2026-12-25 UTC

**Multi-user demo walks passed at 68473c5.** The [login helper](bright_clients.ts)
queues enrollment and sign-in challenges. Each request starts at least
one second after the last finished. The queue is local to one test module.
Use [the scenario runner](../../../scripts/scenarios.sh) with its serial
file execution. Concurrent processes or parallel test files do not share
this queue. Avoid other Bright login runs during the demo window.

The provisional [agreement](../../../walks/bright-agreement/walk.md),
[sign-in](../../../walks/bright-opening/sessions.md) and
[pending sharing](../../../walks/bright-pending-sharing/walk.md) checks
passed with `--bright-agreement`, `--bright-sessions` and
`--bright-pending-sharing` respectively. The three roles remained pending,
each revoked session rejected replay and the sharing instruction was
withdrawn without a cash view. See the [log](discussion-log.md).

The [privacy](bright_privacy.test.ts) and both
[recommendation](bright_recommendation.test.ts) checks passed. The
[scored opening](s1_founder_account_opening.test.ts) matched 9bd90ee
on every obligation and outcome. Fourteen passed, 34 remained blocked,
and bank approval (409) and wire preparation (403) remained gaps. No
flagged substitutes or runner errors. All 13 new client sessions were
revoked. No temporary Bright Auth users remained. These focused API runs
add no combined or console results. Identity checks, bank confirmation
and payment authority remain open.

Codex released the demo window at 08:12 UTC. The API remained on version
145. Next, independently verify both repairs and run the complete release
checks on the outgoing candidate. See the [evidence index](discussion-log.md).
No push or production change.

Independent focused review passed both repairs on demo v145 at 08:19 UTC.
See [the replay record](discussion-log.md). Separate processes can still
overlap MFA challenges. Simultaneous restatements remain unverified. Next,
run a fresh release review and all gates with exclusive access to the demo.

## Release review at 6ead2e8, 2026-12-25 UTC

Codex reserved the demo for the review and release checks on
29122e1..6ead2e8. The intended remote is origin/codex/tfe-scenarios-full.
The demo v145 deployment fingerprint matched the archived source check.
Both staff seats signed in to the isolated base and candidate builds.
Vercel still returned HTTP 402. No new acceptance or release result yet.
See [the log](discussion-log.md).

The archived local build, policy and architecture checks passed. The
private local database applied 113 migrations and passed 27 constraint
checks. The full demo regression and combined run follow independent review.

Independent review returned READY for the partial Bright milestone.
Lorenzo can decide whether to add the beneficiary confirmation reminder
after a limit exception and feedback for modified Enter shortcuts on
savings advice. Both are minor. Use the candidate console for structured
Bright records. The old UI failed to render this record against the new
demo API. The release gates remain separate.

The exclusive demo regression passed all 216 enabled tests and the
contract suite passed all 46 enabled checks. The combined evaluation,
interruption replay and release decision remain open.

Codex recorded READY at 09:20 UTC for the partial milestone. All supplemental
checks, including the signed-in wire review and interruption replay, passed.
The original 106 API and 52 UI positions remain. Combined API 51/106 with
two flagged substitutes and signed-in local UI 27/52. Provider simulation
and hosted console limitations still prevent final acceptance.

GitHub confirmed 6ead2e8 on codex/tfe-scenarios-full. Main remained
d31cb42. Post-push replay began at 09:20 UTC against the unchanged demo.

Post-push verification identified a pending $2,000 test wire return.
The unchanged resolution handler returned HTTP 502 twice. The original
test account remained at $48,000 with no compensating entry. Preserve
this failure separately from the scenario scores. See [the log](discussion-log.md).

### Post-push FAIL at 6ead2e8, 2026-12-25 UTC

GitHub has 6ead2e8 on codex/tfe-scenarios-full. Main was unchanged and
demo API v145 still matched. Do not treat this partial milestone as
verified after push. The separate $2,000 wire return failed twice on
fresh demo accounts. Each retained $48,000 of $50,000, with no reversal.
The shared test clearing account had a negative $3,832,240 balance when
checked. The [inbound handler](../../supabase/functions/api/inbound.ts)
can debit @FedWire with an overdraft. The [wire return handler](../../supabase/functions/api/wires.ts)
uses the same source without requesting an overdraft. Codex should trace
the actual Blnk rejection and review the intended funding and settlement
rules. Preserve these pending fixtures and resolve them safely. No more
return retries without a diagnosis. No implementation repair or rollback
in this release pass.

Post-push Bright remained 14/50 API and 9/28 local UI. Cedar retained
22/22 and 12/12 with the known provider limitation. The separate staff
wire walk had an initial HTTP 503 and passed once rerun in isolation.
The combined pre-push evaluation also included Summit 5/15 with two
substitutes and 2/4, and Harbor 10/19 and 4/8. No new credit. Read the
[log](discussion-log.md) and the private review folder
`~/Lorenzo/qa-evidence/Cassandra/cassandra-platform/2026-12-25-review-6ead2e8/`
including report.md and builder/summary.md. The sibling
`2026-12-25-walk-check-6ead2e8/` holds the scored records.

## Accepted wire return investigation, 2026-12-25 UTC

Codex traced the two prior failures under the [provisional return walk](../../../walks/wire-return/walk.md)
and [readback instructions](../../../walks/wire-return/notes.md). The original claims were
recovered separately below. This investigation adds no scenario credit.

### Demo return repair at 352d278, 2026-12-25 UTC

The [API](../../supabase/functions/api/wires.ts) and [reservation](../../supabase/migrations/20261225130000_wire_return_settlement.sql)
are deployed to demo v146. The [fresh flows](../flows/wires.test.ts) passed on
negative clearing. The member recovered one $2,000 payment after acceptance
and replay. Two simultaneous acceptances of a partial settlement credited
$800 once, leaving the other $1,700 of the hold untouched. A rejected
$1,500 claim kept its debit. Both accepted returns reproduced a definitive
Blnk insufficient funds response. The demo then posted the verified
opposite movement to the net external position using the original return
reference. No customer overdraft was enabled. See [the evidence and
limitations](discussion-log.md).

At v146 the earlier claims remained pending at $48,000 each while awaiting
independent review. Never post directly to Blnk.
The original release result remains FAIL until the required release checks.
No new score, production change or push.

### Review of wire returns, 2026-12-25 UTC

The independent review of 352d278 found unscoped staff handling and a
case mismatch on confirmation evidence. The [provisional return walk](../../../walks/wire-return/walk.md)
and [supplement](../../../walks/wire-return/scope.test.ts) by wire_walk
reproduced both on fresh $100 payments. The [repair](../../supabase/functions/api/wires.ts)
at 8db5293 is deployed on demo v147. The return lookup and every state
change require the authenticated owner. New completion evidence uses the
database UUID. Historical comparisons require one exact match ignoring case.

The owning partner declined the test filing from outside the instance.
The separately staged v146 uppercase payment returned once and kept its
original event and bookkeeping references. On fresh v147 cases the demo API
refused all three seats outside the owner, preserved local staff filing and
rejection, and issued one refund per accepted claim. See [the log](discussion-log.md).
Both historical $2,000 claims stayed pending during review.

The original [return flows](../flows/wires.test.ts) passed on v147 under
negative clearing. Fresh acceptance and replay restored $50,000. Rejection
kept $48,500. Competing acceptance of a partial settlement credited $800
once. The [evidence](discussion-log.md) covers seven fresh test payments
and teardown. The separate full release run remains open. The post-push failure and original scenario
results remain in force. No external settlement or production verification.

### Original return recovery, 2026-12-25 UTC

**Both original demo returns settled. Do not retry either decision.**
Independent review of 4d37d78 passed the [return walk](../../../walks/wire-return/walk.md).
The owning partner accepted each existing claim once on demo v147.
Each account returned to $50,000 with no hold. The original debit and
completion evidence remain. Each return has one compensating $2,000
transfer, one event and one bookkeeping entry. Readback confirmed all
temporary credentials were revoked. See [the reconciliation](discussion-log.md).

The post-push failure at 6ead2e8 remains part of the release record.
Codex still needs a fresh independent release review and full checks
before another push. No new scenario credit or external settlement.

## Coordinator handoff after wire recovery, 2026-12-25 UTC

Independent read-only review passed both original recoveries on demo v147.
Each member has $50,000, no holds and exactly one $2,000 credit. Do not
resubmit. The [log](discussion-log.md) identifies the evidence. Local
HEAD was 575703a. The last feature push was 6ead2e8. No subsequent release
checks or push. The combined baseline remains 51/106 API with two flagged
substitutes and 27/52 signed-in local UI under the known provider limits.

Continue at /private/tmp/tfe-scenarios-full. The first independent
provisional check passed on demo v148. The second passed on demo v149 using the separate invoice archive. Keep both separate from the scored application.

1. [Incoming staff](../../../walks/bright-inbound-staff/walk.md) by
   register_walk. See [notes](../../../walks/bright-inbound-staff/notes.md),
   [setup](../../../walks/bright-inbound-staff/check.ts) and
   [screen checks](../../../walks/bright-inbound-staff/check.cjs).
2. [Invoice](../../../walks/bright-wire-invoice/walk.md) by invoice_walk.
   See [notes](../../../walks/bright-wire-invoice/notes.md),
   [setup](../../../walks/bright-wire-invoice/check.ts) and
   [screen checks](../../../walks/bright-wire-invoice/check.cjs).

Use [the outstanding work](bright-next.md), start-build and a fresh builder
and reviewer for each. Extend the isolated [launcher](../../../scripts/bright-wire-staff.mjs)
with explicit targets. Verify the initial failure before implementing each
feature. Keep guest, tenant, partner and signed-in checks distinct. Confirm
the provisional staff roles, invoice authority, format and correction rules
with Lorenzo and RiverBank. No genuine customer or payment authority has
been established. Release still requires the full gates and independent
review on the exact candidate. Keep the original 106 and 52 obligations.

## Incoming wire register, 2026-12-25 UTC

Run `scripts/scenarios.sh --bright-inbound-staff` in the same demo
environment as the outgoing staff check. Independent author register_walk
prepared the [provisional walk](../../../walks/bright-inbound-staff/walk.md),
[notes](../../../walks/bright-inbound-staff/notes.md), [setup](../../../walks/bright-inbound-staff/check.ts)
and [screen checks](../../../walks/bright-inbound-staff/check.cjs).

The [account page](../../../ui/src/pages/accounts/%5Bid%5D.jsx) shows an
[incoming register](../../../ui/src/components/wires/IncomingWires.jsx)
from the [staff API](../../supabase/functions/api/inbound.ts). Both staff
seats reopened each receipt with its original sender, amount, screening
time and activity comparison on the signed-in local production build
against demo v148 at 8e007e1. The ledger showed $750,000 after Oak and
Pine. The separate $750,001 hold and return added nothing. A guest saw
an unavailable register. The account mirror is distinct from available
funds, which deduct pending ledger debits. Account restrictions still apply.

See [the evidence](discussion-log.md). This check used a separate approved
demo company. The scored Bright file, hosted UI, full regression, independent
review and bank confirmation of Q7 remain open. No external settlement
or broader sanctions clearance is established. No change to 106/52.

## Bright follow-up after the register, 2026-12-25 UTC

The invoice replay passed below. Release checks are pending. Defer the extra savings follow-up
until Lorenzo and RiverBank clarify Q2 and consent policy. A bank wire
limit alone does not justify a separate savings approval policy. The
written case requires an actual approval. Existing identity holds remain.

Independent author next_bright left an untracked provisional proposal in
`walks/bright-savings-review/` with walk.md, notes.md, check.ts and check.cjs.
Static checks only. It remains outside release scope. See the [log](discussion-log.md).

Independent review passed at 7dea7fc on demo v148 with the isolated local
console. Hosted UI, a full page of receipts in the UI and bank policy remain
open. See the [review record](discussion-log.md).

## Wire invoice review, 2026-12-25 UTC

Codex added the explicit target `scripts/scenarios.sh --bright-wire-invoice`
to the [staff launcher](../../../scripts/bright-wire-staff.mjs). The provisional
[invoice walk](../../../walks/bright-wire-invoice/walk.md) by invoice_walk
covers steps 14 and 15 on separate labeled demo records. It passed on the
deployed demo API at v149 and the isolated signed-in production build at
914aa05. See the [run record](discussion-log.md).

The v148 demo rejected the valid filing. The [archive](../../supabase/migrations/20261225140000_wire_invoice.sql)
and [wire review](../../supabase/functions/api/wires.ts) are deployed on demo v149.
Both document reads require staff sign-in in the [console proxy](../../../ui/src/pages/api/core/%5B...path%5D.js).
The [member page](../../../ui/src/pages/members/%5Bid%5D.jsx) links each invoice
to its [wire](../../../ui/src/pages/wires/%5Bid%5D.jsx).

Both staff logins retrieved the original text, purpose and reasons after
reload. The $120,000 exception stayed subject to second approval. The
unsupported $60,000 instruction was declined separately. Neither paid.
The walk canceled the reservation and reconciled $500,000. The separate
guest-enabled build denied document requests and withheld the cited
exhibit. The company had no prior paid orders. This supplement does not
verify an actual invoice, a prior payment, client authority, a callback,
hosted console access or the scored application. Bank confirmation of
submission format, correction policy and which exceptions require an
invoice remains open. See [the assumptions](../../../walks/bright-wire-invoice/notes.md).

The [business-limit regression](bright_limits.test.ts) passed. The partner
and both staff seats read the same document. The access probe denied
another business, a foreign instance, the shared credential and a pending
client. The demo ledger showed a single full void against the reservation
and no pending debit. The [run record](discussion-log.md) includes the
correction to the supplemental ledger probe.

The original [staff walk](../../../walks/bright-wire-staff/walk.md)
also passed. Demo v149 matched all 59 API files after cleanup. The
window is released. Next for Codex is independent review and the full
release checks. No change to the original 106 API and 52 UI obligations.

### Invoice history privacy, 2026-12-25 UTC

Independent review failed on demo v149. The [provisional guest supplement](../../../walks/bright-wire-invoice/guest-traces.md)
and [read-only replay](../../../walks/bright-wire-invoice/guest-traces.mjs)
by invoice_review confirmed that public histories and event feeds exposed
the invoice reference and digest, both written reasons and reviewer IDs on
labeled demo records. The shared demo credential also revealed the reference
and review on the wire list and detail. The invoice text and filename stayed
private in those checks.

Demo v150 at 85eb631 passed the supplement on a retained filing and a new
one. Both signed-in staff seats reopened the original, recommendation
and bank decision after cancellation. The [event projection](../../supabase/functions/api/events.ts)
gives invoice events a stable opaque ID and publishes only the document type.
Public review events omit the citation, advice, free text and reviewer IDs.
The [wire reads](../../supabase/functions/api/wires.ts) withhold invoice-backed
exceptions from the shared demo credential. The original owner-scoped records
remain in place.

The demo aggregator still holds two earlier archive references and four
staff payloads from those two v149 test filings. These already delivered
records were left unchanged. Anonymous search and overview returned 401.
Public histories and cursor pages for both filings withheld the private
fields. A new demo delivery contained only the public fields for each event.
The alternate webhook target and hosted console were not exercised. See
[the scope and evidence](discussion-log.md). Public evidence policy still
needs Lorenzo and RiverBank confirmation. No additional scenario credit.

The original invoice and legacy staff walks, dashboard regression,
platform and access checks passed on demo v150. The signed-in and guest
consoles ran as isolated local production builds. After cleanup all
deployed API files matched 85eb631. The demo window is released. Next
for Codex are fresh independent review and the full release checks.
