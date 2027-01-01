# Architecture explorer discussion log

## 2026-12-10 | Published explorer freshness

- GitHub `main` and the latest Pages deployment both pointed to `6cd3dc9`. The [Pages run](https://github.com/Cassandra-Labs-Foundation/cassandra-platform/actions/runs/48413476443) passed deployment and its live explorer suite. HTTP downloads of `index.html`, `system.json`, `model.json`, and `stale.json` matched the corresponding files on `main` byte for byte. The published trace report listed no changed sources since the December 9 BSA-06 review at `4da737a`.
- The published navigation links to `ladder.html`. HTTP requests for `ladder.html` and `ladder.mjs` both returned 404. The Pages workflow's staging step on `main` omits both files. Publishing the files and covering the navigation link in the live suite remain open for the repository maintainers. This was a status check, so the workflow was left as it was.

## 2026-12-10 | Claude Code changes and Core API history

- GitHub's path-specific history puts the latest merged change to `core/core-api.yaml` at `ab74d59` on December 9 at 2:06 p.m. ET, and the latest handler change at `7aedf08` at 2:41 p.m. ET. Both are in the Pages deployment at `6cd3dc9`. The published inventory contains the Cedar Health EDD routes and the wire limit-exception decision route.
- The [merged Core discussion log](https://github.com/Cassandra-Labs-Foundation/cassandra-platform/blob/6cd3dc9/core/discussion-log.md#2026-12-09--cedar-health-due-diligence-in-the-core-scenario-2) records that the December 9 demo deployment matched `7aedf08` across 48 files. This check did not independently inspect the current Supabase deployment. December 9–10 Core API loop changes and candidate specs are in local files under `core/core-api-loop/`. They have not been incorporated into the published inventory.

## 2026-12-10 | Policy-to-tables Pages fix

- Added the missing ladder HTML and JavaScript to the Pages artifact and made the verification job wait for the HTML, JavaScript and stylesheet. The new browser test follows the overview link, loads the ladder index, opens a BSA policy and returns to the architecture map.
- The new test reproduced HTTP 404 on the published site and passed against the exact staging step's local output. GitHub Pages still needs to publish the candidate and run the live verification job. The repository's Pages workflow publishes only from `main`.
- Verification now checks out the revision recorded during the deploy job. A newer push to `main` cannot change which files the live job compares against the deployed artifact.

## 2026-12-25 UTC | Personal application sessions and BSA-06

- Reviewed the changed authentication path against 72f8359. Read BSA-06, index.ts, auth.ts, bsa.ts, the BSA flow assertions and the session implementation. Personal credentials are checked against the live session and an exact list of two operations. Before dispatch, a valid personal token receives 403 for account, payment, triage and officer decision routes. The BSA handler still returns 404 for a partner API token that reaches it. Existing staff role and segregation checks are unchanged.
- The [model](model.json) records the distinction and inspected revision. Updated the authentication source link in explorer.mjs and assigned client_sessions to the platform inventory. No new diagram or navigation. The focused demo test attempted a staff diligence read with Ana’s session. No browser run or hosted Pages publication in this item.

## 2026-12-25 UTC | Personal checking agreements

- Rechecked the source at 326149c against BSA-06, the dispatch path, authentication, agreement and BSA handlers, and role assertions in the BSA flow. Personal sessions can now reach two more operations. The agreement handler checks the administrator, business and pending state. No change to payment, investigation or officer authorization. The router still refuses BSA actions from a personal session. An ordinary partner API key that reaches the BSA handler receives 404. Staff with the wrong duty role receive 403.
- Updated the [model](model.json) snapshot after that trace. The function entry point remains at auth.ts line 219. Added agreements to the members domain and regenerated system.json. Six affected live flow files passed on demo, including bsa.test.ts. No new diagram or navigation, browser review or hosted Pages publication.

## 2026-12-25 UTC | Business account recommendation

- Regenerated the inventory for the staff recommendation operation, event, application columns and late refusal flow. The [database guard](../../core/supabase/migrations/20261225052000_opening_recommendations.sql) keeps the staff note out of the public event. No BSA-06 traced source changed. Kept the inspected revision for that separate trace. No diagram, navigation or hosted Pages change.
- 2026-12-25 UTC. Rebuilt the inventory after [the provisioning guard](../../core/supabase/migrations/20261225061000_opening_provisioning_guard.sql) and associated HTTP conflict handling. The BSA-06 trace was unchanged.
- 2026-12-25 UTC. Regenerated the inventory for the staff agreement read and the computed hold migration. This changes neither the BSA-06 trace nor the decision rule. No hosted Pages publication.
- 2026-12-25 UTC. Regenerated the inventory for the electronic delivery migration, privacy and deposit API changes and the stronger deposit flow. The traced BSA-06 sources remain unchanged. No hosted Pages publication.

## 2026-12-25 UTC | Bright payment and session trace at 2428a70

- Codex compared the four stale sources against 326149c, the BSA-06 policy, gate rules, wire reservation trigger, beneficiary checks, sharing handler and flow assertions. The default account cap diverges from the business snapshot on profiled wires. The dispatcher checks personal credentials on unsupported paths and permits inactive sharing instructions on the demo. This requires changes to the traced diagram labels, links, answer key and model. The initial local gate output is in .cache/architecture-2428a70/before.log.
- Updated the [traced model](model.json), [source links and labels](explorer.mjs) and [review answers](review/answers.md). The business reservation includes open wire commitments across midnight. A bank exception reruns the gate and cannot waive the callback check. For transfers, exactly $10,000 still skips the single-movement detector. The investigation and officer handlers distinguish a rejected session from a partner token that reaches the handler. Event failures after case creation or a decision are logged separately.
- [Domain declarations](../../scripts/gen_architecture.py) and the regenerated [inventory](system.json) now assign each API module exactly once. Local architecture, inventory, state, document, compiled requirement, syntax and navigation checks passed. See .cache/architecture-2428a70/gates.log and anchors.log in the build checkout. This was a documentation review only. No browser, hosted Pages or demo verification in this item. Codex should include the documentation in release review.

## 2026-12-25 UTC | BSA timer review at 698e217

- Compared all traced inputs with 2428a70. Only the body of postTimerSweep changed. Reviewed the [policy](../../compliance/policies/bsa/bsa.md#bsa-06-transaction-monitoring--case-management), partner refusal, alert and timer records, investigator authority, deadline from detection, separate officer check, outcomes and event error handling against the linked [flow](../../core/verifier/flows/bsa.test.ts). All nine bsa.ts source and flow anchors remain accurate. The separate sweep now writes a nonempty pair of bounded pages together and reports write failure. No change to decision authority or deadline calculation. Regenerated the inventory for the file length and getCase location. No navigation or diagram change, browser check or Pages deployment.

## 2026-12-25 UTC | Wire return review at 352d278

- Compared wires.ts to 698e217. Rechecked BSA-06, runGate, the default account and profiled business checks, callback and second approval, the business reservation trigger and unchanged complete-wire flow. The exception still reruns the gate and cannot lift the callback hold. Its source moved to line 1417. A return compensates a settled debit and remains outside the traced outbound path. The reservation does not change how prior volume is counted. Updated the manual snapshot, exception link and generated inventory. No navigation or visual changes.

## 2026-12-25 UTC | Confirmation and return review at 8db5293

- Compared the traced inputs to 352d278. Only wires.ts changed. Rechecked BSA-06, the large movement flow, runGate, the business reservation trigger, beneficiary screening, limit and callback requirements, separate approval and confirmation. The bank exception retries the outbound gate at line 1416. Callback and separate approval still apply. The canonical completion evidence and the return owner checks fall outside that outbound decision. Updated the manual snapshot, source link and inventory. No topology or navigation change, browser check or Pages deployment.

## 2026-12-25 UTC | Incoming staff register at 8e007e1

- Compared the traced sources with 8db5293. Only inbound.ts changed. Rechecked BSA-06, the book transfer inflow detector and flow, the inbound receipt walk, screening and funding decision, filing trigger, triage deadline and bank return. The incoming hold still writes its own alert and timer under the two-business-day rule. The staff read uses account, partner and demo filters. It reads a separate ledger balance without changing any receipt or alert. No change to the outbound payment gate, manual topology or navigation. Updated the manual snapshot and generated inventory. No Pages deployment.

## 2026-12-25 UTC | Invoice review at 914aa05

- Compared the traced sources with 8e007e1. Only wires.ts changed. Rechecked BSA-06, runGate, the large transfer flow and the held-wire flow, business volume reservation, beneficiary screening, the analyst reference and bank decision. The owner-scoped bank retry at wires.ts line 1430 passes limitException and resumes large movement monitoring. It retains the original preparer and a separate second approval. The profiled callback condition remains active for approval and confirmation. Filing or citing an original is outside the movement gate. Updated the manual snapshot, retry source line and generated inventory. No topology change or Pages deployment.

## 2026-12-25 UTC | Invoice history at 85eb631

- Compared the manual sources with 914aa05. Only wires.ts changed, at the common list and detail serializer. The shared demo credential now receives a null exception when the recommendation cites an invoice. Reread BSA-06, runGate, the large transfer flow, the held wire flow, the volume reservation, analyst record and bank retry. The bank still reads the original event, returns an approved wire through runGate at line 1430 with large movement monitoring and requires separate approval. The profiled callback condition still bars release. The public event projection and outbox serialization operate after evidence creation and outside the movement gate. The original event ID remains the delivery mark key. No diagram or navigation change. No Pages deployment.

## 2026-12-25 UTC | Filed invoices without a citation at 1d82391

- Reviewed the BSA-06 policy, gate predicates, reservation trigger, wire reads, staff review, bank decision and approval path against 85eb631. The shared demo read now checks the owner's archive after loading review events. It reads only wire IDs. A filing or a citation suppresses the exception. A failed archive read stops the response. The guest proxy uses the shared key under the deployment contract. Staff and owning partners still receive the original review.
- Bank approval still runs the movement gate at wires.ts line 1451. The exception bypasses only the limits. Large movements still reach monitoring and the separate approval and callback requirements remain. Checked the transfer, large movement, Bright limit and provisional invoice assertions in source. The offline serializer check covered both outcomes and staff preservation. The archive query and full walk remain unverified live. No release or Pages deployment.

## 2026-12-25 UTC | Local wire history and owner checks at e09a09a

- Compared the D23 changes with f4a82b4 and the BSA-06 trace with 1d82391. D18 and D23 allow dedicated bank and operations staff to read local history. The [dispatcher and authentication](../../core/supabase/functions/api/auth.ts) resolve one active owner for an unbound staff token. Both wire reads join the partner on the authenticated instance before pagination. Only dedicated, unbound operations and bank credentials can see another local partner's wires, including suspended or offboarded partners. The response includes the order and account references, amount, payee name, purpose, status, approval status and time. Only owner rows get review and control lookups. The guest proxy must use the shared demo credential.
- The initial read change at 8e41ad4 left several commands with broader access. At e09a09a, preparation checks the source owner before reserving a key. Completed retries check the saved wire and account. Confirmation, cancellation, rejection and their simulation aliases require the owner before replay or settlement. [Second approval and rejection](../../core/supabase/functions/api/eps.ts) check ownership before reading the approval. The [callback handler](../../core/supabase/functions/api/wire_callback.ts) checks the profiled owner before its receipt procedure. The [profile trigger](../../core/supabase/migrations/20261225110000_wire_callback.sql) locks that ownership. [Travel Rule filing](../../core/supabase/functions/api/bsa_program.ts) checks the core wire owner before testing the amount or writing evidence. Limit decisions and returns retain their owner checks.
- Rechecked the business reservation, screening and limit predicates, held wire, bank retry, large movement alert and separate approval against the source and flow assertions. The gate runs at wires.ts lines 302 and 1492. An exception bypasses only the limits. The callback condition still bars approval at eps.ts line 265 and confirmation at wires.ts line 532. Updated the manual snapshot and source links. No diagram or navigation change.
- Offline review only. The [provisional checks](../../walks/d23-operations/notes.md) use rejected orders without bank profiles, so callback refusal alone cannot prove the owner predicate. They do not establish suspended-partner behavior, live replay of every status, staff sign-in or broad isolation across other rails. ACH and separate release attestations remain outside this trace. No deployment, live verification or Pages publication in this review.

## 2026-12-25 UTC | Exam request console

- The [filing route](../../ui/src/pages/api/staff/exam-request.js) passes the authenticated bank officer credential to the core. The read proxy requires a bank BSA officer or TFE compliance seat and one business reference. The [exam request handler](../../core/supabase/functions/api/exam_requests.ts) limits the queue to the current owner and instance. The [provisional staff walk](../../walks/harbor-request/walk.md) verified the pending intake and both staff reads on demo v153 using an isolated local production build. Filing grants no release or payment authority. No change to the manually traced BSA-06 path or publication.

## 2026-12-25 UTC | Exam request records at 2230359

- Compared with e09a09a. In the [wire handler](../../core/supabase/functions/api/wires.ts), the new import and GET branch pass an explicit request reference to the [exam handler](../../core/supabase/functions/api/exam_requests.ts). The ordinary list and payment commands remain unchanged. The separate alert route also requires the reference. Both reads require a bank BSA officer or TFE investigator. The [query](../../core/supabase/migrations/20261225160000_exam_wire_records.sql) binds the active duty credential, instance, current partner, business and originating account to the pending request. It returns current outcomes for records created in the window and omits the investigation notes.
- Rechecked [BSA-06](../../compliance/policies/bsa/bsa.md), the [movement gate](../../core/supabase/functions/api/transfers.ts), [event creation](../../core/supabase/functions/api/bsa.ts) and related assertions. Wire preparation at line 303 and the bank retry at 1494 still reach the gate. A limit exception leaves the large movement check in place. The alert links to its creation event by event_id and the event identifies the original wire. The callback requirement remains at [second approval](../../core/supabase/functions/api/eps.ts) line 265 and confirmation at wires.ts line 533. The new read neither writes an alert nor triggers the gate.
- Source review only. The [independent walk](../../walks/harbor-records/notes.md) covers canceled orders and linked alerts. No complete history, release, deadline, provider or external delivery claim. Updated the inspected revision and call sites. No change to navigation or Pages publication.

## 2026-12-25 UTC | Summit access at b3b90b0

- Compared with 2230359. Rechecked [BSA-06](../../compliance/policies/bsa/bsa.md), the dispatcher and [session authorization](../../core/supabase/functions/api/auth.ts), the exchange and revocation path, pending administrator tests in the agreement and sharing handlers, and [triage and officer checks](../../core/supabase/functions/api/bsa.ts). The sweep prefix selects a separate SQL session lookup. A live session can read and revoke itself only. Both kinds of personal credentials receive 403 before dispatch to triage or a filing decision. The [BSA flow assertions](../../core/verifier/flows/bsa.test.ts) cover ordinary partner refusal at the handler and the independent investigator and officer roles.
- This is a source review of the authentication change only. See the [Summit verification record](../../core/verifier/scenarios/discussion-log.md). No new diagram, hosted publication, browser review of the explorer or BSA flow execution.

## 2026-12-25 UTC | Summit placements at 81d0892

- Compared with b3b90b0. Four traced sources changed. [Session authorization](../../core/supabase/functions/api/auth.ts) adds three sweep operations to the closed list and still returns 403 before BSA triage or officer decisions. The [inbound handler](../../core/supabase/functions/api/inbound.ts) only exports its balance helper. The [client session handler](../../core/supabase/functions/api/client_sessions.ts) shares its demo project check. The [generated predicates](../../core/supabase/functions/api/gate_rules.gen.ts) add one gate and a new fingerprint, with the movement predicates unchanged.
- The [sweep handler](../../core/supabase/functions/api/sweep_placements.ts) moves money outside runGate. It counts toward no payment limit and raises no large movement alert. It checks holds, freezes and safe mode before each posting. Whether [BSA-06](../../compliance/policies/bsa/bsa.md) monitoring should see sweeps is an open question for the policy owner. Source review only. Not deployed.
## 2026-12-25 UTC | Freeze suspends sweep access at a9349bf

- Compared with b3b90b0. An independent review found that [sweep eligibility](../../core/supabase/migrations/20261225220000_sweep_access.sql) ignored account freezes. The [replacement](../../core/supabase/migrations/20261225221000_sweep_freeze.sql) checks account and institution freezes. Reviewed the [session exchange](../../core/supabase/functions/api/client_sessions.ts) and the claims that cite it. They describe which routes a session reaches and did not change.

## 2026-12-25 | Personal wire authority and payee callback at a4ec413

- Compared with a9349bf. In the [dispatcher](../../core/supabase/functions/api/auth.ts), an active administrator or approver session now reaches wire preparation, approval, confirmation, cancellation and the single wire read. It still receives 403 before BSA triage or an officer decision, as do pending, viewer and sweep sessions. The agreement and sharing handlers still require a pending role to sign or file. An active administrator can read, and can withdraw a sharing instruction.
- [Wire preparation](../../core/supabase/functions/api/wires.ts) checks personal authority before it claims a key, then reaches the same gate at line 322. The bank retry at line 1586 is unchanged and keeps the original preparer. The new preparer trigger fires before the volume reservation and changes neither amounts nor limits. The large movement alert is unchanged.
- The callback condition at [second approval](../../core/supabase/functions/api/eps.ts) line 278 and confirmation at wires.ts line 566 now accepts a filed call or a payee the same business already confirmed and paid. A client's approval runs in [one database transaction](../../core/supabase/migrations/20261226020200_beneficiary_callback.sql) with the same condition. Corrected the claims that said no callback evidence can exist. The [database test](../../core/supabase/tests/05_client_wires.test.sql) uses synthetic calls.
- Source review only. No live run, browser review of the explorer or Pages publication.

## 2026-12-25: identity release repairs (Claude Code)

- The approval and the release now take [the same locks over the whole ownership file](../../core/supabase/migrations/20261226022000_identity_file_gaps_and_age.sql), in id order. The README says so. The hand-traced slice reads none of the changed files, so its claims were not touched.

## 2026-12-25 UTC | Summit payment sessions and funded wires on 4a371b9

- Compared with a4ec413. The [dispatcher](../../core/supabase/functions/api/auth.ts) looks up payment sessions separately and gives them the five wire operations only. They still receive 403 before BSA triage or an officer decision. The agreement and sharing handlers now refuse every scoped session.
- [Wire preparation](../../core/supabase/functions/api/wires.ts) at line 323 and the bank retry at line 1752 pass the value of free placements to the same gate. Only the [funds check](../../core/supabase/functions/api/transfers.ts) uses it. Its refusal moved to a helper with the same evidence. Limits, the large movement alert and the structuring checks are unchanged, and they run before any hold.
- A declined client wire is now closed as rejected and its hold voided. Second approval and confirmation keep the callback condition.
- The ledger returns inside a [release](../../core/supabase/functions/api/wire_funding.ts) are postings between the customer's own balances. They pass no movement gate and raise no alert. The wire itself did. Source review only. Not deployed.

## 2026-12-25 UTC | Every wire claimed before the ledger call

- [Confirm, cancel and reject](../../core/supabase/functions/api/wires.ts) now share [one release module](../../core/supabase/functions/api/wire_release.ts), and the claim applies to every wire. The conditions for approval, confirmation and the payee call are unchanged, as are movement limits, alerts and BSA decisions. Line references were moved and the changed handlers reread. Source review only. Not deployed.

## 2026-12-25 UTC | The bank can end two stuck wires

- Reread [wires.ts](../../core/supabase/functions/api/wires.ts) and [wire_funding.ts](../../core/supabase/functions/api/wire_funding.ts) after the fixes to the Summit payments review. The limit exception node said a gate error leaves the wire in pending_approval. It now goes back to in_review, so the text was corrected.
- Approving again runs the same movement gate with the same exception. A decline after an unfinished approval is a second event. Undoing an interrupted release posts only between the customer's own balances, passes no movement gate and raises no alert. Limits, alerts, triage and officer decisions are unchanged. Source review only. Not deployed.

## 2026-12-25: Persona for people, switched off (Claude Code)

- The [provider boundary](../../core/supabase/functions/api/verification_provider.ts) has its first entry, so the README no longer says it has none. The [check handler](../../core/supabase/functions/api/kyc.ts) reads one open inquiry per person and returns a one-time form link that is never stored. The hand-traced slice reads neither file. Not deployed and never run against Persona.

## 2026-12-26: a partial wire is sent once (Claude Code)

- Reread the confirm path in [wires.ts](../../core/supabase/functions/api/wires.ts) and [the release module](../../core/supabase/functions/api/wire_release.ts). A repeated partial confirm used to take the claim again and pay. It now voids the hold and never pays. It still needs the approval, the payee check and, on a client's wire, an administrator, which the handler checks before it. Limits, alerts, triage and officer decisions are unchanged. The README gained one sentence. Source review only.

## 2026-12-26: a card capture is charged once (Claude Code)

- Reread [cards.ts](../../core/supabase/functions/api/cards.ts). Authorizing a card is unchanged, so what the traced slice says about it still holds: the hold passes the same gate and counts toward the daily cap. Capture, reversal and expiry moved to [card_moves.ts](../../core/supabase/functions/api/card_moves.ts), which saves each one before the ledger call. They pass no gate, as before. The README gained one sentence. Source review plus the live card flows.

## 2026-12-26: card captures, two leftovers (Claude Code)

- Reread [cards.ts](../../core/supabase/functions/api/cards.ts): the only change is that a new capture of a fully captured card is refused. Authorizing a card is unchanged, so the hold still passes the same gate and counts toward the daily cap. [card_moves.ts](../../core/supabase/functions/api/card_moves.ts) now keeps the amount of a capture that was never charged.
- Reread [the wire read](../../core/supabase/functions/api/wires.ts): another partner's wire no longer carries an empty `reservation` field for staff. No payment path changed. No traced claim or line refers to either place. Source review plus the live card and read flows.

## 2026-12-26: a capture repeated by staff (Claude Code)

- Reread [cards.ts](../../core/supabase/functions/api/cards.ts): a capture's key now belongs to the card, so staff who repeat a partner's capture no longer charge again. Authorizing a card is unchanged, so the hold still passes the same gate and counts toward the daily cap. No traced claim or line refers to the changed place. Source review plus the live card flows.

## 2026-12-28 | Policy generation

- Reviewed the policy changes against `9e428bb`. The [BSA-06 table](../../compliance/policies/bsa/bsa.md#L162) names the alert type, source event ID and case narrative through shared fields. Their selectors still resolve to `bsa_alert.alert_type`, `bsa_alert.event_id` and `case.summary`. Triage and decision deadlines are unchanged.
- Reread the [alert and decision handlers](../../core/supabase/functions/api/bsa.ts) and [BSA flow assertions](../../core/verifier/flows/bsa.test.ts). An officer can still record a decision without committee concurrence. The [rebuild](../../scripts/rebuild_artifacts.sh) now checks the reviewed documents before extraction. Updated those two source fingerprints in the [model](model.json). The original trace still opens BSA-06 at line 153 of `5c7dc66`. This was a source review only.

2026-12-29. Flaky live check on the Engineering detail box (Claude Code, at Lorenzo's request).
- Symptom: `verify-live` failed test 16 of [the end-to-end test](e2e/explorer.e2e.mjs), "the choice survives a reload", on run 52404823265 (`2353c1f`, passed on rerun with no change) and on run 52110692935 (`16c58fd`, 2026-12-27). Neither commit touched the explorer.
- Cause, confirmed: [explorer.mjs](explorer.mjs) fetched `model.json` and `system.json` with a top-level `await` and only afterwards read the saved choice and set the box. A page's load event does not wait for those fetches, so on the published site the box could still be at its unchecked default when the page had loaded. A click made in that window was also shown and then undone by the first render.
- Reproduced locally by making the test's own server deliver `.json` files 300 ms late (`SLOW_JSON_MS=300`, new): the unfixed explorer fails the same assertion as the live runs.
- Fix, in the explorer: the saved choice is put on the box before the fetches, and the box starts disabled in [index.html](index.html) and is enabled after the first render. The existing assertion was not changed.
- New test, "on a slow connection a saved Engineering detail choice shows at once and waits for the map": it holds the two model files back (the real files still arrive) and requires the box checked and disabled at load, then checked and enabled once the map is drawn. It fails on the unfixed explorer.
- Checked locally: on the unfixed explorer with slow files, 18 of 20 tests pass and the two above fail; on the fixed explorer, the full suite passed 20 runs in a row, alternating normal and slow files. Not yet verified: the published site, which `verify-live` checks after a push.
- Decision made while fixing, for Lorenzo to accept or change: the box is disabled (greyed) for the moment the model is loading. Alternatives considered: leave it enabled and queue the click until the model arrives (more code in a one-file script, and the map still could not respond); or only make the test wait (hides the wrong state a reader sees on a slow connection).
- Not changed: `.skills/visual-control-architecture/assets/control-depth.html`, an older standalone copy that neither fetches a model nor saves the choice, so it has no such race.
- Pushed as `6e2c87c` on Lorenzo's go-ahead ("Commit and push"), after the explorer suite (normal and slow files), the navigation tests, the full rebuild, the typecheck and the hermetic suite passed on it. Hosted result: doc-gate 52417530117, core-ci 52417530263 and pages 52417530243 all passed. The pages run's check of the published site passed 20 of 20 on the first attempt, including test 16 and the new slow-connection test. Verified on the published site by that run only; one green run does not prove a race is gone, so a repeat of the old failure should reopen this.


2027-01-02. Traced path reread after the payee screening change (Claude Code).
- Why: commit `86b020f2` (every outgoing wire's payee is screened, see `core/discussion-log.md`, same date) changed five fingerprinted sources: `wires.ts`, `wire_callback.ts`, `eps.ts`, `sdn.ts` and `gate_rules.gen.ts`. The pre-push hook's `check_architecture.py` refuses a push until the claims that rest on them are reread. Done locally by the session that made the change, not by the `architecture-retrace` workflow, so no CI model call was spent. The workflow's own instructions were followed.
- Three claims in [model.json](model.json) changed. Nobody but the author of the change has read them against the code yet; Lorenzo or a reviewer should.
  1. Daily limit check, review boundary. Was: "A profiled or personally prepared wire also needs a clear beneficiary name check before the gate." Now: every outbound wire needs a clear comparison of its payee's name with Treasury's sanctions lists before the gate, and a matched, missing or uncomparable name, or lists that cannot be fetched or are over 30 days old, refuses the wire. Code: `wires.ts:355` (the comparison, ahead of the gate at `wires.ts:378`), `wire_callback.ts:106`, `sdn.ts`.
  2. Hold a wire or reject another payment, behavior. Added: the bank cannot approve the exception for a wire with no clear payee name comparison on record. Code: `wires.ts:2069`.
  3. Same node, review boundary. Added: no wire can receive second approval or confirmation without a clear comparison on record, and the comparison is made once, at preparation, not again at release. Code: `eps.ts:298`, `wires.ts:908`, `wire_callback.ts:60`, and the database guard in `core/supabase/migrations/20270102000000_screen_every_wire.sql`.
- Not changed: every node's file, line, test and test line (they cite `transfers.ts`, `bsa.ts` and their tests, which the change did not touch), the internals, the gap, and [the expected answers](review/answers.md): none of the twelve rests on which wires are screened.
- Snapshot: revision `86b020f2`, reviewed 2027-01-02, the five fingerprints recomputed, one sentence added to the method.
- [explorer.mjs](explorer.mjs), "Payment execution & controls": the limit sentence now says every wire, and its source links for the changed files point at the current lines. Three of the old `wires.ts` line numbers (324, 725, 1754) were already off before this change; they now point at the gate call (378), the confirmation check (908) and the exception retry (2199). One link added: the generated screening rule (`gate_rules.gen.ts:169`).
- [README.md](README.md): the wire paragraph says the same.
- Checked locally: `check_architecture.py` passes, the navigation tests pass (5 of 5), the browser suite passes (20 of 20). Not yet verified: the published site, which `verify-live` checks after a push.
- Later the same day: the wording fix `6121cee6` changed one refusal sentence in `wire_callback.ts` and one call in `wires.ts` (a wire in review is told to decline the exception, not to cancel). No line moved and no traced claim rests on that sentence. Both files reread, their two fingerprints recomputed, snapshot revision moved to `6121cee6`.
