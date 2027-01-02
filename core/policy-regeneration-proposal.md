# Redrafting the policies against the policy API

Written 2026-12-31 by Claude Code for Lorenzo, who asked: "I want to regenerate the policies based on the new API." This page is a proposal. Nothing in it is applied: `meta-prompt.md` and every `prompt.md` are untouched and nothing was dispatched. A pilot on one policy ran the same day; its result is below. Background on the API itself is in [policy-api.md](policy-api.md).

## Are the policies written against the new API?

One column is. The rest is not, and a redraft run today would not change that.

- **The input column is.** In the 26 policies that have a `prompt.md`, the "What's needed" cells cite the shared fields 1,717 times, for example `policy_evidence.plan_id` `from capital`. The [compiler](../scripts/policy_api.py) put them there on 2026-12-28.
- **Everything else was written before the API existed.** The capitalization policy, for example, was last drafted on 2026-06-19 by `claude-sonnet-4-6`. In those 26 documents the same facts are named 845 more times outside the input column (in the behaviour paragraphs, the "Produced" column and the alerts) and every one still uses the old name, for example `capital.plan_id`.
- **No model has drafted a policy since the API landed.** The regeneration workflow last ran on 2026-11-19. The path "model writes a draft, compiler binds it" has only been run with hand-made drafts in the generation walk.

## What the model sees when it drafts

Checked by assembling the real prompt for capitalization with [prepare_policy.py](../.skills/policy-prep/scripts/prepare_policy.py). No model call. The prompt is 470,492 characters.

| Part of the new API | Does the model see it? | Where |
|---|---|---|
| The seven objects, their shared fields and selectors | Yes | A "Banking policy API" section at the top of DESIGN_NOTES, 71,412 characters |
| `stages` (the checks before acting) | Yes, all 49, for every policy | The same section, under "Checks before acting" |
| `producers` (which writer records which row) | No | Only the 31 writer names and their layout names are listed |
| This policy's published rows | Yes | A table at the end of DESIGN_NOTES, inputs already in API names |

So the earlier reading, that a draft is written the old way and bound afterwards, was half right. The inputs block does carry the API. Three things still pull a draft away from it:

1. **The standing instructions never mention it.** `meta-prompt.md` is the system prompt. It says nothing about the seven objects, selectors or published rows. Its example of an input cell is the old style, `applicant.identity`.
2. **The standing instructions contradict the notes.** The system prompt says "Default to deletion" and "Question every requirement", and its planning step says to decide the full control set. The notes say to preserve every published row. The save gate enforces the notes.
3. **The old vocabulary is three quarters of the prompt.** 359,703 characters of entity, event and timer tables follow the API section. Every fact the API renames appears there under its old name as well.

## What the save gate does to a draft

Tried on the capitalization document in memory, one change at a time:

| The draft… | Result |
|---|---|
| names a fact in API terms in a behaviour paragraph | Accepted, and the compiler turns it back into the old name |
| names a shared field in prose without a selector | Whole draft rejected |
| drops one published row | Whole draft rejected |
| rewords one deadline | Whole draft rejected |
| adds one input code to a published row | Whole draft rejected |
| adds a new row | Accepted, and its input is bound to the API |

Two consequences:

- **A redraft can only rewrite the prose and add rows.** It cannot change, merge or drop any of the 1,232 published rows. If the aim is fewer or more uniform controls built on the seven objects, regeneration cannot deliver it. That needs the open decision in `TODO.md` section 16 on whether a changed obligation starts in `prompt.md` or in the document.
- **The API is confined to one column by design.** Even a model that wrote the whole document in API terms would have it undone everywhere but the input cells. The "Produced" column is frozen in old names by the row check.

## What a workflow dispatch does

Read from [regenerate-policy.yml](../.github/workflows/regenerate-policy.yml) and its run history.

