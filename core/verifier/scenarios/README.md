# TFE sponsor-bank scenarios: end-to-end evals

## Where it stands (2026-12-26)

The goal is not finished. One run on the demo's v165 gave **50 of 106 core checks and 26 of 52 staff checks**, with no wrong answer. Every open check needs something from outside the code, or a decision from Lorenzo.

| Scenario | Core | Staff | What the rest needs |
|---|---|---|---|
| Cedar Health | 22/22 | 12/12 | Nothing, but its identity results are simulated |
| Bright Labs | 14/50 | 9/28 | A real identity result for the business and its people. Its wires also need a real recorded call to Maple Parts, its cash view a decision on Q10, and its savings a way to record signed savings terms |
| Summit Bio | 9/15 | 3/4 | A real identity result (1 core), a real recorded call to Delta Research (4 core, 1 staff; the statement also needs the bank's rate), an independent network report (1 core) |
| Harbor Analytics | 5/19 | 2/8 | A real identity result for the business. The full export also needs Win's history (off, by decision) and older activity |

- The staff half ran against a local build of the console signed in to the demo. The hosted console was not tested (HTTP 402).
- Not run live: the undo of a Summit payment already under way, the console's buttons for failed and interrupted wires, and anything against real Persona.
- The branch was merged into `main` on 2026-12-26, and the demo ran that code as v166. It now runs v170, which also sends a partial wire only once, charges a repeated card capture once whoever repeats it, and refuses a new capture of a fully captured card. See the [core log](../../discussion-log.md).
- Lorenzo's open decisions are on his private Notion page (id in the last log entry).
- [Every open check with its reason](COVERAGE.md). The sections below are history unless they say otherwise.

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

## Before a run (2026-12-25)

- `IDENTITY_PROVIDER`: name of the connected identity provider. Persona is built for people only and is switched off until its settings exist, so leave it unset. Checks that need a real result then stay blocked and say so. No scored check names a vendor.
- `BRIGHT_CALLBACK_REFERENCE` and `SUMMIT_CALLBACK_REFERENCE`: a real call to Maple Parts and to Delta Research that a person filed before the run. With the second, scenario 3 approves and sends its $1.2M wire in the demo ledger.
- `BLNK_API_URL` and `BLNK_API_KEY`: scenario 3 reads the ledger with these and will not send without them. The "scenario 3" filter in `scripts/scenarios.sh` does not allow the ledger's host yet.
- [What changed in the checks, and which cannot pass](../../../walks/scenario-alignment.md).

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
| G4 | S1 3b, 4 and S2 3, end | The owning partner can record a verified trustee or control person. The focused sign-in walk also verified three pending client roles on 2026-12-25 UTC. | Verify each identity independently, then prove live that opening activates the roles and that wires follow them (PAY-1, ONB-8). Both are built and deployed in v161. |
| G5 | S2 2, 4, 5, end | The live 2026-12-24 run traced indirect holdings, aggregated Sam’s shares and named John on the trust’s 27% line. | Confirm the Q4 assumptions with the bank. |
| G6 | S2 7 | Complex ownership triggers enhanced diligence and bank BSA officer review in the live demo. | Verify the bank’s preferred classification. |
| G7 | S1 2b, 4 and S2 6 | Cedar has its ownership exhibits and certification. On 2026-12-25 the demo also retained Bright’s formation certificate and board resolution with signer IDs, signed text, partner-supplied signing time and server receipt. | Confirm accepted file types and signature policy. A filed copy grants no authority. |
| G8 | S1 10 | Separate demo receipts passed on 2026-12-25 with SDN name checks and cumulative comparison. The scored application remains blocked. | Verify after genuine Bright approval and confirm screening scope with the bank. |
| G9 | S1 11b | Built and deployed 2026-12-25: operations file a verified contact, then a call with its evidence, and attach it to the wire. The missing-contact receipt still documents no call (PAY-2). | Verify the contact on file and the actual call for a new or changed beneficiary |
| G10 | S1 6 | The 2026-12-25 demo retained the LOW rating, written rationale, round, payroll, vendor geography and per-wire limit. Legacy text descriptions remain readable. | Confirm risk criteria and separately enforce the limit in G1. |
| G11 | S1 5, 5b, 17b | A permission records the company but not the person who gave it; the client cannot revoke it; views through it are not logged | `granted_by`, a client revoke route, and a view log (SEC-8). Note: v0.6 keeps investor sharing off in the pilot |
| G12 | S1 1 | **Closed 2026-12-20 (deployed and verified live 2026-12-20).** An entity can carry a `business_type`; `POST /entities` refuses one that is on the bank's list (`core.restricted_business_type`) with a validation error of type `restricted_business_type`, creates nothing and records `entity.eligibility.refused`. The list holds the three types the framework draft names (money services business, third-party payment processor, cannabis-related business); RiverBank has not supplied its own (Q11). Still open: no route for the bank to change the list (rows are added by migration), and the wider eligibility screen (consumers, sole proprietors, non-US entities) is not built | RiverBank's list; a write route for it if the bank is to change it without a migration |
| G13 | S3 all | No sweep product. The `/sweep/...` routes in the test are placeholder names, not in the spec | Post-pilot. Declare the operations in the spec first |
| G14 | S4 1–5 | Built for the demo: request, inspection, review, release, download and access log. Every full request reports Win history and older activity as missing, so none can be released. `POST /members/{id}/records/export` still logs an export and produces nothing | Win history and a check of older activity (TST-6). Win stays off on Lorenzo's instruction. Q13 is still open |
| G15 | S1 7 | The 2026-12-25 demo verified the pending administrator’s consent, electronic delivery, exact version, signed copy and separate timestamps. | The signed-in local staff screen reopened the signed checking copy. Confirm bank terms and signature policy, applicant screens and the hosted console. |
| G16 | S4 2 | The bank's BSA officer lists a client's wires, alerts, referrals and support contacts while a full exam request is pending (demo) | Client-level reads for the bank seat, or none if the bank reads only through TFE's released export (Q13) |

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

## Bright identity release, 2026-12-25

Deployed in v161 on 2026-12-25. No release has been made. [The release](../../supabase/migrations/20261226012000_identity_release.sql) needs a real
provider check on the business and on every owner and role holder, run after the last ownership or role change.
No provider is connected, so scenario 1 still stops at the hold. Its step 9 now checks everyone again after the roles are
filed and makes the release before approving ([alignment](../../../walks/scenario-alignment.md), never run). The later
savings request in its console walk also waits for signed savings terms, which nothing records yet, so that check stays open.

After review, [the release](../../supabase/migrations/20261226022000_identity_file_gaps_and_age.sql) also refuses a trust
at 25% or more with no trustee, an owning company at 25% or more that leads to no person, and old checks. The ownership trace now calls a trust at 25%
or more with no trustee incomplete, so no account opens for that business either. Cedar's trust has its trustee on file.
Cedar has no nominated logins and so no hold. If it had, Lake Fund's 15% would be noted with the reason the trace stops,
and would not refuse the release.
Built 2026-12-25, not yet verified live.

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

Deployed in v161 on 2026-12-25. No personal wire has run on the demo, because no such business can open yet.
[Activation](../../supabase/migrations/20261226020000_client_role_activation.sql),
[wire authority](../../supabase/migrations/20261226020100_client_wire_authority.sql) and the
[callback record](../../supabase/migrations/20261226020200_beneficiary_callback.sql) have a
[database test](../../supabase/tests/05_client_wires.test.sql). Its callback rows are synthetic and say so.

- The bank's opening of an account activates the nominated roles, for the same person and login. The identity hold
  still decides whether a business with nominated logins may be approved.
- Once a business has an active administrator or approver, only an administrator's personal session can prepare or
  release its wires and only an approver's can decide them. Partner and staff tokens can still cancel. A business
  with neither role keeps the partner flow.
- Such a business cannot send ACH or book transfers to anyone else with a partner token (403
  `personal_approval_required`), because those rails have no personal approval. Its own accounts are unaffected.
- A release is claimed in the database before the ledger pays, and only a claimed wire can be completed. See the
  [release migration](../../supabase/migrations/20261226021100_wire_release.sql) and the log for 2026-12-25.
- A new or changed payee needs a call filed by operations. The contact must have been verified before the wire was
  prepared, and the name, routing number and account number must match. The core keeps the operator's evidence. It
  cannot prove that a call took place.
- Provisional, for Lorenzo and the bank (Q8): a payee already confirmed and paid by the same business needs no new
  call, a call may predate the wire, and neither has an age limit.

Still needed: identity evidence and release of the hold, a real call for `BRIGHT_CALLBACK_REFERENCE` and
the scored run. Card authorizations still accept the partner's token. The release claim and the ACH and transfer
refusals are on the demo. A client-prepared wire has not run live.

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

## Release handoff after staff reviews, 2026-12-25 UTC

Independent item reviews passed the incoming register at 7dea7fc and
the invoice plus guest privacy repair at 5ed3c65. See [the review
record](discussion-log.md). Demo v150 matched all 59 API files. The
isolated local console used the deployed demo API. No new hosted check.
Guest and shared demo reads of a separate decline without an invoice
still include that decision's reasons and writer IDs. The guest directory
lists staff IDs. Confirm the intended public scope before broadening use.

Codex should run the full release checks and mandatory independent
pre-push review for 6ead2e8..5ed3c65 in /private/tmp/tfe-scenarios-full
on origin/codex/tfe-scenarios-full. Confirm remote and local identities
first. Keep the untracked savings proposal out. The register, invoice,
guest-traces, legacy staff and fresh wire return cases all need coverage.
**Never retry either previously recovered claim.** Reserve the demo.
Use the isolated Playwright setup, required staff sign-in and the
existing prior release instructions. Push the exact candidate only
on READY, then verify after push. No new release or push in this phase.

The last combined baseline remains 51/106 API with two flagged substitutes
and 27/52 UI. The staff supplements add no credit. Bright still needs the
original independent provider evidence, customer and payment authority,
actual callback and earned permissions. Extra savings policy is deferred.
Proceed to Harbor after this release phase while credentials are pending.

## Release review at 5ed3c65, 2026-12-25 UTC

Codex confirmed origin/codex/tfe-scenarios-full at 6ead2e8 and main at
d31cb42. The candidate is the committed 5ed3c65 tree. Independent
review and project checks are pending. The provisional [return](../../../walks/wire-return/walk.md),
[register](../../../walks/bright-inbound-staff/walk.md),
[invoice](../../../walks/bright-wire-invoice/walk.md),
[guest](../../../walks/bright-wire-invoice/guest-traces.md) and
[legacy staff](../../../walks/bright-wire-staff/walk.md) checks use
fresh labeled demo cases only. Both recovered claims remain closed.
See [the log](discussion-log.md).

The strict cursor gate flagged four incoming register sites on 5ed3c65.
This blocks release while Codex verifies each query against its actual
table and schema. No push. Independent workflow review continues.

The builder confirmed the four flags were false positives. The register
orders only inbound_wire.reviewed_at and inbound_wire.id. Both are required
by the database. All other local checks passed. A checker repair and
independent verification are in progress. No application changes proposed.

Codex committed the [cursor checker](../../../scripts/check_cursor_columns.py)
repair at 99aec9f. It changed only this checker. The strict gate and
isolated negative examples passed locally. The earlier workflow review
still concerns 5ed3c65. A separate fresh verification of the committed
checker and all release checks are pending. No new scenario score or push.

### FAIL at 5ed3c65, 2026-12-25 UTC

The independent release reviewer identified F1. Filing an invoice does
not protect a decline when staff leave “No invoice cited” selected.
The review demonstrated the uncited branch from committed source and
observed guest exposure on a separate unsupported decline. The exact
invoiced decline still needs its own live reproduction. All scripted
walks in the original review passed, including a fresh return under
negative clearing. The interrupted manual test had no payment and was
fully reconciled. The earlier recovery claims were untouched.

The separate pre-existing guest exposure of non-invoice review notes
and writer identities is B1. Lorenzo and RiverBank should decide whether
any staff notes should be public. Lorenzo can also decide on M1 (explain
guest restrictions) and M2 (open the exact company exhibit from the
invoice). See [the review record](discussion-log.md). No due dates set.
The independent author is extending the provisional check for F1.
No full demo regression or combined run on this failed release. No push.

## Release handoff at 4285ae6, 2026-12-25 UTC

**FAIL at 5ed3c65. The repair at 4285ae6 is unverified live. No push.**
One official full pre-push review and zero official re-reviews have run.
The last confirmed branch was origin/codex/tfe-scenarios-full at 6ead2e8.
Only this feature branch and the demo are authorized. Do not retry
either recovered historical claim. Exclude the savings proposal and
unstaged context updates. Use /private/tmp/tfe-scenarios-full.

The [independent provisional extension](../../../walks/bright-wire-invoice/guest-traces.md)
at 071928a adds a $90,000 order with a $89,000 exhibit. Both staff decline
without a citation. The platform stopped the demo run with a cybersecurity
flag before that case finished. Do not repeat the rejected action.
Cleanup verified both outstanding orders closed, seven credentials
revoked, $500,000 and no posting or hold. No reservation remains.

The offline [defensive API change](../../supabase/functions/api/wires.ts)
at 1d82391 and architecture record at 4285ae6 cover both filed and cited
invoices on the shared demo credential. The guest proxy must use that
credential as documented. A local serializer check failed before and
passed after the repair. The new database lookup, live guest boundary,
staff views and full affected walks remain unverified. Demo v150 still
precedes the repair. No deployment, further review or push took place.

Next for Codex, with the original goal parent
1. Read [the release log](discussion-log.md) and the private review report.
   Confirm the local and remote identities and reserve the demo. Check the
   updated checker and contract independently. Reconcile all deploy inputs
   with the actual demo before any authorized deployment.
2. Keep any verification within approved product use on fresh labeled
   test data. If a necessary live check remains blocked, record UNVERIFIED
   and do not push. No repeat of a flagged operation. No substitution of
   offline serializer results for live proof.
3. On the final candidate run the official independent confirmation of
   F1 and all touched paths, all local and exclusive demo gates, including
   the original regression, contracts, interruption, all supplements,
   fresh return and scope, staff register, invoice, guest privacy, legacy
   staff and combined 106/52. Only on READY push the exact reviewed
   candidate to the feature branch, then repeat affected deployed walks.
   Keep the hosted HTTP 402, provider limits and outstanding Bright,
   Harbor and Summit work separate. No change to prior combined scores.

## Release confirmation, 2026-12-25 UTC

Codex reserved the demo for the committed 4285ae6 candidate. The builder
will verify the deployed inputs before publishing the defensive change.
A separate offline reviewer is checking the cursor gate. The original FAIL
stands until fresh independent confirmation and the required gates.
See [the log](discussion-log.md). No change to the original obligations.

Independent review found a checker regression at 4285ae6. A second query
inside Promise.all can cause a missing or nullable cursor to pass. The
existing 12 sites passed individually. Hold deployment for a checker-only
repair and independent confirmation. The demo remains on v150.

The internal checker repair at f4a82b4 is under independent confirmation.
The two parallel query cases now fail as expected in the builder's CLI run.
Only this checker changed since 4285ae6. The release builder is preparing
the defensive API change for the demo. No release verdict yet.

Independent offline confirmation passed for the two cursor checks at
f4a82b4 and all existing sites. Future block-local shadowing remains a
limitation. Demo API v151 matched all 59 files in the release archive.
Signed-in isolated staff consoles use this service. Hosted Vercel returned
402. The provisional release walks and official re-review are pending.

The first official re-review at f4a82b4 returned UNVERIFIED. The reviewer
confirmed the new MP-1003 decline with both staff seats and guest views.
The adjacent guest supplement finished successfully after the time limit.
The last independent confirmation is restricted to that proof and ordinary
read-only retrieval of the same records. The full demo gates remain open.

The final independent confirmation returned READY for the remaining proof
on f4a82b4. Both staff seats reopened the originals and both decisions.
Guests saw the payment status without private details. Both official
re-reviews have run. The separate release decision depends on the full
project checks. The demo is reserved for those checks. No push yet.

**Release blocked at f4a82b4.** The unchanged demo regression failed
the operations listing in [reads.test.ts](../flows/reads.test.ts) at
line 115. The operations view missed a required test wire. Keep the
D23 assertion. No push. Independent invoice confirmation remains
separate. Remaining gates and evidence collection continue.

## Release handoff at f4a82b4, 2026-12-25 UTC

**FAIL. No push.** GitHub's codex/tfe-scenarios-full remains at 6ead2e8.
Demo v151 matched all 59 API files at f4a82b4. Both official re-reviews
are used. The invoice review reached scoped READY, but a separate release
gate failed. No production or main change. No post-push proof. Demo released.

The new D23 regression is Major at Normal reach. The unchanged [operations
list test](../flows/reads.test.ts) at line 115 missed another partner's
authorized synthetic order. The list always filters by the instance owner.
The detail handler has the same restriction in source. No further live
calls were made to check the detail. The earlier operations call had no
partner filter. The test uses the same demo credential as the guest proxy.
Resolve the intended staff and guest audiences before changing access.
Preserve private invoice reviews, partner isolation and owner-only returns.
Keep the original D23 assertions intact. Do not retry the recovered claims.

Lorenzo should review D23 as a distinct repair, with a separate scoped
decision on guest versus authenticated operations access. Do not bypass
the exhausted invoice confirmation allowance. The minor guest reload
guidance and exhibit link, pre-existing non-invoiced guest advice and
staff identifiers, and future cursor name shadowing limitation remain open.
The [log](discussion-log.md) has the private gate matrix and official reports.

The full combined run retained 106 API and 52 UI obligations. Cedar scored
22/22 and 12/12, Bright 14/50 and 9/28, Harbor 10/19 and 4/8, Summit 5/15
and 2/4. The API total was 51/106 with two flagged Summit substitutes.
Even the 49 excluding flagged substitutes cannot establish real provider
verification. The signed-in consoles were isolated local production
builds against the demo and reached 27/52. Hosted Vercel returned HTTP 402.
The original Bright identity evidence, client authority, actual callback
and effective consent remain open. No new credit from the provisional walks.
The independent Harbor and Summit work remains. Codex should continue at
/private/tmp/tfe-scenarios-full. Keep unstaged context edits and the
untracked savings proposal separate from any release candidate.

## D23 investigation, 2026-12-25 UTC

Codex has reserved the demo for a separate operations access check.
The prior release remains blocked. An independent author is checking
the staff and guest requirements before any implementation. Keep the
original D23 assertions and use only new synthetic records. No push or
reopening of either recovered return. See [the log](discussion-log.md).

[Decisions D18 and D23](../../architecture-decisions.md) separate local
staff access from cross-fintech search. The D23 target is wire list and
detail for authenticated operations and bank staff in one instance.
Other partners' private review materials remain outside this repair.
The shared demo credential must stay limited to its owner. A separate
ACH read-scope concern is unverified and needs its own assessment.

Independent author d23_walk wrote the [provisional D23 walk](../../../walks/d23-operations/walk.md)
and [assumptions](../../../walks/d23-operations/notes.md). The [read check](../flows/reads.test.ts)
uses labeled rejected archive records under two temporary offboarded
partners. Its reads require the deployed API. No prior payment history
or scenario points are claimed.

At e2e9123 the demo reproduced missing history in both roles. Existing
owner and guest limits held. See [the run record](discussion-log.md).
The proposed wire history is limited to identifying and classifying
an order. A repair and fresh live check remain pending.

**Hold at 8e41ad4.** The wire list and detail changes are built, not
yet verified live. The pre-deployment architecture review identified
commands that may still accept the archived identifiers. Codex will
verify the read-only boundary on disposable records before deployment.
No change to the prior release gate or to the actual hosted demo.

The [provisional D23 walk](../../../walks/d23-operations/walk.md)
now also covers command denial. The baseline at 84ea81b confirmed the
first command reached the state check. The separate preparation check
must wait for a verified owner guard ahead of any reservation. See
[the notes](../../../walks/d23-operations/notes.md) and
[run record](discussion-log.md). Demo unchanged.

**Built, not yet verified live at e09a09a.** Only four demo function
files changed since f4a82b4. The builder's preflight and narrow launch
instructions are in .cache/d23-build/README.md. Never deploy the
intermediate GET change alone. No migration or configuration changes.
Wait for the independent architectural verdict below. No push.

## D23 predeployment handoff at 6d3cbf7, 2026-12-25 UTC

**Architecture PASS. Built, not yet verified live. No push.** Independent
source review of e09a09a committed only architecture documents at 6d3cbf7.
The prior release FAIL at f4a82b4 remains in force. Demo v151 matched
f4a82b4 at preflight. The exclusive window is released to the next Codex
coordinator. This is a separate D23 item. Both official invoice re-reviews
were used. No additional confirmation of that release is authorized here.

Continue in /private/tmp/tfe-scenarios-full. Read .cache/d23-build/README.md
for the exact handoff, safe commands and red evidence. Read the
[walk](../../../walks/d23-operations/walk.md) and its [limits](../../../walks/d23-operations/notes.md).
Do not include the unstaged scenario notes or the savings proposal in a
candidate. Do not retry either recovered claim, touch production, push,
or repeat any flagged action.

1. Reserve the demo. Assign a fresh worker to verify the candidate and
   demo fingerprints again and deploy only the API to jynsipdvrgqdkeqrlzcv
   if they match. Verify all deployed files, including owner-before-key
   preparation, before exercising the three focused D23 flows. Never
   run preparation on an older deployment.
2. On new synthetic records only, verify cleanup, ownership and affected
   standard wire, approval, callback, Travel Rule and fresh return checks.
   Assign the separate browser worker the existing staff and guest
   walkthroughs on a supported fresh case. Keep access within authorized
   workflows. Record missing coverage explicitly.
3. Request an independent item review in fresh context. The done
   condition is authorized same-instance staff history with restricted
   fields, unchanged owner and guest boundaries, no access across
   instances, and no new authority to act on those records. The
   architectural review is separate from this live judgment.
4. Record the results, remaining release gate and handoff for Harbor.
   No scenario credit from the provisional checks. The original totals,
   outstanding Bright dependencies and hosted 402 are above. A future
   release still requires resolution of the exhausted review allowance,
   full regressions and mandatory independent review of its exact range.

## D23 demo verification, 2026-12-25 UTC

Codex reserved the demo for the committed 6d3cbf7 candidate. The API worker
will compare demo v151 to the previous release inputs before deployment,
then verify the deployed sources before the [provisional D23 walk](../../../walks/d23-operations/walk.md).
The separate staff and guest worker waits for the API checks to finish.
The earlier release remains blocked. No push. See [the log](discussion-log.md).

Demo v152 is active. The deployment worker confirmed that all 59 API
files match 6d3cbf7. Live behavior and independent confirmation are pending.

The three D23 API checks passed on demo v152. Both authenticated seats
could reopen the restricted history without acting on it. No temporary
archive rows remained. The payment regressions, local UI checks and
independent item review remain open.

The affected standard API regressions passed. Separately, a rejected
$1,000 EPS test order still had a $1,000 ledger hold. Codex should follow
up on automatic release after an approval refusal. The live observation
alone does not establish when the behavior began. See [the log](discussion-log.md).

The fresh return scope and missing-contact callback checks passed.
The submitting partner canceled the $1,000 order during teardown. There
were no pending debits on any of the 20 new source accounts at the end of
the API checks. No change to historical claims. At 14:09 UTC the demo
passed to the staff and guest worker. See .cache/d23-build/README.md for
evidence. UI and independent review remain pending.

The [staff](../../../walks/bright-wire-staff/walk.md),
[invoice](../../../walks/bright-wire-invoice/walk.md) and
[guest](../../../walks/bright-wire-invoice/guest-traces.md) checks passed.
The staff and guest consoles used isolated local production builds against
demo v152. The archive itself was checked by API. No new hosted UI,
non-invoice privacy or authorized payment claim. The worker released the
demo at 14:29 UTC. See .cache/d23-ui/README.md for evidence.

## Harbor handoff at 6d3cbf7, 2026-12-25 UTC

**D23 item PASS. Demo v152. Prior release FAIL remains. No push.** Independent
review of the deployed files, live results and source confirmed the limited
wire list and detail for authenticated operations and bank staff on the same
instance. Partner and guest reads stayed with the active owner. Foreign
orders were unavailable to all four roles. The archived references granted
no new payment authority. See [the record](discussion-log.md) and the two
local evidence indexes above.

Continue in /private/tmp/tfe-scenarios-full on codex/tfe-scenarios-full.
The demo is free. The last confirmed GitHub feature commit was 6ead2e8.
No new full regression or combined run. The last combined result remains
51/106 API with two Summit substitutes and 27/52 signed-in local UI. Cedar
22/22 and 12/12, Bright 14/50 and 9/28, Harbor 10/19 and 4/8, Summit 5/15
and 2/4. The provisional work adds no scenario credit. The provider
simulation, company clearance, Bright client authority, actual callback,
effective consent and last hosted HTTP 402 remain unresolved.

1. Codex should scope [Harbor Analytics](s4_exam_record_request.test.ts)
   under [Q13](DECISIONS.md), G14 and G16. Keep all original checks.
   Start with the actual record request and required staff access. Require
   a retrievable export before logging any completion. Use start-build
   and an independent walk, builder and reviewer. Summit follows Harbor.
2. Keep the two separate EPS issues for follow-up. Confirm whether an
   approval refusal should automatically free the hold. Assess instance
   scope of the pending approvals queue before any change, with the
   earlier ACH concern separate. No live cross-instance exposure in
   either queue was established by this work.
3. No new release review or release was performed. Both official invoice
   re-reviews were used. Resolve that limit with Lorenzo before a future
   release, then require all original gates and a fresh independent review
   of the exact candidate. Keep the unstaged scenario notes and savings
   proposal separate. No main or production change, historical claim
   retry or repeat of a flagged action.

## Harbor Analytics record request, 2026-12-25 UTC

Codex has reserved the demo. Independent author harbor_walk is checking
the [Q13 assumptions](DECISIONS.md) and original requirements for the
90-day request before implementation. Keep the older open or connected
activity in scope. Bank access to any new bundled export must wait for
TFE completeness review and release. No change to prior scores or release
status. See [discussion log](discussion-log.md).

The [provisional request walk](../../../walks/harbor-request/walk.md),
[assumptions](../../../walks/harbor-request/notes.md),
[API check](../../../walks/harbor-request/check.ts) and
[evidence checks](../../../walks/harbor-request/evidence.ts) separate
filing from release. Use `scripts/scenarios.sh --harbor-request` with
the demo environment. Keep the legacy member export out of the replay
because it can log a completion without creating a file.

Demo v152 rejected the valid bank request with HTTP 404. See [the
record](discussion-log.md). Implementation and independent review remain open.

See [the 19/8 mapping](../../../walks/harbor-request/notes.md) at 48f1aec.
The [staff setup](../../../walks/harbor-request/staff.ts),
[officer filing](../../../walks/harbor-request/staff.cjs) and
[shared queue](../../../walks/harbor-request/queue.cjs) use
`scripts/scenarios.sh --harbor-request-staff`. The first item covers
the request and its log at API positions 3 and 17 and console 6. The
original opening, wire and alert still need genuine provider evidence.

Demo v153 matches all 60 deployed files at f0fce43. On a fresh
labeled business the [request handler](../../supabase/functions/api/exam_requests.ts)
retained an officer filing for 90 days. The focused API check passed.
The original Harbor API replay passed filing, audit and the entity read.
Referrals, support and Win exposed gaps. Thirteen obligations were blocked
including opening without independent verification, payment, alert and
release. No new combined run. The signed-in staff screens and independent
review are pending.

The officer reached the new business under sign-in but could not yet
file from the UI. See .cache/harbor-ui/red.log. Separately, the next
[provisional records walk](../../../walks/harbor-records/walk.md)
and [assumptions](../../../walks/harbor-records/notes.md) cover
requested wires and their linked alerts on separate labeled accounts.
These checks cannot establish access to a complete client file.

The signed-in [officer filing and queue](../../../ui/src/components/ExamRequests.jsx)
at b6f6099 passed on an isolated local production build against demo
v153. The separate scored replay passed console 6. Position 5 lacks
referrals and support history. Positions 1 through 4, 7 and 8 remain
blocked. Independent review is pending. See .cache/harbor-api/README.md
and .cache/harbor-ui/README.md. No hosted check or push.

The next G16 walk at 4274644 lives in walks/harbor-records. Its
[check](../../../walks/harbor-records/check.ts),
[shared setup](../../../walks/harbor-records/records.ts),
[staff setup](../../../walks/harbor-records/staff.ts) and
[UI checks](../../../walks/harbor-records/staff.cjs) require an isolated
launcher and a real red run. No implementation or live result yet.

## Harbor handoff at 4274644, 2026-12-25 UTC

**Request intake PASS at b6f6099. Demo v153. Prior release FAIL
remains. No push.** Independent reviewer request_judge matched all 60
deployed API files to b6f6099. The original 19 API and 8 console labels
and order are intact. The focused Harbor evaluation earned 3/19 API
and 1/8 signed-in console with no substitute credit. The pending request
and audit are genuine. The company, account approval, wire and alert
still require independent evidence. No completed export or fulfilment.
The business isolation check was within one instance. A separate live
cross-instance check remains open. See [discussion log](discussion-log.md).

Continue in /private/tmp/tfe-scenarios-full on codex/tfe-scenarios-full.
The demo is free. The next G16 work is **unverified live**. Author
records_walk committed the provisional [wire and alert walk](../../../walks/harbor-records/walk.md)
and [limits](../../../walks/harbor-records/notes.md) at 4274644.

1. Reserve demo jynsipdvrgqdkeqrlzcv. Use a fresh builder, start-build
   and the independent G16 checks above. Add explicit API and staff
   options to the existing isolated launchers. Use the same four login
   checks as Harbor filing. Run the independent API check red first.
   Check the deployed v153 source against b6f6099 and the latest
   migration 20261225150000 before deploying any change.
2. Keep the existing ordinary reads. Bind the new exam views to the
   request, instance, company, account and time window. Verify two
   earlier wires and their own alerts across single-row pages, excluding
   the later order. Use only labeled demo cases. Cancel reservations,
   close alerts and verify posted balances, zero pending debits and
   revoked credentials. Never submit again after an uncertain result.
   Inspect the [API check](../../../walks/harbor-records/check.ts) and
   [shared setup](../../../walks/harbor-records/records.ts) before running.
3. Use a separate staff worker to exercise the real signed-in isolated
   production build against the deployed demo, red before UI changes.
   Both duty seats reopen the same request and verify the wire-to-alert
   links after reload. Require fresh independent judgment for the item.
   This supplement earns no scenario credit. No actual payment or
   external delivery.
4. Referrals, support, complete payment and alert histories, past open
   activity, access audit, controlled release, retrieval and timing
   still need their own work. Resolve Win and Q13 with Lorenzo and
   RiverBank. Summit follows Harbor. The last combined result remains
   51/106 API with two Summit substitutes and 27/52 UI. No newer combined
   or full regression run. Bright and provider conditions above remain.
   The last hosted Vercel result was HTTP 402.
5. The GitHub feature branch was last confirmed at 6ead2e8. No push
   under the exhausted invoice review allowance. Keep the old claims
   closed. Do not retry flagged actions or touch main or production.
   Preserve unstaged scenario notes and the separate savings proposal.
   Refresh the core README citation counts only if including those
   context edits in a future commit.

## Harbor records on 2026-12-25 UTC

Codex reserved demo jynsipdvrgqdkeqrlzcv for records_api. The
[provisional records walk](../../../walks/harbor-records/walk.md)
from records_walk covers outgoing orders and linked alerts only.
Independent author contacts_walk is preparing the referral and support
checks separately. No new credit, release decision or full regression.

Demo v153 returned HTTP 404 on the first alert page. All three labeled
orders were canceled and their alerts closed. No remaining debit
reservations. The API change is still pending.

Independent author contacts_walk committed [the support and referral
walk](../../../walks/harbor-contacts/walk.md) and [runner notes](../../../walks/harbor-contacts/notes.md)
at 9f48c63. [API checks](../../../walks/harbor-contacts/check.ts) and
[staff checks](../../../walks/harbor-contacts/staff.cjs) remain provisional.
No new records route is verified by those files yet.

The [wire query](../../supabase/migrations/20261225160000_exam_wire_records.sql)
and [request API](../../supabase/functions/api/exam_requests.ts) at 8cc0c5b
are deployed on v154. The focused API walk passed. Other-instance
credentials could not read either section. Three undecided approval
rows remained after each run despite cancellation and no pending debit.
Check the approval queue separately. The signed-in UI and independent
review are pending.

Both authorized logins reopened the case and matched the two earlier
orders to their alerts on an isolated local production build against
demo v154. The later order stayed in ordinary history. See
.cache/harbor-records-ui/{red,green,pages}. Independent review is pending.
The hosted console remains unverified.

Staff checks at b63f3b2 await item review. The later
[review walk](../../../walks/harbor-review/walk.md) and
[assumptions](../../../walks/harbor-review/notes.md) at bf655b8 are
provisional only. They require the support and referral work first.
Keep incomplete full cases pending. Confirm any narrower scope under
Q13 before implementing a production release.

**G16 scoped wire and alert item PASS at b63f3b2.** Independent
reviewer records_judge verified v154 and isolated staff evidence. No
score change. For Harbor's own approved account, ensure the original
alert check supplies request_ref and the console follows the filed
case from the member page. The demo is reserved for contacts_api.

The [contact API runner](../../../scripts/scenarios.sh) at 207cabc
reproduced the missing partner submission, HTTP 404. Staff launcher
preparation is separate. No contact or referral result yet.

Demo v155 at 6de001e passed the provisional contact API walk. Both
duties could match three written contacts to two referrals. Foreign
instance checks failed closed. The signed-in staff UI and independent
review remain open. No completed export.

Final v155 readback and additional privacy checks passed. contacts_ui
has the demo. Independent author harbor_acceptance is checking how to
bind the original Harbor obligations to that application's actual filing.
The supplement alone earns no credit.

The signed-in contact walk passed on an isolated local production
build against v155. An ordinary TFE analyst initiated two referrals,
then the officer and investigator reopened the original three written
questions and two linked referrals. The guest and other seats were
denied. The demo is free. Independent item judgment is pending.

## Harbor handoff at ecbdee4, 2026-12-25 UTC

**G16 contacts and referrals item PASS at 81b6c27. Demo v155 free.
Scored alignment at ecbdee4 unverified live. No new release or push.**
Independent reviewer contacts_judge matched all 61 deployed files and
92 UI sources and checked the raw signed-in evidence. See
.cache/harbor-contacts-api/README.md, .cache/harbor-contacts-ui/README.md
and [the discussion log](discussion-log.md). Only internal written
questions and compliance handoffs are covered. No outside delivery.

Continue in /private/tmp/tfe-scenarios-full on codex/tfe-scenarios-full.

1. Reserve demo jynsipdvrgqdkeqrlzcv. Read the provisional
   [original Harbor acceptance walk](../../../walks/harbor-acceptance/walk.md)
   by harbor_acceptance. The original 19/8 positions are intact. Run
   the actual case on an isolated copy of ecbdee4 with the demo settings.
   The filtered runner rebuilds reports. Avoid prior facts in its cache.
   Use scripts/scenarios.sh -f "scenario 4" and preserve the fresh
   .cache/scenario-coverage/s4.json. No historical claim retry, flagged
   action replay, legacy export or uncertain resubmission. Verify
   teardown and any actual reservations before transferring the demo.
2. A separate staff worker should use the checkout's isolated local
   production launcher and fresh facts from that same API run. With PW
   and CONSOLE_URL for that isolated build, run
   node core/verifier/scenarios/console_walk.cjs s4 and preserve
   .cache/scenario-coverage/console-focused.json. Use an independent
   reviewer for the strengthened original positions. No automatic credit
   for a provisional supplement. Last original Harbor result remains
   3/19 API and 1/8 console before ecbdee4.
3. Next is [G14](../../../walks/harbor-review/walk.md) at bf655b8.
   Keep the full filing pending without actual completeness. Confirm
   Q13 scope with Lorenzo and RiverBank. Older open and connected
   records, Win, complete payment and service histories, privacy,
   retrieval, audit and elapsed time remain open. No external delivery.
   Twelve undecided approval records remain from the canceled G16
   wire checks. Investigate separately without replaying an action.
4. No new combined run or full suite. Last combined baseline remains
   51/106 API with two Summit substitutes and 27/52 UI. The hosted
   console last returned HTTP 402. Bright and provider issues above
   remain unresolved. Summit follows Harbor. Do not push under the
   exhausted invoice review allowance. Last confirmed feature branch
   commit on GitHub was 6ead2e8. Preserve unstaged scenario notes and
   the separate savings proposal. Refresh core README citation counts
   if committing scenario context changes. No main or production work.

## Harbor original case verification, 2026-12-25 UTC

Codex reserved demo v155 for the independent [original case walk](../../../walks/harbor-acceptance/walk.md)
at ecbdee4. A separate worker will check the same receipt under staff
sign-in on an isolated local production build. The [release walk](../../../walks/harbor-review/walk.md)
is provisional. A full request cannot be closed with a partial response.
See [discussion log](discussion-log.md).

The deployed demo API reached five of Harbor's 19 original checks.
The three contacts and two handoffs matched this exact filing. The Win
read failed. Thirteen checks remain blocked. The UI worker now has
the same receipt and the demo. No new combined result.

Both signed-in duty seats reopened the exact filing after reload.
The focused console reached two of eight, with six blocked. See
.cache/harbor-acceptance-ui/README.md. Independent judgment pending.
The demo has passed to review_api for the G14 provisional walk.

The [G14 API runner](../../../scripts/scenarios.sh) at 7a3e229
reproduced the missing scope on v155. Implementation is pending.

Independent reviewer scored_judge passed the original Harbor filing
and history item at ecbdee4. A separate worker is preparing the
[staff release check](../../../walks/harbor-review/staff.cjs).

The provisional staff launcher is at 5e15303. Local database and
route checks passed per review_api. Demo verification remains pending.

The [G14 API walk](../../../walks/harbor-review/check.ts) passed on
demo v156 at b073b87. The officer received two identical downloads
after review and release of the separate written-support filing. The
full filing and empty control stayed pending. Additional privacy and
staff checks and independent judgment remain pending.

Both duties were denied direct histories on a support-only filing.
Only the original full pending filing showed its wires and alerts.
See .cache/harbor-review-api/README.md. The demo passed to review_ui.
Independent author full_walk is preparing a full filing inspection
check and identifying the missing Win and broader record sources.

The signed-in officer found no scope selector on the initial v156
run. Two setup cases stayed pending. Separately, [the scenario
decisions](DECISIONS.md) place Win outside the pilot. Support contacts
cannot supply that missing AI history.

The [provisional full inspection walk](../../../walks/harbor-full-inspection/walk.md)
and [assumptions](../../../walks/harbor-full-inspection/notes.md) by
full_walk at 25769c3 require TFE to see which sources are present and
which are missing on the original ecbdee4 case. The bank duty sees a
pending case. No full approval, delivery or credit. The G14 signed-in
release walk on the distinct support filing passed. Additional privacy
checks and independent review remain open.

The isolated [staff release walk](../../../walks/harbor-review/walk.md)
at 1fbed7e passed on demo v156. Only the requesting officer could use
the private attachment route. See .cache/harbor-review-ui/README.md.
Independent judgment is pending. The demo is reserved for full_api
to reproduce the missing full inspection details on the original case.

**Independent G14 provisional item PASS at 1fbed7e.** See
[limits](../../../walks/harbor-review/notes.md). The full request
remains pending. The [full inspection runner](../../../scripts/scenarios.sh)
at 8e35a68 reproduced missing source details. Use
`--harbor-full-inspection` and `--harbor-full-inspection-staff` in
the demo environment with the saved .cache/harbor-acceptance-api/scored/s4.json.
Verification of the repair is pending.

The demo kept its v156 API and applied [migration 20261225190000](../../supabase/migrations/)
at a6094b5. The original filing passed the detailed inspection check.
The prior evidence remained unchanged. The staff launcher is at
f72589f. Staff and independent verification remain pending.

## Harbor inspection handoff at 07ee30d, 2026-12-25 UTC

**Full inspection item PASS. The complete Harbor scenario remains
open.** Demo jynsipdvrgqdkeqrlzcv free on API v156 with SQL migration
20261225190000. Independent full_judge matched 61 deployed function
files, 120 migrations and 95 console sources to 07ee30d. Both
inspection revisions and four actual accesses remain in private audit.
No document, release or delivery for the original filing. The separate
support-only regression passed. See .cache/harbor-full-api/README.md,
.cache/harbor-full-ui/README.md and [discussion log](discussion-log.md).

The original case at ecbdee4 earned 5/19 API and 2/8 signed-in console
on v155. The original source facts are stored at
.cache/harbor-acceptance-api/scored/s4.json. The follow-up on v156
examined this same receipt, not a fresh scored run. Three contacts
and two referrals cannot stand in for Win. [The scenario decisions](DECISIONS.md)
keep that AI layer off in the pilot. Confirm Q13 with Lorenzo and
RiverBank, including record scope, direct access, older open or connected
activity, format and expected response time. Approval for real Win,
independent verification and screening, account approval, a real
$12,000 order and its linked alert must precede a new full filing.
Full release remains unimplemented. It still needs complete source
coverage across all seven sections, the unedited reviewed bundle,
two separate log checks, retrieval, timing and signed-in review of the
actual file. Never reuse a limited filing or call the legacy export.

Next in /private/tmp/tfe-scenarios-full, advance Summit Bio while the
above and Bright dependencies remain unresolved. Keep its original
15/4 positions, eliminate both substitutes and use start-build,
independent walks, fresh builders and reviewers. Preserve 106/52.
Last combined result remains 51/106 API with two Summit substitutes
and 27/52 UI. No newer combined or full regression. The console ran
locally under staff sign-in against the deployed demo. Hosted Vercel
last returned HTTP 402. No new release or push, both official invoice
re-reviews exhausted. GitHub feature branch last confirmed at 6ead2e8.
No production or main work, historical recoveries, flagged action
replay or uncertain resubmission. Preserve unstaged scenario notes
and the separate savings proposal. Update core README citation counts
if committing scenario context. Earlier approval queue issues remain.

## Harbor full record follow-up, 2026-12-25 UTC

Codex reserved the demo for the full file under provisional [Q13](DECISIONS.md).
Independent author bundle_walk is preparing the inspection and release
checks before further work. Preserve every original obligation. No approval
for Win, new score, release, outward delivery or push. Summit follows this
check. See [discussion log](discussion-log.md).

**Lorenzo's direction on 2026-12-25 UTC.** “Keep Win disabled and mark those checks open”. The AI conversation requirement and dependent
full export must remain open. No substitution by written contacts.

The [provisional source copy walk](../../../walks/harbor-bundle/walk.md)
and [assumptions](../../../walks/harbor-bundle/notes.md) at 5af570a
check two existing requests separately. No genuine nine-month-old movement
exists on either case. The API worker has the demo for the initial check.

The [API check](../../../walks/harbor-bundle/check.ts) at 65d2326
found no private working copy on v156. The [staff check](../../../walks/harbor-bundle/staff.cjs)
is ready for the isolated launcher. Implementation and review pending.

The demo v157 API and [migration](../../supabase/migrations/) at f59d72b
returned the same bytes twice on each separate full filing. Both
stayed pending. Read-only date checks used the actual event times,
without a nine-month-old transaction. The [staff launcher](../../../scripts/bright-wire-staff.mjs)
at d8fe1c5 awaits its run. Independent judgment pending.

The API's fresh written-support regression reached internal availability
in 46,299 ms. The full filing stayed pending. Signed-in staff reached
the full inspection and could not yet open its source copy.

The signed-in isolated staff walk at e343615 passed against demo v157.
Both cases stayed pending. The separate limited request produced two
matching downloads. See .cache/harbor-bundle-ui/README.md. Independent
item review is underway.

**Independent item FAIL at e343615.** An older partially captured
card hold or a payment changed after filing could disappear from the
working copy. Review also identified a separate UI restriction to
written-support releases. Real complete evidence, including Win, stays
unavailable. The demo is reserved for the first repair round.

The [boundary probes](../../../walks/harbor-bundle/notes.md) by
bundle_walk at ee3eed5 confirmed that a test order disappeared at the
earlier review cutoff. The retained card is a classification and
exclusion control only. See .cache/harbor-bundle-scope/.

The first repair at 5f05070 applied demo migration 20261225210000
on v157. The earlier order remained visible with its status unresolved.
The unrelated closed order stayed out. Staff verification and fresh
independent review are pending.

## Harbor bundle handoff at 4fdbd7e, 2026-12-25 UTC

**Independent provisional item PASS at a6d6235. Full delivery is
unverified and the original Harbor scenario is open.** Demo
jynsipdvrgqdkeqrlzcv free on API v157 and SQL migration 20261225210000.
Codex built the private full working copy, older activity selector,
validation and review controls and guarded release logic. The two
retained test cases remained pending. The API and signed-in isolated
local production UI matched each immutable file on reload and verified
its private access audit. Only separate written-support filings reached
internal availability. No hosted UI, external delivery or combined run.
See the [provisional walk](../../../walks/harbor-bundle/walk.md),
[open checks](../../../walks/harbor-bundle/notes.md), [discussion log](discussion-log.md)
and .cache/harbor-bundle-{scope,release-ui}/README.md.
Use scripts/scenarios.sh --harbor-bundle or --harbor-bundle-staff with
the two retained private receipts described in the notes.

Lorenzo said “Keep Win disabled and mark those checks open”. Do not
substitute other messages or award full export credit. The selector
includes older open and directly linked activity under provisional Q13.
A genuine older business card hold and a nine-month filing remain
unverified. Ask Lorenzo and RiverBank to confirm scope, direct access,
retention, format, cutoff and delivery time. Win evidence is disabled.
Independent provider and screening receipts, bank approval and the actual
Harbor order and alert remain absent. Complete coverage verification
and Win collection are unimplemented. The current service cannot
produce a complete full file. Downstream full review and release logic
was checked in code only. The original positive API and console checks
still need alignment with the implemented review contract and separate
duty permissions before a genuine positive run, preserving every
original obligation including both log checks and exact downloads.

Next, Summit Bio at /private/tmp/tfe-scenarios-full. Preserve 15/4,
106/52 and all original mappings. The last combined result remains
51/106 API with two Summit substitutes and 27/52 UI. The last focused
original Harbor run remains 5/19 API and 2/8 UI. Preserve provider
restrictions and all prior release limits. No push due to the exhausted
invoice review allowance. GitHub feature branch last confirmed at
6ead2e8. No main, production, historical recoveries, flagged action
replay or uncertain resubmission. Preserve unstaged scenario notes
and the separate savings proposal. No new full regression.

## Summit Bio, 2026-12-25 UTC

Codex has reserved the demo for Summit Bio. Independent authors
summit_walk and summit_score are preparing provisional checks for bank
placements and the original 15 API and four console positions. The
original scenario 3 describes an existing company. Funding and the two
authenticated client roles must be verified separately. Q12 remains
post-pilot. The example network is not evidence of live bank relationships
or external settlement. See [discussion log](discussion-log.md).

The [provisional access walk](../../../walks/summit-placements/access-walk.md)
from summit_walk assumes a bank-held E2E resolution and two authenticated
claims with separate bank approvals. Neither signer gains payment rights.
The [placements job](../../../walks/summit-placements/walk.md) follows
this one. See [assumptions](../../../walks/summit-placements/notes.md).
Claude Code took over from the paused Codex goal on 2026-12-25 and holds the
demo. Summit access passed its live walks and independent review at c192e04
(v159, migration 20261225221000), including account freezes and the signed-in
bank screen on a local build. Funding and placements are live at df42f55
(v160, migration 20261225230000). Summit scores 5/15 API and 2/4 staff with
no substitutes. The API placements passed independent review with four minor
findings in the log; the sweep screen has not had an independent review.
The demo now runs 8c0b3ff (v163, migration 20261226032000). Every wire takes
one saved decision, to send or to close, before the ledger is asked. Summit can
reserve a wire from its placements and withdraw it; [that walk](../../../walks/summit-payments/walk.md)
and its bank officer part passed live. Summit scored 7 of 15 core and 2 of 4
staff. Two independent reviews of v163 are in progress. No Bright account can
open, because no identity provider is connected. Lorenzo decided on 2026-12-25
to leave Persona unconnected for now; Middesk was never selected. Do not ask
him for keys. Therefore client-prepared Bright
wires and a real identity release are unverified. Sending Summit's wire needs a
real recorded call to Delta. The investor cash view is built, not deployed.
The review of Summit payments failed on two ways a wire could get stuck. Both
are fixed on top of v163, not deployed. `scripts/scenarios.sh --summit-payments-undo`
is the live check for the first one and has not run.

The signed-in [access check](../../../walks/summit-placements/access.ts)
at 22e6a82 failed on v157 because no mandate route existed. The staff
launcher is in preparation. Original score changes by summit_score are
staged outside Git in the private directory listed in the discussion log.

The isolated staff launcher at c9248ca built locally. The original
[alignment](../../../walks/summit-acceptance/walk.md) by summit_score is
integrated at 37c483c, unverified live. See [notes](../../../walks/summit-acceptance/notes.md).
The original first API position still requires independent company
verification. Keep funding evidence separate. Run the acceptance case
after deployment on its own isolated copy to avoid changing other reports.

Claude Code continuity only after the Codex goal is paused or stopped and the demo is free, see ~/Lorenzo/Github/cassandra-platform/.cache/TFE-HANDOFF.md.

## Bright investor cash view, 2026-12-25

Built in its own checkout from 77b5432, not deployed. Ana's active
administrator session gives Kate one permission to see balance, monthly
spend and runway, and removes it. Every view is saved before it is
answered. Staff see the permission and its views on the member page.
See [what runs today](../../../walks/bright-cash-view/walk.md) and
[the rules to confirm](../../../walks/bright-cash-view/notes.md).
Run `scripts/scenarios.sh --bright-cash-view` for the
[refusals before opening](bright_cash_view.test.ts) once it is deployed.
Granting and viewing cannot run on the demo until an identity provider
lets the bank open Bright's account. Scenario 1 also asks for the grant
at step 5, before Ana can be active, so its order needs a decision.