- **Output.** One pull request per policy against the branch it was dispatched from, on a branch named `regen/<slug>-<run id>`. It never commits to main. A policy switched off in the manifest is skipped, so 25 of the 26 can run this way.
- **Cost.** One model call per policy (`claude-opus-5-5`, effort high). BSA takes a second call, because it is the only policy with a requirements file to recompile. The last run, liquidity on 2026-11-19, used 269,402 input and 54,503 output tokens. Only the 7,648 tokens of `meta-prompt.md` are cached; the notes, which are the bulk and nearly identical across policies, are not. With the API section added since, expect roughly 300,000 input tokens a policy, so about 7.5 million input and 1.4 million output tokens for all 25. That is an estimate.
- **Checks inside the job.** The save gate above, then `regenerate_policy.py <slug> --check` on the saved file.
- **Checks on the pull request.** None of ours. On the one open regeneration pull request (number 29, liquidity) only GitBook and Vercel reported. The gate rules proof, the policy API gate, the vocabulary checks and the full rebuild first run after the merge, on main.
- **Never used this way.** All 19 runs were started by a push. It has never been dispatched by hand.

## Proposed wording for `meta-prompt.md`

Applied to `meta-prompt.md` on 2026-12-31 on Lorenzo's instruction, with one more line saying every control heading ends with its `{#anchor}`. See "Third round" below.

For Lorenzo to apply or reword. Three insertions. They do not change the document format.

**1. A new section after CONTROL IDs.**

```text
POLICY API AND PUBLISHED ROWS (binding whenever DESIGN_NOTES contains "Banking policy API")
- DESIGN_NOTES opens with the policy API: seven review objects (Party, Resource, Event, Evidence, Decision, Obligation, Finding), each with its own shared fields. Treat it as the first vocabulary. The entity tables below it are the sources those shared fields are drawn from.
- If DESIGN_NOTES ends with "Existing EVENTS rows for this policy", that table is the locked part of the control inventory. Every listed control ID and every listed row must appear in your EVENTS tables with the same trigger code, exactly the same set of input codes, exactly the same set of produced codes, the same deadline wording and the same timer code. Do not merge, split, reword or drop a listed row, and do not add a code to one. A draft that changes one cell of one listed row is discarded whole. "Default to deletion" and "Question every requirement" apply to prose and to anything you would add, never to a listed row.
- Copy the input codes of a listed row exactly as the table prints them, selector included: the shared field in backticks, then its `from` selector in backticks.
- In a row you add, cite a shared field with its selector, copied from the "Source → selector" column, whenever the policy API lists the fact. If it does not, cite the source field directly. Never write a shared field without its selector and never invent a selector.
- Do not write action checks. The compiler adds them under the table from the "Checks before acting" list. Where that list names one of this policy's controls, SYSTEM BEHAVIOR must not say the dependent act may proceed on review status alone.
- Never describe a new operation, form, submission, approval step or caller task in order to satisfy a control.
```

**2. In the note on the "What's needed" column, replace the example and add one sentence.**

```text
e.g., `Provider result (a shared field and its selector, each copied from the policy API), reason codes (\`application.reason_codes[]\`)`: the first is a shared field with its selector, the second a source field the policy API does not list. For a row listed under "Existing EVENTS rows for this policy" the codes are exactly the listed ones, no more and no fewer.
```

**3. In PLANNING step 2 (control inventory), add one sentence.**

```text
When DESIGN_NOTES lists "Existing EVENTS rows for this policy", start the inventory from it: every listed control keeps its ID and its listed rows, and anything new comes after them.
```

**Optional, a matter of taste.** Two further lines would move the prose toward the API. Neither is needed for a draft to pass.

```text
- Cite field codes only inside EVENTS tables. In the General Policy Statement, WHY, SYSTEM BEHAVIOR, ALERTS/METRICS and the Timing Matrix, name the fact in plain words. Event and timer codes may still be cited there.
- In SYSTEM BEHAVIOR say, in this order and only where the control involves it: who acts and who approves (Party), what is acted on (Resource), what proof is kept (Evidence), who decides and the possible outcomes (Decision), the deadline or limit that binds (Obligation), and what is raised when it fails (Finding).
```

The first removes the 845 old-name mentions from prose by taking field names out of prose altogether. Its effect on the vocabulary checks is not tested. The second makes each control read as an instance of the seven objects.

## What would have to change beyond wording

- **To show the model `producers`:** a small code change to the existing-rows table in [policy_inventory.py](../scripts/policy_inventory.py). Not built. The writer and layout names exist only in the local prototype and are checked against nothing (`TODO.md` section 16), so putting them in front of the model would let prototype names reach regulator-facing text.
- **To have the whole document in API names:** the compiler would have to bind the prose and the "Produced" column too, and the row check would have to compare produced codes through the API. That reverses a stated design choice in `policy-api.md` ("Only that cell and generated action guidance change").

## Built today, in code, not committed

Both make a pilot worth running. Neither touches a prompt.

- **A rejected draft is kept and explained.** Before, the save gate named the first changed row as a raw tuple and the draft was thrown away, so a 300,000-token call could end with nothing to read. Now the draft is written to `.cache/regen/<slug>.rejected.md`, the log lists every changed or dropped row in plain words, and the workflow uploads the draft. The same report runs on any file: `python3 scripts/policy_inventory.py <slug> <draft.md>`.
- **Spacing no longer fails a deadline.** Seven published rows in four policies (internal-controls, investment, information-security, liquidity) cite their timer in the middle of the deadline, which left a stray space in the published text ("Annual minimum ; on role change"). A draft that wrote the timer at the end, as the notes show it, could never match. Deadlines are now compared with spacing normalised. A changed number or word still fails.

Checked locally: the new self-test, a rehearsal of the rejection path with no model call, `regenerate_policy.py --all --check`, `check_policy_api.py` and the generation walk. Not checked: a real model draft, and the workflow's upload step, which needs a push and a failing run.

## Pilot result, 2026-12-31

Lorenzo's go-ahead: "Run the pilot". Capitalization was drafted twice on this machine: draft A with today's `meta-prompt.md`, draft B with the three insertions above passed as a scratch copy. `meta-prompt.md` and `prompt.md` were not touched, nothing was installed and nothing reached main.

**How it differs from the workflow.** The `claude` command line could not be used because its login had expired. Each draft was written by a fresh agent on the Opus model, given only the assembled prompt and told to read nothing else. That is not the workflow's direct call to `claude-opus-5-5`, and each agent's session also carried this repository's standing instructions. About 322,000 tokens per draft. What the workflow itself would produce is still unverified.

| | Today | Draft A | Draft B |
|---|---|---|---|
| Published rows kept | 29 | 29 of 29 | 29 of 29 |
| Rows added | | 1 | 0 |
| Save gate | passes | accepted | accepted |
| Input mentions in API names | 67 | 69 | 67 |
| Old field names in prose | 33 | 0 | 0 |
| Old field names in tables (the "Produced" column) | 5 | 5 | 5 |
| Mentions of the seven objects in the text | 0 | 0 | 0 |
| Distinct regulation pages cited | 5 | 21 | 19 |
| `regenerate_policy.py --all --check` | passes | passes | passes |
| `compile_requirements.py --validate` | passes | passes | passes |
| `check_gates.py` | passes | passes | passes |
| `check_policy_api.py` | passes | passes | passes |
| Full `rebuild_artifacts.sh` | passes | passes | passes |
| Generation walk | passes | fails | fails |

The gates were run with each draft installed in a throwaway checkout, since removed.

What the pilot shows:

- **Every published row survived in both drafts.** The fear that a model could not retype 29 rows exactly did not come true here. It is untested on the larger policies (investment has 90 rows).
- **A redraft does not make a policy more "written against the API".** The API shows up in the same place as today, the input cells, and nowhere else. Neither draft mentions the seven objects. What changed is that both drafts stopped naming fields in prose at all, so the old names there went from 33 to 0. Draft A did that without being told.
- **The wording changed one decision.** Draft A added a row for filing a net worth restoration plan within 45 days, using registered codes. Draft B recorded the same duty as a gap instead, and its agent named the cause: the proposed line "Never describe a new operation, form, submission, approval step or caller task" against the notes' "Add new controls when required". That line should be dropped or softened. The notes already say it once.
- **The wording kept the layout.** Draft A wrote each control's four fields as a bullet list with the table indented under it. Draft B kept today's layout. How draft A renders in GitBook was not checked.
- **A redraft throws away what the prompt does not carry.** Today's document sets a 9.5% buffer target and a 50-basis-point early-warning line; both were assumptions of the June draft, and both drafts dropped them and listed the missing numbers as gaps. Today's effective date is 2025-07-01; draft A wrote 2026-12-31 and draft B wrote "TBD". Only 1 of the 26 prompts names an effective date, so a batch redraft would reset or blank it in 25 policies.
- **The generation walk fails on any real redraft.** Its step 8 pins a fingerprint of every code the catalogue cites. Both drafts stop citing two codes that today's prose cites (`capital.buffer_eroded`, `capital.icaap_cycle`), and draft A adds two. This is the pinned-fingerprint item already in `TODO.md` section 16, now seen on a real case. The walk is not run by any workflow.
- **The rebuild regenerates nine files for one redrafted policy**, including `controls.json` and the rule mirror in `core-api.yaml`.
- **Regulation links.** Every eCFR section either draft cites exists, checked against eCFR's own content service (its web pages answer 200 for a made-up section, so a plain link check proves nothing). Whether each section says what the draft claims was not checked. The agents said the 45-day deadline, the size thresholds and the payout steps came from model memory.

The three versions, to read side by side: `.cache/pilot/capitalization/today.md`, `draft-a-todays-instructions.md` and `draft-b-proposed-wording.md` in this checkout. Prompts, raw drafts and gate logs: `~/Lorenzo/qa-evidence/Cassandra/cassandra-platform/2026-12-31-policy-regen-pilot/`.

## Batch result, 2026-12-31 (first round)

Superseded by the second round below for 14 of these policies.

Lorenzo accepted draft B ("Accept draft B"). It is installed in the session checkout, uncommitted, with its artifacts rebuilt. The other 24 enabled policies were then drafted the same way, with the same wording. The paused policy, charitable-donation-accounts, was skipped as the workflow would skip it. **None of the 24 is installed.**

| Outcome | Count | Policies |
|---|---:|---|
| Accepted by the save gate, and the full rebuild passes with them installed | 4 | compliance, director-fiduciary-duties, enterprise-risk-management, truth-in-savings |
| Accepted, but the rebuild crashes with them installed | 3 | basel-ii-standardized-approach-framework, record-retention, reimbursement-insurance-indemnification |
| Accepted and the rebuild passes, but a shared-control block is no longer the canonical text | 10 | audit, collections, e-commerce, electronic-payment-systems, information-security, internal-controls, investment, lending, privacy, third-party-risk |
| Rejected by the save gate | 1 | member |
| No draft: the prompt was too large for a local agent | 6 | bsa, business-continuity-plan, cash, fair-lending, liquidity, resolution |

Every one of the 17 accepted drafts kept all of its published rows, up to investment's 90 of 90. Nine of them added one or two rows.

Why each group failed, and what would fix it:

- **Shared controls (10 drafts, and no gate noticed).** Fourteen prompts tell the model to read a file under `compliance/policies/shared-controls/` and copy its block "verbatim and in full". The drafting pipeline never puts that file in the prompt, so the model rewrote the block from the published rows alone. The rows survived; the wording did not (SC-02 went from 5,487 characters to about 3,400). Every gate in the rebuild passed with these installed, so nothing checks that the copies match. The workflow has the same fault. Fix, in code: put the referenced file into the inputs block and fail a draft whose block differs.
- **Missing heading anchors (3 drafts).** `meta-prompt.md` shows control headings both with and without the `{#anchor}` suffix. Three drafts left it off, and `scripts/build_dashboard.py` stops on a missing anchor with a Python error, not a message. Fix: one line of wording, and the dashboard builder should either derive the anchor or say which heading lacks one.
- **Member (rejected).** Today's MP-01 row is triggered by `verification.completed` "with status `approved`". The existing-rows table the model is shown lists the code without the status, the draft dropped the status, and the action check for MP-01 requires it. Fix, in code: show the status in that table.
- **Six prompts too large.** These run from 681,000 to 933,000 characters, mostly reference documents. The local agents ran out of room partway and stopped, as told. The workflow's direct call handled 269,402 input tokens on 2026-11-19, so it is the route for these; that is unverified at today's larger size. Investment's agent also lost part of its context and re-read sections before writing. Its rows all match, but its prose deserves a closer read.
- **Dates.** Ten drafts wrote an effective date of 2026-12-31, four wrote 2027-01-01, three wrote "TBD" and one "Pending Board approval". None is a decision anyone made.

Drafts to read: `.cache/pilot/batch/` in the session checkout. Evidence: the same qa-evidence folder, under `batch/`.

## Second round, 2026-12-31: three faults fixed, 14 redrafted, 18 installed

Lorenzo: "Fix and redraft". The three faults were fixed in code, and the 14 affected policies were drafted again.

| Fault | Fix | Where |
|---|---|---|
| Shared-control file never reached the model | The block is placed in the drafting inputs under "Shared-control blocks for this policy". A draft whose copy differs in anything but line breaks is refused, naming the first difference. | `scripts/policy_inventory.py`, `scripts/regenerate_policy.py` |
| Trigger status missing from the existing-rows table | The table shows "with status `approved`" where the published row carries one. Two rows do, both in member. | `scripts/policy_inventory.py` |
| Dashboard builder crashed on a heading with no anchor | It now names the file and the heading. The save gate refuses such a draft first. | `scripts/build_dashboard.py`, `scripts/policy_inventory.py` |

One line was added to the scratch copy of the proposed wording, saying every control heading ends with its `{#anchor}`. `meta-prompt.md` and every `prompt.md` are still untouched.

Result of the second round:

- All 14 redrafts were accepted. Every published row is kept, every heading has its anchor, and all 13 shared-control copies match.
- With the 4 clean drafts from the first round and draft B, 19 of the 25 enabled policies are now redrafted and installed in the session checkout, uncommitted. Together they keep 842 of 842 of their published rows.
- With all 19 installed, the full rebuild passes, and so do `compile_requirements.py --validate`, `check_gates.py`, `check_policy_api.py` and `regenerate_policy.py --all --check`.
- The generation walk fails, as it does for any redraft, because it pins the set of codes the old documents cited.
- Not redrafted: bsa, business-continuity-plan, cash, fair-lending, liquidity and resolution. Their prompts are too large for a local agent.

What to read before trusting the 19:

- **The redrafts added 16 rows that were never published.** No control was added or dropped. The rows are listed below; each is a new obligation nobody approved. One of them, record-retention RR-08, disposes of superseded customer-due-diligence records at refresh, which a drafting agent flagged as clashing with five-year BSA retention.
- **Privacy keeps its own variant of SC-01.** The published privacy document already differed from the shared file in two places (a state-clock clause and the notice-template input), and its published row matches the variant. The redraft copies what privacy publishes. Which version is right is a policy decision.
- **Investment.** Its drafting agent reported that its context was compacted around the time it wrote the file. Its 90 rows, anchors and shared block all check out; its prose is less certain than the others'.
- **Dates are invented.** Twelve drafts say 2026-12-31, three say 2027-01-01, two say "TBD", one says "Pending Board approval", and draft B says "TBD (set at approval)".
- **Contradictions the drafting agents reported in the inputs**, none resolved: locked rows with no event code although every row is supposed to have one (8 agents); the NCUA 72-hour clock starting at "reasonable belief" in the rule but at "determination" in SC-01 (2); permanent account records against five-year BSA destruction (1); FDIC bank rules cited as governing for a credit union (1); capital targets described as above NCUA minima that sit below well-capitalized levels (1).
- Not checked: whether the regulation sections cited say what the drafts claim; GitBook rendering; anything through the workflow.

Rows added by the redrafts:

| Policy | Control | Trigger | Produced | Deadline |
|---|---|---|---|---|
| audit | AU-04 | `audit.annual_plan.approved` | `audit.schedule_finalized` | Monthly |
| director-fiduciary-duties | DF-10 | `policy.noncompliance.flagged` | `policy.violation.escalated` | Promptly upon detection |
| electronic-payment-systems | EPS-08 | `vendor.review.completed` | `vendor.review.completed` | Annually |
| information-security | IS-06 | `employee.role.changed` | `access_right.changed` | Same business day as the role change |
| internal-controls | IC-05 | `employee.role.changed` | `access_review.completed` | 5 business days after the role change |
| investment | IP-01 | `position.booked` | `position.policy_tagged` | At booking |
| investment | IP-16 | `training.annual_cycle.opened` | `training.annual.assigned` | Annual |
| investment | IP-16 | `training.lapsed` | `access.suspended` | Immediately on due-date passage |
| lending | LP-11 | `override.recorded` | `override.recorded` | Before funding — no calendar deadline; funding stays blocked by |
| member | MP-02 | `statement.cycle.closed` | `statement.issued` | After the 7-calendar-day address hold expires |
| member | MP-04 | `complaint.initial.response.due_at` | `complaint.initial_response.sent` | By the due date shown in the regulator's portal |
| privacy | PR-18 | `incident.containment.started` | `incident.contained` |  |
| privacy | PR-18 | `notification.decision.recorded` | `incident.regulator.notified` | Shortest applicable state breach-notice clock |
| record-retention | RR-08 | `cdd.profile.refreshed` | `document.disposition.recorded` | At time of refresh |
| third-party-risk | TR-03 | `vendor.provisional.review.due` | `vendor.provisional.resolved` | Within 30 days of engagement |
| truth-in-savings | TIS-10 | `audit.engagement.completed` | `audit.report.issued` | Per approved audit plan |

Drafts as installed: `compliance/policies/<slug>/<slug>.md`. Raw drafts, prompts and gate logs: the qa-evidence folder, under `batch/` and `batch2/`.

## Third round, 2026-12-31: added rows removed, dates TBD, wording applied

Lorenzo: "remove the edited rows. For the dates, they should all be TBD. Apply the wording to the meta prompt."

- **Rows.** The 16 rows above were removed from the drafts, in 12 policies, and the 19 documents were reinstalled. Published rows are 1,232 before and 1,232 now, none lost and none added. Three Timing Matrix lines that existed only for a removed row went with them (audit, information-security, internal-controls). No remaining text cites a removed row's event code. Sentences without a code that describe a removed step were not searched for and may remain.
- **Dates.** `effective` and `next_review` are `TBD` in all 19. Two gap notes that named the old date were reworded to match (record-retention, enterprise-risk-management). `version` was left as drafted: 1.0 in 16, "draft" or "TBD" in 3. The six policies that were not redrafted keep their published dates.
- **Wording.** `meta-prompt.md` now carries the new section, the two changed lines and the anchor line, exactly as used for the drafts. It includes the line against describing new operations. No `prompt.md` was touched.
- **Checks on the final state:** full rebuild exit 0; `regenerate_policy.py --all --check` "0 files differ"; `compile_requirements.py --validate`, `check_gates.py`, `check_policy_api.py`, `check_control_collisions.py`, `gen_state.py --check` and `check_doc_claims.py` pass. The generation walk still fails at its pinned fingerprint.
- Each status file says the document was drafted by a local agent and then edited by hand on this instruction.

The wording did not tell a model to add no rows or to leave dates as TBD. Two lines were proposed for it:

- "Add no EVENTS row that is not listed under "Existing EVENTS rows for this policy". Describe a missing obligation under Assumptions & Gaps instead."
- "Write `effective: TBD` and `next_review: TBD` unless POLICY_METADATA gives a date."

Applied 2027-01-01 on Lorenzo's instruction ("add the two lines to the meta prompt"), with two corrections by Claude to the proposed text:

- "When that table is present, add no EVENTS row that is not listed in it. Describe a missing obligation under Assumptions & Gaps instead." The condition was added so a policy with no published rows yet can still be given rows.
- "Write `effective: TBD` and `next_review: TBD` unless PATRICK_NOTES gives a date." The proposal named an input, POLICY_METADATA, that does not exist. PATRICK_NOTES is the text of the policy's own `prompt.md`, so a person sets a date by writing it there.

Not tried on a model draft. The front-matter template further down `meta-prompt.md` still shows date placeholders, so a model could still write a date; nothing refuses a draft for that.

## The walk and the 70 dropped codes, 2026-12-31

The generation walk failed because it pins the list of every code the policies cite. The committed documents cited 2,933 codes and the redrafts cite 2,863: 70 fewer and none new. All 70 were cited only in prose, alerts and timing tables, never in an event row, which is why the save gate did not see them go. The list of unregistered codes did not change.

Lorenzo: "Let's accept them as gone for now, but write a note that we should review it later. I don't like this idea that the requirements are changing like this."

- The 70, with the control that cited each, are in [policy-regeneration-dropped-codes.md](policy-regeneration-dropped-codes.md), marked as accepted for now and owed a review.
- The walk's pin was updated by an agent that did not build the redrafts, as the rules for changing a walk require.
- A guard against this was built the same day; see "The guard against dropped codes" below.

## A fault in the applied wording, found by the walk, 2026-12-31

After its lookups were fixed and its catalogue re-pinned (same obligations, new order, six deadlines minus a stray space), the generation walk fails at one last step. It renames a shared field in a copy of the spec and requires the drafting prompt to stop naming the old field. The wording applied to `meta-prompt.md` today names real shared fields in three examples, so the prompt keeps recommending a field after it is renamed:

| Line | Now | Proposed |
|---|---|---|
| 47 | "each with shared fields such as `policy_decision.check_result`" | "each with its own shared fields" |
| 49 | "selector included, e.g. `policy_evidence.plan_id` `from capital`" | "selector included: the shared field in backticks, then its `from` selector in backticks" |
| 101 | "Provider result (`policy_decision.check_result` `from verification`), reason codes (`application.reason_codes[]`)" | "Provider result (a shared field and its selector, each copied from the policy API), reason codes (`application.reason_codes[]`)" |

Applied on 2026-12-31 on Lorenzo's instruction ("Reword them"). `meta-prompt.md` now names no shared field, the wording quoted earlier on this page is the reworded text, and the generation walk passes from start to end. The 19 installed documents were drafted before this rewording.

## The guard against dropped codes, 2026-12-31

Lorenzo: "Build the check". Built in `scripts/policy_inventory.py`, uncommitted.

- **The rule.** A draft is refused when one of its controls stops citing a code that the published text of the same control cites, whether in a row or in prose. The message names the control and the codes.
- **The inputs.** The drafting inputs now list, for each control, the codes its published text cites outside its rows, with the instruction to keep each one in that control.
- **Deliberate removals.** `policy-retired-codes.json` lists codes a policy may stop citing, each with its control and a reason. It is empty. A person adds entries.
- **Proof it sees today's problem.** Run against the documents at the last commit, the check names 145 lost citations in 89 controls of 18 policies. The same count comes out of the catalogue by a separate calculation. Its self-test covers a dropped code, a code moved to another control, a retired code and a new citation.
- **What it does not do.** It compares codes, not meaning: a sentence can keep its code and still say something different. It also cannot bring back what today's redrafts already dropped; that is the review in `policy-regeneration-dropped-codes.md`.
- The redrafted policies now cite almost no code outside their rows, so the list matters mostly for the six policies not yet redrafted (bsa has 43 such codes, liquidity 13, cash 9, fair-lending 8, resolution 1, business-continuity-plan none).
- Full rebuild, every named gate and the generation walk pass with the check in place.

## Decisions for Lorenzo

1. **The six large policies** (bsa, business-continuity-plan, cash, fair-lending, liquidity, resolution). They need the workflow's direct model call, which needs this work on main first. Done: five merged 2027-01-01, bsa merged 2027-01-02 (item 4).
2. **Privacy's SC-01.** The shared file or privacy's variant.
3. **The review of the 70 codes.** Owed, no date set.
4. **Push.** Done 2027-01-01 on Lorenzo's instruction ("push to main then"). The six large policies then went through the workflow on his go: five are merged (main at `20dd04f3`), and bsa is open as pull request 30. Its four failing checks were worked out the same day: vocabulary drift is fixed on the local branch (not pushed), the walk differs in row order only, and the gate proof (five of six compiled requirements not met, across two gates) and the architecture review wait for Lorenzo. See `core/discussion-log.md`, last entries of 2027-01-01. **Update 2027-01-02: bsa is merged too, as pull request 36 (main at `7c640629`), on Lorenzo's "Merge anyway"; pull request 30 is closed as superseded. All 25 enabled policies are now redrafted.** The redraft keeps every row and changes the prose in 140 places, 64 of them things the published policy had that the new text drops or weakens. Still open: whether refusing, and not holding, a matched incoming credit to a frozen or closed account is right (for Lorenzo and his BSA Officer); the dropped prose; a second reader for seven reworded architecture claims. See `core/discussion-log.md`, last entry of 2027-01-02, and `TODO.md`.
