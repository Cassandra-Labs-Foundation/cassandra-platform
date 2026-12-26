
## 2026-11-09: Core UI design critique in progress

Requested by Lorenzo using design:design-critique. Reviewing the deployed staff console and current frontend source. Initial observations: home prioritizes repeated navigation tiles and account cards; teller presents a dated drawer balance alongside live core reads. No implementation changes requested or made. Full findings will be recorded in design-critique-2026-11-09.md.

## 2026-11-09: Core UI critique completed

Reviewed Home, Teller, Accounting, Approvals, Monitoring, and Member Services on the deployed desktop console; opened a member in the split workspace. Recorded eight prioritized findings, supporting source files, strengths, and proposed acceptance checks in design-critique-2026-11-09.md. Major confirmed findings: unlabeled local drawer simulation, account-card-led Home, technical IDs dominating review rows, clickable nonsemantic accounting elements, and initial member loading presented as empty. No app code or business records changed. Mobile/contrast/full keyboard and end-to-end transaction verification were not performed. Review tab retained awaiting Lorenzo confirmation before cleanup.

## 2026-11-09: Deeper Chrome bug hunt in progress

At Lorenzo’s request, exercised the live member/account path, teller date filter and transaction details, global transfer-ID search, accounting drilldowns, call-report draft entry/clear, Reports filtering and Monitoring trace. Confirmed draft clear leaves stale visible inputs which re-save on blur; report clear leaves stale URL query restored on reload; trace omits a blocked decision visible in Reports for the same freeze; accounting statement mixes institution assets with all-program liabilities. At 390px, Reports table is about 540px in a 263px overflow-hidden container, clipping columns; sidebar links lose accessible names. Audit-only draft inputs were removed and an empty form reconfirmed. Evidence screenshots are in review-evidence-2026-11-09/. No application code changed.

## 2026-11-09: Live bug hunt completed

Recorded eight reproduced defects with steps, expected/actual behavior, source locations, and fix guidance in bug-hunt-2026-11-09.md. Correction to the in-progress accounting observation: the statement footer does explain the mixed scope, so this is a presentation concern rather than an unexplained reconciliation failure. PDF handling of noncurrency input remains a hypothesis, not a verified export failure. Verified several successful paths alongside failures. Six screenshots saved in review-evidence-2026-11-09/. Temporary AS0010 and AS0004 draft values removed; all rendered filing inputs confirmed empty after switching away/back. Desktop viewport restored. No application code changes or external mutations. Task tab retained for user confirmation.

## 2026-11-09: Gstack comparison in progress

At Lorenzo's request, installed official garrytan/gstack pinned to 7dace1fdeabc4ad5ebddcf9f5fa3b80279a68121, reported version 1.98.0.0, using its Codex setup. Source in ~/.local/share/gstack; generated skills in ~/.codex/skills/gstack-*. Bun 1.4.2 isolated in ~/.local/share/gstack-runtime. Setup skipped Chromium and native CSO helper. Telemetry/artifact sync off. Applying design-review audit phases and plan-ceo-review strategy questions as a review-only comparison, not a code-fixing or plan-approval run. Guarded Cassandra Chrome remains the browser. Native design source reviewer requested by the skill is running with fresh context; external Claude review is not yet verified. Existing changes preserved.

## 2026-11-09: Gstack comparison completed with concerns

Saved gstack-review-2026-11-09.md with installation receipt, adaptations, eight grouped design findings, eleven-section product strategy review, capability error map, decision ledger, and baseline comparison. Fresh six-screen desktop audit plus Reports at 375px/768px saved eight screenshots in gstack-evidence-2026-11-09/. New live evidence: missing Reports and filing input labels, tiny narrow-screen search, and tablet clipping. Native design reviewer added source-only approval error/dependency behavior, disclosure semantics, and reduced-motion concerns. Native product challenger found one material omission: existing dedicated compliance flag POST through coreWrite.js, described in source as demo/sim escalation persistence. Corrected the report and README's overly broad read-only framing; actual submission/persistence/authorization/duplicate behavior remains unverified. Claude command resolver returned CLAUDE_UNAVAILABLE, so no cross-model claim. Setup status verified current Codex install and 74 resolving section links. Gstack local source-review history was written/read back; no implementation clearance. No app code changes or website data mutations. Viewport restored; tab retained pending Lorenzo's completion confirmation. Fix ownership and product choices remain unassigned/unapproved.

## 2026-11-10: Pre-push review of the deployed console: FAIL

Lorenzo ran /pre-push-review on the core UI (Claude Code). Local main had no outgoing commits, so at his choice the review covered the deployed console: candidate 67eb39e, Vercel deployment 7668844061, build umKURIvdc_og-UgmxnW0J. The coordinator walked nine journeys in the guarded Cassandra Chrome profile, then a fresh-context verifier replayed them independently. Both returned FAIL with the same four Majors: Call Report clear resurrects values; Teller drawer actions are memory-only and unlabelled; Approvals counts are 50-per-decision samples shown as totals (CG-VEL-01 36 vs ≥358 in Reports); narrow-screen nav has no accessible names and the Reports table is clipped. Also: Flag & notify persists but shows nowhere a user would see it; Reports Clear keeps the stale URL; duplicate IRA/KEOGH label; Escape doesn't close the Accounting drilldown. Two test escalations were left in the sim scope (esc_6afe7995…, esc_f19fae3d…); draft values were cleaned up. No app code was changed and nothing was committed or pushed. Report: pre-push-review-2026-11-10.md.

## 2026-11-10: Impeccable-based beautification plan

At Lorenzo's request, used Impeccable (impeccable.style; skill v4.8.2 read from GitHub at ec229b4; detector npx impeccable@4.8.0 with DO_NOT_TRACK=1, run from a scratch folder) to plan a visual upgrade. Nothing was installed into the repo. Detector on eight live pages: 715 low-contrast hits (637 are slate-400 #90a1b9 at 2.6:1), 22 tiny-text hits (11px), Arial on every page (globals.css override; the Geist variable is never loaded), and a React #418 hydration error on Teller. Single-context critique scored 20/40 (category-interchangeable look). Plan: install Impeccable and write PRODUCT.md/DESIGN.md; foundation tokens (one product sans with tabular numerals, tinted neutrals, state vocabulary, two radii); a shell-level "core heartbeat" signature move; then Home → Needs attention, Approvals, a shared table, Teller simulation label; then harden/adapt/polish. Open decisions: install, refinement vs new world, brand assets, dark mode. No app code changed. Plan: design-plan-impeccable-2026-11-10.md.

## 2026-11-10: Impeccable installed (Phase 0, step 1)

Lorenzo approved installing Impeccable. Ran `npx impeccable@4.8.0 install --project --providers=claude,codex -y` at the repo root. The installer fetched the latest skill (v4.8.2) and engine v0.1.21 (darwin-arm64; sha256 matches the shipped engine-checksums.txt). Where things landed:
- Claude Code: `.claude/skills/impeccable`, `.claude/agents/impeccable-*`, and hooks (SessionStart, PostToolUse on Edit/Write, Stop) in `.claude/settings.local.json`. `.claude/` is gitignored, so this is local to this clone.
- Codex: `.agents/skills/impeccable` plus `.codex/hooks.json`. Both are untracked at the repo root and not yet committed. Codex must trust the hook via /hooks.
- Telemetry turned off globally (`~/.impeccable/config.json`).

`impeccable context` runs and reports NO_PRODUCT_MD. The /impeccable skill and its hooks take effect in new Claude Code sessions. Next: `/impeccable init` (interview → PRODUCT.md), then `/impeccable document` (DESIGN.md).

## 2026-11-10: /impeccable init → PRODUCT.md

Ran Impeccable init (skill 4.8.2). Lorenzo answered three questions:
- Primary users: both staff and demo audiences, equally.
- Positioning: "policy = running system".
- Identity: the console wears Cassandra, with Pynthia shown as the institution running on it. It currently reads "Pynthia Banking".

Wrote `/PRODUCT.md` at the repo root: users, purpose, positioning, operating context, constraints, brand commitments (no logo/palette/typeface exists), evidence on hand (synthetic only; nothing to fabricate), and four principles. Repo doc-claims gate passes. No image generation is available, so no buildPath was recorded. Live mode was not configured. Next: `/impeccable document` (DESIGN.md of the current look) or go straight to new-work for the Cassandra visual world. Not committed.

## 2026-11-10: /impeccable document → DESIGN.md (baseline)

Recorded the current console look as `/DESIGN.md` plus the `.impeccable/design.json` sidecar (8 component snippets, tonal ramps, shadows, breakpoints, narrative). Extracted from committed source at 67eb39e. Lorenzo's answers:
- North Star: "The Default Back Office".
- Status: baseline. The minimal look is intentional, with **Mercury** as the reference; the redesign keeps that restraint.
- Accent name: left to me ("Ledger Blue", #155dfc).

DESIGN.md documents Tailwind v4 slate/blue tokens, Arial, the 6/8px radii, a flat hairline-first depth model and the heartbeat panel as the one signature component. It names rules for the known debt (Readable Grey, Twelve-Pixel Floor, Tabular Money). Doc-claims gate passes. Not committed.

## 2026-11-10: Impeccable new-work direction round → category standard

First surface for the Cassandra identity: Compliance Monitoring (Lorenzo's pick). Anti-goals: legacy core look and binder/bureaucratic feel. Peers: Mercury and Stripe Dashboard.

The concept-seed roll (seed:5c804128b3f9afdc) assigned my 7th-ranked direction, "Station Plot" (controls as weather-station glyphs). Dealt challengers and verdicts:
- Coupon Book: competitive.
- Labanotation, Botanical Folio, Streaming Wall, High-Density Mosaic, Split-Flap: declined, each donating one raise.

Pick card: "Working Papers" (audit tickmarks). Code-led round with four HTML sketches in `.impeccable/mocks/decision/` (local, not committed). **Lorenzo chose the category standard (canon)**: a Stripe/Mercury-grade dashboard played straight.
- Recorded as a standing brand commitment in PRODUCT.md.
- Direction contract written to `.impeccable/surfaces/ui-src-pages-compliance-dashboard-index-jsx.md`. All six blocks were verified present.

Next: build Monitoring code-led to match `canon.html` (sidebar, KPI row, policy table), then finish review and DESIGN.md regeneration. No app code changed yet.

## 2026-11-10: Cassandra look built on the shell + Compliance Monitoring (local; not deployed)

Lorenzo iterated the canon sketch to v3 (more depth: layered shadows and a policy card grid; then a reworked sidebar) and said "Yes, build it". Built code-led in ui/ (uncommitted):
- `styles/globals.css`: tokens via @theme (ink, canvas, accent #1f5eff, rail navy, live/silent/never, sim grey, e1/e2/chip shadows), themed selection/focus/scrollbar/caret. Removed the half-working dark-mode vars.
- `pages/_app.jsx`: Source Sans 3 + JetBrains Mono via next/font.
- `components/layout/MainLayout.jsx` (all pages):
  - navy rail with grouped icon nav (Operations / Compliance / Reporting) and a raised active chip;
  - Pynthia institution card, a "Demo core · synthetic data" badge (a "Demo" chip at <md), user footer;
  - accessible names on icon-only links (fixes the 2026-11-09 narrow-nav finding);
  - optional `status` / `statusCompact` header slots;
  - "Compliance" nav label renamed "Obligations".
- `pages/compliance/dashboard/index.jsx`:
  - KPI cards: events with production/drill split and a stacked area chart marking the busiest or drill-burst moment; controls with evidence; ledger reconciliation;
  - attention banner and policy cards sorted attention-first (3 columns at xl, capped at 6 with "Show all" below xl);
  - sticky "Latest events" feed linked to controls;
  - skeleton loading state.
- `components/live/Live.jsx`: the heartbeat now reads "ledger last moved" (it measures the FBO ledger position's updated_at) with a formatted seq and a compact mode.
- `components/compliance/atoms.jsx`: evidence colours mapped to tokens.

Verification so far is local only: next build passes; Impeccable detector shows 0 findings at 1440/1024/390 against the local dev server reading the live demo core. Impeccable finish reviewer (fresh subagent): round 1 disposition fix (8 items), then two verdict passes; fixes 1–7 all resolved. Fix 8 (DESIGN.md merge, Lorenzo chose "merge") is with the documenter.

Not done:
- policy/control detail pages and other pages' inner panels still use the old slate atoms (10–11px labels);
- no E2E harness exists in ui/;
- **not deployed or live-verified**: needs Lorenzo's OK to commit/push to main (pre-push review), then a Vercel deploy and an independent live check.
- The dashboard data load sometimes takes 20–45s.

## 2026-11-10: Cassandra look shipped (1ee9bef) and live-verified

Lorenzo approved commit and push. The commit was built in a clean worktree from origin/main, so another session's uncommitted policy/vocabulary edits stayed out.

Pre-push review: candidate 1ee9bef against base 67eb39e.
- Repo gates (gen_state, doc claims) pass; `next build` passes.
- A fresh-context verifier passed J1–J6 on a local production build of the exact commit against the live demo core.
- Verdict UNVERIFIED / NEEDS_PREVIEW, because no deployment of the commit existed.

Lorenzo chose "push to main now" as an explicit exception. Pushed 67eb39e..1ee9bef at 2026-11-10T04:50Z; Vercel Production deployment 7673898988 succeeded.
- The same verifier replayed J1–J6 on the deployment URL in Chrome (Cassandra profile): all PASS.
- The alias (now serving bot commit a58b658, generated JSON only) showed identical figures.
- Impeccable detector on production: 0 findings at 1440/390.
- Result: live-verified, READY with six Minor findings, owner Lorenzo:
  - M1: "Healthy" means evidence coverage only (BSA has overdue alerts/CTRs).
  - M2: the events feed shows look-alike duplicate rows.
  - M3: nav labels differ from page titles.
  - M4 (pre-existing): the badge's "live" state rides the sequence clock.
  - M5 (pre-existing): per-policy event counts double-count shared codes (16,110 vs 9,545).
  - M6 (pre-existing): bell lacks Escape/aria-expanded; "Back to Teller"; same-name search results.

Still to do: migrate the policy/control pages and other pages' panels to the new tokens; add a primary button style; build an E2E harness; look at the 20–45s dashboard load.

## 2026-12-05 — charter setting: one console for a credit union or a bank

- Why: the core has been charter-neutral since 2026-08-21, but the console only spoke credit union. Lorenzo chose one charter-neutral console with a credit-union or bank setting over two separate consoles (decision in session, 2026-12-05). The work is generic to any institution running the core and is recorded on the public roadmap in `TODO.md` §9.
- Built: `src/lib/charter.js` (terms, product names, call-report form per charter) and `src/lib/context/CharterContext.js`, wired through `_app.jsx`. Wording now follows the charter in the rail and nav, global search, Dashboard, Teller, quick lookup, Member Services, the member file, Admin, Accounting and the ledger tree. Admin gained a Charter switch; `?charter=bank` does the same. Under a bank charter the Call Report page shows an honest "FFIEC Call Report not built" state instead of NCUA lines. The 5300 PDF now takes the institution name from the charter setting instead of a hard-coded string.
- Checked: `next lint` clean, `next build` passes. Live check on the local dev server against the live core (2026-12-05): under the bank charter Customer Services listed 25 customers, a customer file showed "Customer since" and the product "Checking", the rail read "Demo Bank", and Call Report showed the not-built state. Switching back to Credit union in Admin restored Member Services, the Pynthia card and the 5300 page. Not deployed; not committed.
- Open: the charter should become a server-side institution parameter; business-banking views (entities, beneficial owners, signers and their roles) need new `x-ui-surface` operations in the spec before the console can show them; the FFIEC mapping is not started.
- Pre-push review, 2026-12-05: the independent Codex verifier returned FAIL on the first commit (5bdcaaa). Its findings: product names still raw on the dashboard and account detail; Accounting drawers in credit-union words behind bank labels; the Admin choice lost on reload when the address carried `?charter=`; a cold bank visit to Call Report first started the 5300 load; missing hook dependencies; radios without arrow keys. Fixed in the follow-up commit: `productLabel` on the dashboard and account detail, charter terms in the drawers, choosing in Admin drops `?charter=` from the address, a `resolved` flag so Call Report waits for the charter, arrow-key radios. Evidence: private run folder, not in Git.
- Replay of the fix commit (2026-12-05): R1, R3, R4 and R5 passed; FAIL remained on the bank Interest expense drawer, which still asked for dividend declarations, plus three Minors: the deposits caption said "share accounts", the average drawer used member wording, and the Teller lookup said "Member ID". Third commit: bank overrides for the Accounting sourcing and ratio tables (`BANK_SOURCING`, `BANK_RATIO_DEFS`), equity line wording, and the lookup strings. Pre-existing and out of scope, owner Lorenzo: Accounting's scope-gap explanation contradicts its own figures (a 5,000-row capped book against larger FBO backing); the Teller lookup briefly shows "no accounts" while the account read is pending.
- Second replay (2026-12-05) on aac5d4c: R1–R5 and R7 passed; R6 failed on leftover strings (transfer drawer, income-statement caption, growth loading text, holderless account detail) and on credit-union wording I had changed. It also flagged that the bank view inherited NCUA's 7% net-worth threshold. Fourth commit: full sweep of visible Accounting and account-detail strings by charter; credit-union copy restored word for word; bank ratio shown as the Tier 1 leverage ratio, 5%+ to be well capitalized (prompt corrective action), instead of NCUA's 7%.
- Third replay (2026-12-05) on 799ba0f: no Blocker or Major; R1–R5, R7, R9, R10 and lint passed. It failed R6/R8 on credit-union Accounting copy drift (product rows, backing caption, loading text) and a doubled "interest" in the bank caption. Fifth commit restores the base credit-union strings exactly. Deferred, Minor, owner Lorenzo: on a direct bank visit to a member page, Next's route announcer reads the deployment-default "Member" heading before the charter resolves (the charter lives in the browser until it is server-side).

## 2026-12-05 — FFIEC 051, business banking, deposit insurance (before handing the console to a designer)

- Why: Lorenzo wants the console to be representative of where the product is going before a designer forks it, then to build the back end behind it. Chosen in session: the FFIEC 051 (domestic offices, under $5 billion), business-banking views and coverage per entity, in that order. Views with no back end declare their endpoints as spec `x-proposed-paths`, which become the back-end work list.
- Call Report: the official FFIEC 051 (September 30, 2026 edition, form revised 09/2026) was downloaded from the FFIEC site in Chrome and transcribed by `ui/scripts/gen_ffiec051_shell.py` into `src/lib/ffiec051Shell.js` (18 schedules, 785 lines, 1,395 MDRM codes). `src/lib/ffiec051Form.js` sources RC-E deposits by type, RC-O deposit size counts and amounts, the RC-E memoranda and the total deposits line from core accounts; RC-E items 2–6 are asserted zero (every account belongs to an individual or business holder). Everything else is keyable and saved per quarter. The Call Report page and the PDF builder now take a form descriptor, so the 5300 and the 051 share one workspace. Live check on a local production build against the live core: the bank charter showed all 18 schedules with ties between RC-E, RC-O and total deposits; the 5300 was unchanged.
- Business banking: `/business` (businesses, trusts, joint; owners with percentages, accounts, balance, coverage status). The entity page now shows owner names and percentages (it read a `percentage` field the core does not send), a "Who can act" roster (empty: the core has no roles) and a coverage card.
- Insurance: `/coverage` and `src/lib/coverage.js`. Per entity and ownership category, $250,000, never pooled. Businesses wait on an independent-activity review, trusts on beneficiaries, joint entities on co-owners; their money is "not determined", shown apart from insured and uninsured. Live check 2026-12-05 (bank charter): $124,383,444.78 in deposits across 4,074 depositors = $104,730,375.78 insured + $2,667,855.00 uninsured (31 depositors) + $16,980,214.00 not determined (118) + $5,000 in 3 accounts with no depositor. Credit-union charter reads "Share insurance", NCUSIF.
- Spec: `x-proposed-paths` gained `GET /deposit-insurance/coverage`, `GET/POST /entities/{id}/roles` and `POST /entities/{id}/roles/{role_id}/revoke`, with request and response schemas. Rebuilt the cascade; route parity and doc claims pass.
- Not done: nothing committed or pushed; no pre-push review yet. Open: the coverage read takes ~15s (about 60 sequential pages) until the core serves coverage itself; RC-O Memorandum 2 (estimated uninsured, RCON5597) is still keyed rather than fed from the coverage computation.
- Pre-push review of 27fc2ed (2026-12-05, independent Codex verifier): FAIL. Findings and fixes in the follow-up commit:
  - B1: the Call Report read only the first 5,000 accounts (the shared cap), understating FFIEC 051 deposits by $38,877,400 on a 6,176-account book; the 5300 had the same pre-existing gap. Now reads up to 50,000, and a capped read sources nothing and says so.
  - B2: RI-E dollar lines were transcribed as text (TEXTC017 and the other item 2 lines; TE01/TE02 pairs on itemized lines). The generator now applies the form's rule: every RI-E box is RIAD, itemized lines add a TEXT description; item 7 is the TEXT4769 explanation.
  - M1: a joint entity with co-owners was marked determined without adding each co-owner's interests across joint entities. Now undetermined ("needs co-owner totals").
  - M2: no way back to the closed quarter during its filing window. Added a quarter selector (open + previous); the closed quarter is keyed only, since the core has no quarter-end balances.
  - M3: RC-O Memorandum item 1 was filled from raw balances though it measures deposit liability with accrued interest. Now keyed.
  - M4: "18 apply to us" while RI-C, RC-B, RC-C, RC-N and RC-T apply only to some banks. They now show "Depends on the bank".
  - M5: an account read failure on the entity page showed "nothing to insure". It now says the accounts could not be read.
  - Minors: 5300 My view wording restored ("Total shares by type", "Shares by type"); arrow-key tabs on Business banking and the insurance page, aria state on Call Report tabs and rail; PDF schedule titles wrap clear of the status; the proposed coverage schema now lists every status the UI uses and makes insured/uninsured nullable.
  - Pre-existing, not fixed here, owner Lorenzo: the 5300/051 "clear" leaves inputs showing values until reload.
- Replay of cc4a015 (2026-12-05, independent Codex verifier): FAIL. Passed the earlier regression cases except a joint entity with co-owners (none in the data). Findings and fixes in the third commit:
  - F1 (Blocker): Schedule SU was missing; its items had been read into RC-T memoranda with wrong prefixes (RIADFT07 for RCONFT07) and item 8 (RCONFT16) was absent. The generator now ends RC-T at "Schedule SU" and transcribes SU's 8 items (27 codes) from form pages 64-65; SU is a schedule of its own.
  - F2: the closed quarter's My view showed today's balances under a "keyed figures only" header, and a failed read hid the closed quarter's draft. My view now says it shows the open quarter's live state, not the closed quarter's figures; a failed read opens the saved drafts with nothing live.
  - F3: a non-numeric entry in a money box counted as filled but did not print; percentages printed as dollars. Added `lib/filingFields.js` (kinds: money, count, percent, yesno, text); invalid entries are flagged and counted as "to fix"; Yes/No boxes are a picker.
  - F4: the proposed coverage schema lacked statuses the UI produces. The enum now lists needs_co_owners, needs_co_owner_aggregation and unknown_category; UI-only statuses were removed; the UI uses the spec's category names (and the spec gained `trust` for a trust whose kind is not on file).
  - F5: coverage counted closed accounts ($114,000.04 in 116 of 257 closed accounts) that the Call Report leaves out. Coverage now leaves them out and discloses them; deposits on the insurance page equal the Call Report's total ($124,269,444.74 on 2026-12-05).
  - F6: at 390px the Call Report's Refresh button was clipped. Header actions wrap.
  - F7: `getAll` treated "has more but no cursor" as the end. A missing or repeated cursor now marks the read incomplete; Business banking shows a warning when it is.
  - F8: an entity with no accounts showed a "Determined" chip. No open accounts is no status.
  - F9: long labels on multi-column PDF rows were clipped. PDF labels wrap.
  - Also fixed: Clear now empties the inputs (they follow the saved draft), the pre-existing issue noted above.
  - Live check on a local production build against the live core (2026-12-05): SU shows 27 codes with 8 Yes/No pickers; "abc" in RIADC017 is flagged and RI-E reads "2 of 52 filled · 1 to fix"; the PDF prints 9.85%, Yes/No, "NOT VALID: abc" and wrapped labels; Olivia Hart (ent_1) is insured on her 47 open accounts ($692,300), not her 40 closed ones; Refresh fits at 390px; Business banking loads under the credit-union charter.
- Replay of 0d9d41e (2026-12-05, independent Codex verifier): FAIL, otherwise R1a–R20 passed or were blocked only by missing data. The core, bank Call Report, PDF and insurance page agreed at $124,269,444.74. Fixed in the fourth commit:
  - Blocker: SU items 8.b and 8.c are RIADC389 and RIADC390 (form page 65 and the FFIEC mapping), not RCON.
  - Major: when only the report read failed, the drafts opened under a fallback key and looked empty. The page now uses the instance it last read.
  - Major: count boxes (RC-T accounts, issues and funds; RC-C Part II number of loans; "number of" lines) accepted fractions and printed as dollars. The generator now marks them as counts (whole numbers).
  - Major: RI-E item 7's Comments? box (RIAD4769) was missing. It is now a Yes/No beside the explanation.
  - Minor: the insurance page now gives the dollar amount ($5,000) of the accounts with no depositor, which are in none of the three figures.
  - Not fixed, Minor, owner Lorenzo: on a phone the Business banking page opens with two explanation panels before the table, and the table scrolls sideways. A design question for the fork.
  - Live check (local production build, live core): SU shows RIADC389/RIADC390; 1.5 in RCONJ312 is flagged and 12 accepted; RIAD4769 is a Yes/No picker; a Q3 draft survived a refresh with the report read blocked; the PDF prints counts as numbers and RIAD4769 as Yes.
- Replay of 96becf8 (2026-12-05, independent Codex verifier): FAIL. The book reconciled again at $124,269,444.74 across core, filing, PDF and both insurance views. Fixed in the fifth commit:
  - Blocker: the count rule covered all of RC-T Memorandum 1 column B, but 1.a–1.p are dollars; only 1.q column B (RCONJ312) is a number of accounts. Narrowed to 1.q.
  - Major: box formats the form states: RC-M 15.a (RCONL133) is a code, 1 or 2; RC M.1 (RCON6724) a statement code (1a, 2b, ...); RI M.7 (RIAD9106) and RC M.2 (RCON8678) are dates. New kinds `code` and `date`. RC-M 9 is the Yes/No box RCON4088, not text. The optional narrative statement (RCON6979, TEXT6980, form page 66) is keyable as a schedule of its own, marked as depending on the bank.
  - Major: the PDF could leave an MDRM code alone at the foot of a page with its label on the next. A line now moves to the next page whole.
  - Major: after a good read, a failed refresh left the old figures shown as live. Now nothing is filled live and the header says so (also pre-existing on the 5300).
  - Minor: Business banking's introduction now says it shows owner counts and the share they account for, names on the entity page; TODO §9 no longer calls the bank report "not built".
  - Live check (local production build, live core): RCONJ264 accepts 1,234.56; RCONL133 accepts 2; RCON4088 is a Yes/No picker; RCON8678 accepts 1231; a failed refresh shows "nothing is filled live" with no live markers; a 35-page draft PDF has no page ending on a bare code.
- Replay of 6390985 (2026-12-05, independent Codex verifier): FAIL. Findings, plus our own audit of every box's format, fixed in the sixth commit:
  - Blocker: in the PDF a multi-column row could split across pages (RC-R's HVCRE row, RCONF231). A row is now measured whole and moved to the next page whole.
  - Major: the narrative statement (TEXT6980) was cut off at the amount column. Long text values print in full, wrapped, under their label.
  - Major: box formats. RCONL133 and RCONK653 take 1 or 2 and RCOAJJ29 0, 1 or 2, picked from a list; RCON6724 is a picker of the statement codes; RIAD9106 must be a real CCYYMMDD date and RCON8678 a real MMDD; RCOAKX78/KX83 are percentages; RCONA545 is digits. The `code` kind became `choice:` with the form's options.
  - Major: the RC-T contact boxes (B962, B926, B963, B964, form page 63) were missing; RC-O M.3 was two text boxes, and is now the parent's legal title and FDIC certificate number in a section of their own.
  - Our audit: RC-F, RC-G and RC-L "Other (describe)" lines (TE01/TE02 pairs) were read as two text boxes; they are a description and an amount. Five totals printed in the amount column (TEXT2160, 2930, 5591, C223, C224) were text; they are RCON amounts.
  - Major: a Q4 filing showed due January 30, 2027, a Saturday. A weekend deadline moves to the Monday (both the NCUA and the FFIEC roll it to the next business day).
  - Major: the insurance page and Business banking still showed determinations from a read that stopped early. They now show none until the whole book reads.
  - Minor: Business banking's filters and search no longer overflow at 390px.
  - Live check (local production build, live core): due Feb 1, 2027; "12a" in RCONA545 says "Enter digits only"; 20250231 in RIAD9106 is rejected and 20250630 accepted; RCONL133 is a 1/2 picker; RC-T shows the contact section; Business banking has no overflow at 390px; the insurance page reconciles at $124,269,444.74. The 37-page PDF has no page starting mid-row and prints a 600-character narrative in full.
- Replay of 95bd144 (2026-12-05, independent Codex verifier): FAIL. The book reconciled again; R30, R33, R36 passed. Fixed in the seventh commit:
  - Blocker: the weekend roll moved the credit union's 5300 deadline to February 1, but the NCUA publishes January 30 even on a weekend. Only the FFIEC form rolls now (`dueRollsWeekend` on the form).
  - Major: dollar boxes read "12%" and "1 2" as $12. A dollar entry now takes only $, commas between thousands, a minus or parentheses; a percent sign only in a percentage box.
  - Major: a long unbroken string (a URL) ran off the PDF page. The PDF wrapper cuts a word wider than the line.
  - Major: RC-R 31.b (RCOANC99) is "enter 1 for Yes; leave blank for No"; it is now a Yes-or-blank picker (kind `yesonly`). RC-O M.3's certificate number takes at most six digits (`digits:6`). A saved value that is not one of a picker's answers is flagged.
  - Major: the form's instructions on when items are completed were missing (RI-E 1-2 December only, RC M.1 March only). The generator now keeps all 42 such instructions, as worded, on the first line each governs; the screen and PDF show them with "Due" or "Not due" for the selected quarter. RC M.1, RC-M 15.a, RC-O 4.a and RC-R 2.a pickers show each code's meaning.
  - Minor: after a failed refresh, My view says its counts and balances are from the last good read, with its time.
  - Still blocked for want of data: a successful-but-truncated book (R35), a malformed cursor, a populated joint entity.
  - Live check (local production build, live core): 5300 due Jan 30, 2027 and 051 due Feb 1, 2027; RI-E shows its December-only instruction marked "Due in Q4 2026"; RCOANC99 offers only Yes; RC M.1 lists the statements; a blocked refresh labels My view with the last read time; the PDF flags 12% and "1 2" and wraps a 600-character URL.
- Replay of 2f5c348 (2026-12-05, independent Codex verifier): FAIL with four Majors; the book reconciled again ($124,269,444.74 across core, filing, PDF and both insurance views) and R37-R40, R42 (counts) passed. Fixed in the eighth commit:
  - F1: three instructions were missing: RC-R Part II items 1-25 June and December only (mid-paragraph on form page 46), RC-M item 4's grandfathered-equity restriction (a footnote), and RC-E M.1.e's December-only wording had no due mark. A sweep of every "to be completed" sentence in the form also found two instructions overwriting each other (RC-T M.3) and one lost with a dropped grouping row (RC-C M.1). All 46 are now on their lines; a mixed-frequency instruction gets no due mark.
  - F2: the PDF deleted accented letters ("José Núñez" printed "Jos Nez"). Latin-1 letters now print as typed; other accented letters lose only the accent; anything undrawable prints as "?", never dropped.
  - F3: the closed quarter's balance sheet showed today's FBO reconciliation as if it belonged to the quarter. It now shows only for the open quarter, with its read time, and says why when withheld.
  - F4: after a failed refresh My view still labelled the FBO position "live". It now says "last read <time>, refresh failed".
  - Live check (local production build, live core): the RC-R, RC-M and RC-E instructions show with Q4 due marks; the FBO card is dated in Q4 and withheld for Q3; a blocked refresh relabels the FBO tile; the PDF prints "José Núñez, Zürich; Lukasz Walesa".
- Replay of 82f6b04 (2026-12-05, independent Codex verifier): FAIL; the book reconciled again. Fixed in the ninth commit:
  - F1: the balance check used the old lenient parser, so "1 2" in RCON2170 (flagged on the line) still "balanced" against 12. It now reads boxes with the same rule as the form and the PDF.
  - F2: RC-T's frequency rule (form page 60: quarterly, semiannual or annual by fiduciary assets and income) and RC-R Part I's items 39-54 condition on 31.a (page 45) are now shown, worded as the form words them; RC-T's is mixed-frequency so it carries no due mark. The frequency reader now also knows "with the June and December reports" and "with the December report".
  - F3: the PDF still transliterated Łukasz, Wałęsa, Nguyễn, Ștefan. It now embeds Noto Sans (OFL, bundled in public/fonts with its licence; new dependency @pdf-lib/fontkit 1.1.1, MIT). Characters outside the font print as "?".
  - F4: the narrative accepted 751 characters. TEXT6980 is now `text:750`, flagged past 750, with a counter.
  - Live check (local production build, live core): the balance check says "Cannot tell" with "1 2" and "Balances" at 12 = 12; RC-T and RC-R instructions show; the narrative counter reads 0 / 750; the fonts are served and the downloaded PDF embeds them; a Node render prints the names as keyed.
- Replay of 331f38b (2026-12-05, independent Codex verifier): FAIL with two Blockers and five other findings; the book reconciled again. Lorenzo chose "Blockers, then push": fix the two Blockers, push, and keep the other five as follow-ups (listed in the README).
  - Blocker 1: main had moved seven commits (core spec gates). Merged origin/main in (c2975c8): the spec conflicts were generated stamps, so main's core-api.yaml was kept and only the console's three x-proposed-paths entries (/deposit-insurance/coverage, /entities/{id}/roles, its revoke) re-added through scripts/spec_io.py; the cascade was rerun (decision citations 669 across 74 files).
  - Blocker 2: RC-R Part II misread. The page breaks repeated item 4's heading as "(continued)" and dropped item 5's, so 5.a-5.d sat under held for sale; item 24's percentages parsed as a box (RCOA1250, not a real MDRM code) and sorted after item 25; columns were "Column A..U". Fixed in c43bec6: held-for-investment heading before 5.a, item 24 between 23 and 25 with no box, columns named from the form (pages 46-59), memoranda split into single amounts (M.1, M.4) and derivatives by remaining maturity (M.2, M.3, with the semiannual instruction). Every line on screen and in the PDF now shows its item number. Coverage is 795 lines and 1,404 codes (the bogus RCOA1250 removed).
  - Live check (local production build, live core): RC-R shows the named columns, the two loan headings and 23, 24, 25 in order; the PDF text shows the same.
- Replay of c2975c8 (2026-12-05, targeted independent Codex replay of the two Blockers): FAIL. Blocker 1 passed in substance (origin/main is an ancestor; the spec differs from main only by the three proposed paths); the verifier flagged core/README.md's citation count, 668 to 669, which the doc-claims gate requires because this branch adds a citation. Blocker 2: the loan headings, item numbers, item 24 and memoranda passed, but one A/B heading was applied to every row, while on the form items 12-22 use A for face, notional or other amount and B for the credit equivalent amount, and items 26-31 are single totals. Fixed: Part II is now four sections with their own headings, and items 12-19 carry their credit conversion factors (1.0, 0.5, 0.2, 1.0, 1.0, 1.0, 0.2, 0.5, 0.0). Still 1,404 codes. Live check (local production build): the four sections show with their headings on screen and in the PDF.
- Replay of dfbef6e (2026-12-05, targeted independent Codex replay): FAIL on one heading only; the merge, the citation count, item placement, memoranda, the other column meanings and all gates passed. In items 12-22 column R is the credit equivalent amount under other approaches (form page 56), not the exposure amount. Fixed; the PDF shows "R Other approaches: credit equivalent" on RCONH301-H309, and the balance sheet keeps "exposure".
- 2026-12-05, load speed (Lorenzo: "the app loads super slowly"). Measured on production: page HTML in under 0.3 s, but the dashboard made 77 core requests before showing its numbers (~7.7 s): to name 12 accounts it read every entity (5,240, capped at 5,000 so search also missed the last 240), and its transactions read every account and entity. The Call Report, insurance and business pages read the whole book the same way, ~9-11 s, one 200-row page after another (the core caps a page at 200; its cursor is created_at; it answers about 5 requests at once in ~400 ms and queues the rest). Fixed: a server route, `/api/book/<accounts|entities|transfers>`, reads a whole list in parallel time slices (same rows, same order as the sequential walk: checked on all three lists) and is cached by Vercel's CDN (30 s fresh, served stale up to a day while it refreshes); browsers get `no-cache`, after a local run showed the browser reusing its own day-long copy. Pages show the server's `readAt`; the Call Report reads fresh on Refresh, on a ledger move and when its first read is over 15 s old. The dashboard names accounts per holder and loads its two lists independently. Local production build: accounts appear in ~2.7 s cold (from ~7.7 s); totals still reconcile at $124,269,444.74 (sum of open balances, insurance page, Call Report). The cached path can only be measured on Vercel (pending at this entry).


## 2026-12-05 — verifier FAIL on a43e713, repairs

Independent verifier (report: ~/.local/share/pre-push-review/cassandra-console-a43e713/run/report.md) returned FAIL. All three book lists matched the core row for row (6,176 accounts, 5,240 entities, 2,691 transfers); figures on Coverage, Business, Teller cash and Administrator matched. Repaired:
- Accounting's Refresh (and a ledger advance) now reads the accounts, entities and transfers past every cache (`?fresh=1`); the total shows its read time.
- Call Report subtitle says "figures as of <read time>" instead of "figures live".
- /api/book: a single millisecond holding more than a page now ends the read as truncated instead of repeating the same request; a truncated read is served `no-store`, never cached by the CDN.
- Rebased on origin/main (1956403, generated artifact timestamps only).
Not changed, recorded as open:
- RC 13.a / RCON2200 includes one frozen account ($490); the verifier's check used open-only. Same as production before this change. Whether frozen deposits are reported is a product decision; frozen deposits are still deposits held.
- Teller's "of all" count and services search do not surface a truncated read (same as before, when the old 5,000 cap could truncate them).
- Dashboard holder names fall back to ids silently if their lookup fails (same as before).

## 2026-12-07 — Winnie's console layouts, in the console palette (not committed)

Source: Notion card "TFE Core UI" (Winnie), with TFE_Approved_Console_Visuals.zip, "Recommended" view. Lorenzo decided to keep the console's own colours and font (navy rail, #edf1f6 canvas, #1f5eff accent, Source Sans 3) so no TFE branding lands in the shared console, and to take Winnie's layout for both charters.

Built in the worktree `cassandra-platform-wt/console-layout` (detached at 4f26b7c). Nothing is committed or pushed.
- Business banking, Customer record, Deposit coverage and Call Report rebuilt on new shared parts (`components/ui/Console.jsx`, `lib/attention.js`); `MainLayout` takes an `eyebrow`.
- Call Report: chip "Partial draft · Not ready to file", "Download draft PDF", stats Schedules / Shown as applicable / Contain data · partial / Applicability to confirm, and a "Before this report is ready" list. The PDF chip says the same, and the PDF prints when the core figures were read. Fixed the header comment (FFIEC 051 has 20 schedules, not 18).
- Checked live against the core on localhost:3102, bank and credit-union charters, at 1280 and 375 px. Riverside Provisions: $385,600.00, 9 open accounts, 21 transfers (4 rejected, not posted), Tax ID ending 6789, Ada Bellweather 25%. Call Report: 20 / 14 / 2 / 6. `next lint` is clean. `next build` was not run (it would clash with the running dev server's .next).
Open:
- The core has no independent-activity review, roles or role assignment, or `/filings`, so those panels say "not connected" or "not determined".
- The FFIEC amounts are still in dollars; the page and PDF say to convert to thousands, but nothing converts.
- Other credit-union pages (teller, accounting, dashboard) still use the older look.
- The "Suggested owner" roles on the coverage data exceptions are suggestions; the core assigns no one.

## 2026-12-08 — Pre-push review of the console layouts (not pushed)

Lorenzo said "Yes, review and push" on 2026-12-07. Overnight his TFE review session asked this session to stop short of pushing so he can evaluate in the morning, so nothing is pushed. All commits are local in the worktree `cassandra-platform-wt/console-layout` (detached), on top of origin/main 251ab11.

Commits: 258eb31 (the four pages), 66b2001, 8212fbf, 77102f7, 1d0e89a (review fixes). `next lint` clean; `next build` passes. Each candidate was served as a production build on localhost:3102 against the real core and replayed by a fresh Codex verifier (pre-push-review skill). Reports and screenshots: `/private/tmp/claude-501/s/049741654343/scratchpad/prepush-<commit>/` (scratch, may be cleared on reboot).

Five rounds:
1. 258eb31 FAIL. Readiness count fell when the optional narrative was keyed; a frozen account counted as "open"; Back from an account lost `#accounts`. Fixed in 66b2001.
2. 66b2001 FAIL. Coverage still called the frozen account open; following an owner link showed the previous record under the new URL for about a second; minors (clipped chip on phones, "customer" in CU buttons, exceptions header, narrative called conditional). Fixed in 8212fbf.
3. 8212fbf FAIL. The previous record still flashed for one frame (Blocker); readiness offered to "leave out" schedules the draft cannot omit; minors. Fixed in 77102f7 (render only the record loaded for the current id).
4. 77102f7 FAIL. One frame remained, because Next changes the address before it re-renders; CU empty states said "customer". Fixed in 1d0e89a (hide the record on routeChangeStart, flushed before the address changes).
5. 1d0e89a FAIL (last round of the night, by request; no fixes applied after it). Every regression case R-a..R-i passed, including the owner link sampled at pushState. Open:
   - M1 Major, introduced: at 375px the record's Needs attention row squeezes the coverage explanation into a 45px column beside its link. Proposed fix: in `AttentionList` (components/ui/Console.jsx) stack the action under the text below `sm` (`flex-col sm:flex-row`).
   - m1 Minor, introduced: CU still says "Customer type" (Business banking tablist aria-label), "customer services" and "customers" (coverage notes). Proposed fix: use `t.Customer`, `t.customerServices`, `t.customers`.
   - m2 Minor, introduced: the "Not determined" tile counts 100 depositors (positive pending balance), the "Review needed" filter 101 (includes a zero-balance business). Proposed fix: count the filter the same way as the tile, or say what each counts.
   - P1 Major, pre-existing: browser Back/Forward between two records leaves the previous record in the document at popstate. Proposed fix: hide the record from `router.beforePopState` (same flushSync as routeChangeStart).
   - P2 Minor, pre-existing: a direct `?charter=bank` URL renders credit-union words until hydration.
   Not verifiable with live data: a frozen account on a business row (none exists in the core); the approved design images were not given to the verifier.

## 2026-12-08 — Round 6: fixes for the round-5 findings (417109a, not pushed)

Lorenzo answered "Fix, verify, push". Commit 417109a fixed the four open findings:
- Needs-attention rows stack their link under the text below 640px. The text was 45px wide on a phone; it is now 203px.
- The customer record also hides itself on `popstate`, comparing against the record on screen, so Back/Forward never paints the previous record.
- Coverage and Business Banking take "member"/"customer" from the charter.
- The Not determined tile counts depositors by status, the same rule as the Review needed filter: both show 101.

Independent Codex verifier (report in the session scratchpad, `prepush-417109a/report.md`): **FAIL**.
- R-a to R-n, the four fixes and every card requirement pass in both charters at 1280px and 375px.
- Still failing, **R-l at event time**: a listener registered *before* the app's code sees the old record under the new URL at the very start of `popstate`.
  - Listeners after the app's, and all 945 sampled frames, saw only the loading state or the right record. Nothing stale was painted.
  - The browser updates the address before dispatching `popstate`, so no page code can change the DOM earlier. The open question is whether that test condition is the right bar.
- New Minor: at 375px the coverage review table scrolls sideways (641px in a 277px box).
- Pre-existing Minors:
  - `?charter=bank` shows credit-union words before hydration.
  - The rail highlights Customer Services on a business record.
- Blocked: there are no reference frames to compare against, and no business in the core holds a frozen account.

Not pushed: the pre-push rule forbids an ordinary push on FAIL. Waiting on Lorenzo to decide whether to accept R-l as met (nothing painted) and push.

## 2026-12-08 — Pushed to main (Lorenzo's decision)

- Lorenzo accepted "never painted" as the bar for Back/Forward ("Yes, push").
- Pushed 251ab11..7152a79 to main. The candidate was unchanged since the round-6 replay apart from that docs commit.
- Vercel deployed it. Checked live on cassandra-platform.vercel.app:
  - Coverage (credit union): 101 = 101, no "customer" wording.
  - Riverside: $385,600, 9 accounts, Tax ID ending 6789, Ada Bellweather 25%.
- Still open, all Minor:
  - The coverage review table scrolls sideways at 375px.
  - `?charter=bank` shows credit-union words before hydration.
  - The rail highlights Customer Services on a business record.

## 2026-12-08 — Coverage and Call Report matched to Winnie's layout

- Compared the four live pages with Winnie's approved "Recommended" references (`TFE_Approved_Console_Visuals.zip`, linked from the Notion card). Business banking and the customer record already matched; Coverage and the Call Report did not.
- Lorenzo: "Yes, match them." Rebuilt both (6524376):
  - Coverage: totals tiles, data exceptions, depositor cards saying what is missing, a collapsed calculation basis.
  - Call Report: draft status, counts, readiness, tabs for schedules with data, "Show all", FBO reconciliation, a collapsed export section; blank amounts say "Missing amount · not zero".
  - Rail names follow the reference ("Deposit coverage" / "Share coverage", "Call Report"); a business record highlights Business banking.
- Codex verifier on 6dfd9af: FAIL on one Major (the export note claimed every PDF page carried the warning) and three Minors (FBO scope implicit; credit-union readiness said "Schedules", not "Subsections"; arrow keys after "Show all"). All fixed in c0ee687 and rebased on c5ad87d.
- Verifier round 2 on c0ee687: FAIL on two Majors in the new wording. In a closed quarter the export note promised a core read time that the PDF does not carry ("No core figures are included"). The FBO note implied a separate custody balance; the core models the FBO position from the same non-closed partner accounts, so the two figures tie by construction. Minors: focus fell to the page body after "Show all"; an empty quarter labelled its tab panel "with data".
- Fixed in b9639b8 and checked locally in both charters and quarters.
- Verifier round 3 on b9639b8: FAIL on one Major. A depositor opened from its record stayed first in the list even under "Over the limit" or a search matching nobody. Minors: no visible focus after "Show all"; the credit union's list was named "All schedules"; RC-E's multi-column cells lack the "Missing amount · not zero" and "Source: core" marks (partly pre-existing; the PDF renderer has the same gap; left open).
- Fixed in 07424c6: the opened depositor lands on a tab that holds it, then obeys tab and search; focus ring; "All subsections". Checked locally.
- Verifier round 4 on 07424c6: FAIL on one Major. The export note said unlabelled figures are keyed in the browser, but RC-E's multi-column cells showed core figures with only a dot, and the PDF marks no sources. Minors: a direct link to a determined depositor opened it below the fold on a phone; multi-column blanks lacked the missing mark. A transient core 502 under concurrent load was noted as environmental.
- Fixed in cf3ca87: multi-column cells say "Source: core" and "Missing amount · not zero"; the note says the PDF has no source marks; direct links scroll after the card mounts. Checked locally.
- Verifier round 5 on cf3ca87: FAIL on one Major. Zeroes set by a mapping decision (051 RC-E government/bank/foreign lines; 5300 non-member deposits 880/SH0880) were labelled "Source: core". Minor: full schedule tables scroll sideways inside their box at 375px (pre-existing table pattern).
- Fixed in 267a4f3: those codes are exported by each form as `zeroByRule` and shown as "Zero by rule" with a grey dot and the rule on hover; the export note explains both marks. Checked locally.
- Verifier round 6 on 267a4f3: FAIL on one Major. Schedule headers still counted rule zeroes as "live", and the PDF printed them in the core's green under a legend that named only core, keyed and blank. Minors: Next action lacked the reference's callout; tables scroll inside their box at 375px (pre-existing); the FBO "Read" time is the fetch time, not balance freshness.
- Fixed in 73278bf: headers count "zero by rule" apart; the PDF prints "(by rule)" and its legend explains green and the rule; Next action is a callout. Checked locally including downloaded PDFs.
- Verifier round 7 on 73278bf: every acceptance check passed except one Major. In the PDF's multi-column lines a core figure and a keyed one printed identically (pre-existing renderer behaviour, already disclosed on the page). Minors: FBO "Read" time is the fetch time, not the position's update time; tables scroll inside their box at 375px (both pre-existing).
- Fixed in 37cbdfc: every filled PDF figure says "(core)", "(keyed)" or "(by rule)"; legend and page note updated. Checked locally with a keyed figure beside core ones.
- Verifier round 8 on 37cbdfc: PDF provenance passed; FAIL on one Major: schedule headers didn't count keyed figures. Minors: determined depositors lacked the reference's verification Next action; capped narrative text printed "(keyed)"; FBO freshness and phone table scroll (pre-existing). Pre-existing, out of scope: the 5300's AS0010 (ASC 326 adopted, Yes/No) is typed as money, so "Yes" is rejected; open for the 5300 form owner.
- Fixed in ccfc263: headers read "N live · N zero by rule · N keyed"; capped text prints as written; determined depositors get a verification Next action. Checked locally.
- Verifier round 9 on ccfc263: FAIL. Introduced: "Show all" called a threshold subsection (Schedule I) empty after a figure was keyed there. Pre-existing: the "Contain data · partial" tile called a complete NARR partial; 5300 AS0010 (CECL adopted?) was typed as money. Minor, pre-existing: the FBO difference message blames the funding rail for any gap.
- Fixed in 8fbc23e: a schedule holds data when any of its boxes is filled (a shared code such as 940 fills every subsection that uses it); the tile and banner count the complete ones; AS0010 is Yes/No (declared in `ncua5300Form.js`, since the shell is generated). Checked locally.
- Verifier round 10 on 8fbc23e: FAIL on two Majors from the round-9 fix. The page and the 5300 PDF cover counted subsections with data differently (Schedule I keyed: 3 vs 2), and a rejected entry ("abc") counted as data. Minors (pre-existing): phone table scroll; FBO timestamp and gap wording.
- Fixed in cbf475e: each form's status and readiness define "holds data" once (accepted core or keyed figures, any applicability); the page and PDF read it. Checked locally: 3 = 3, rejected entry 0 = 0.
- Verifier round 11 on cbf475e: counts passed; FAIL on one Major in my wording: the export note promised keyed text prints as written, but the PDF collapses spacing and prints letters its font lacks (CJK, emoji) as "?". Minors: readiness said unsourced boxes print blank though a rejected entry prints NOT VALID, and the banner counted rejected entries as keyed; the FBO "Read" time was the account read, not the position's.
- Pre-existing, out of scope, open for the 5300 form owner: (1) 5300 count boxes such as 083 (number of current members) are treated as money, because the form's `countCodes` is empty; (2) Schedule I's "assets well under $500M" is concluded from shares while total assets are not computable.
- Fixed in 5029a43: accurate text note in the page and PDF legend; rejected entries counted as "to fix"; FBO shows the position's last update. Checked locally.
- Verifier round 12 on 5029a43: FAIL on one Major: the text-conversion note showed only in an open quarter. Minor: the PDF legend called every other cell blank though rejected entries print NOT VALID. Pre-existing 5300 issues re-observed (proposed as a separate session).
- Fixed in 50603be: both notes show in every quarter; the PDF legend names NOT VALID. Checked locally in both charters and quarters.
- Verifier round 13 on 50603be: FAIL on two Majors, both my notes being too specific: rejected entries print only their first 40 characters, and the PDF's fonts transliterate some letters (Ł→L). Minor: empty boxes print a dash or their code, not blank.
- Fixed in d9504fa: the notes describe the renderer's changes in general terms and send readers to the page to check text. Checked locally.
- Verifier round 14 on d9504fa: FAIL on one Major: keyed narrative text printed without a "(keyed)" mark (removed in round 8 at the verifier's request, before the notes were made general). Minors: readiness said unsourced boxes print blank; the storage note appeared only after keying.
- Fixed in dd98516: keyed text is marked; readiness wording matches the PDF; the storage note is always listed. Checked locally.
- Verifier round 15 on dd98516: no Blocker or Major. Minors: rejected entries were cut at 40 UTF-16 code units, so an emoji ate a character; the FBO and export notes sit far below long schedules (layout, open).
- Fixed in 765d01a: rejected entries are cut at 40 characters. Checked locally (051 PDF keeps the 40th character after an emoji).
- Verifier round 16 on 765d01a: READY, no Blocker or Major. Minors: the tile read "0 Contain data · partial" in an empty quarter (M1); methodology and source notes sit far below long lists (M2, layout, open); RC-E's small faint text and wide schedules scrolling at 375 px (M3, pre-existing); 5300 count boxes typed as money and H/I applicability guessed from shares (M4, pre-existing). origin/main has moved on by one archive commit (34b4d88), so a push needs a rebase.
- 2026-12-08, at the user's word ("Fix 5300 count boxes and Schedule I threshold"): 5300 count boxes come from the shell's "Number" / "No. of" column headers (147 codes, none shared with a money column) and take whole numbers; Schedules H and I follow keyed total assets (010): "To confirm" until it is keyed, not required at or under $500M, I required and H opt-in above it. The PDF cover and readiness list count them; M1's tile reads "Contain data" when nothing holds data. Checked locally in both charters.
- Verifier round 17 on 6f86588: FAIL on two Majors. Schedule H's own election question (LR0001) was a money box and never read, so above $500M H stayed "To confirm" and printed "$1.00" as an answer; the readiness list still asked for 010 after it was keyed. Minors as before (disclosure placement, 375 px table scroll, FBO gap wording).
- Fixed: LR0001 and LR0008 are Yes/No pickers; above $500M LR0001 decides H (Yes required, No not required, blank to confirm); the readiness item lists only the step still open (key 010, or answer LR0001). Checked locally through every state and Clear.
- Verifier round 18 on 5c575ff: FAIL on one Major: the PDF printed only the fill state and the static rule under H and I, not the decision the page shows. Minors: disclosure placement, 375 px table scroll, charter wording before hydration, FBO gap and unavailable wording (pre-existing or layout).
- Fixed: the PDF prints an "Applicability:" line under H and I with the page's decision. Checked locally (blank, over $500M, election Yes).
- Verifier round 19 on ac9a728: the 5300 checks passed (count boxes, total-assets threshold, H election). FAIL on one Major: the readiness list gave live-core advice for a keyed-only draft, and the data count did not say which sources filled it. Minors: the export note said later pages carry only a footer; the FBO side was not named as one aggregate; 375 px table scroll (pre-existing).
- Fixed: the readiness list and PDF cover give filled boxes by source (from the core, zero by rule, keyed) with advice only for the sources present; the export note says later pages hold the schedules and repeat only a numbered footer; the FBO position is named as one modelled total for all partner programs of the instance. Checked locally in both charters and quarters.
- Verifier round 20 on 5aa5200: no Blocker or Major; R-z failed on a Minor: count boxes accepted "123.000000000000001" (float rounding) and "$123". Minors: disclosure placement (open); the banner still named applicability decisions after H and I were settled.
- Fixed: a count box takes only digits with grouping commas; the banner names applicability decisions only while some remain. Checked locally.
- Verifier round 21 on ea7e091: FAIL on one Blocker: `scripts/gen_architecture.py --check` was red because `docs/architecture/system.json` records page line counts (call-report, coverage, member record). No Major. Minors: the Coverage badge said "Records missing" on the Over the limit tab; Show all still asked for applicability review once settled; the export note did not say the schedules start on page 1; 375 px table scroll and FBO gap wording (pre-existing).
- Fixed: regenerated `docs/architecture/system.json`; all pre-push gates pass (state, doc claims, architecture, inventory, requirements). Badge reads "Exposure review" on Over the limit; Show all and the export note corrected. Checked locally. Rebased onto origin/main (archive commit 34b4d88).
- Verifier round 22 on 306b468: UNVERIFIED, not FAIL: all project gates passed, but the verifier applied the Chrome profile rule to its own disposable headless browser and did no browser replay. Source-level Minors: expanded coverage amounts lacked the estimate label; undecided H/I were styled and worded like not-required ones; PDF row orphaned from its heading on a page break (inherited); FBO gap wording and 375 px table scroll (pre-existing).
- Fixed: expanded amounts read "(estimate)"; an undecided H/I is not faded and says its boxes are ready if it applies, a not-required one stays faded for reference. Inventory regenerated. Checked locally. 
- Verifier round 23 on 14d75b3: READY. Project hook passed; all acceptance cases, including the 5300 count boxes, total-assets threshold and CCULR election, passed live in both charters at 1280 and 375 px. Open Minors for the console UI owner: supporting disclosures sit far below long lists (Coverage basis ~26,900 px down on a phone); the review panel's sort note doesn't mention the pinned deep-link card; Show all states are dots only, not announced; wide tables pan inside their card at 375 px, PDF headings can be stranded at a page break and the FBO gap sentence assumes a cause (all three pre-existing). Not pushed: waiting for the user's word.
## 2026-12-08 — Staff sign-in and the console gaps from the TFE scenarios (K1, K2, K3, K5, K6, K7, K10)

Lorenzo asked to implement the seven console-only gaps the TFE scenario walk found. Built in the worktree
`cassandra-platform-wt/console-gaps` (on origin/main 34b4d88 plus the uncommitted wire-hold and scenario work).
Not committed or pushed.

- **K5 staff sign-in.** `src/middleware.js` closes every page and API route to anyone not signed in (pages go to
  `/login`, APIs answer 401). Seats in `src/lib/seats.js`: TFE analyst, TFE compliance (core actor pynthia_ops),
  bank reviewer, bank BSA officer (cu_admin). Each person has their own core token, so staff actions reach the core
  as that person. Roster in the server env `CONSOLE_STAFF`, managed by `node ui/scripts/staff.mjs`; session cookie
  signed with `CONSOLE_SESSION_SECRET` (12 hours). Reads still use the server's `CORE_API_KEY`. The fixed
  "Sarah Thompson, Teller" is gone: the sidebar shows the signed-in person, with Sign out.
- **K3 held-wire decisions.** `/wires/[id]` shows the wire and, when held, the limit exception with a recommend
  control (TFE seats) or a decide control (bank seats), sent through `pages/api/staff/wire-review.js` and
  `wire-decision.js` (paths pinned in `lib/coreWrite.js`). The core enforces the actor types and that the
  recommender cannot decide.
- **K1 wires.** Account page "Wires sent", record Activity tab "Wires" (with the total sent), wire page. Core:
  `GET /wire-transfers` gained `account_id` and `in_review` filters and returns `account_id` and `limit_exception`;
  marked `x-ui-surface`. Edge function deployed to the demo core with Lorenzo's OK (2026-12-08).
- **K2 queue.** Approvals now opens with "Wires held over the daily limit": client, payee, amount, why held, next step.
- **K6** record panel "Identity and sanctions checks": provider, result, OFAC result, time, every check.
- **K7** record panel "Records export" (TFE seats; purpose required) calling `POST /members/{id}/records/export`.
- **K10** Business search and header search read the book fresh once when the cached copy finds nothing.
- Test logins: four labelled `dev+e2e-console-<seat>@cassandralabs.org` accounts (`staff.mjs add --test`),
  passwords in untracked `ui/.env.e2e`. Deploying to Vercel needs `CONSOLE_STAFF` and `CONSOLE_SESSION_SECRET`
  set there first (DEPLOY.md), or nobody can sign in.

## 2026-12-08 (night): pre-push review of the console gaps work

Lorenzo asked to set the Vercel env vars, then review and push. Done: `CONSOLE_STAFF` (four labelled test seats only)
and a fresh `CONSOLE_SESSION_SECRET` set on Vercel (cassandra-labs/cassandra-platform, Production and Preview).
Pre-push review ran five independent Codex verifier rounds against clean local builds of each candidate on the demo
core. Fixed between rounds: sign-in gate covering `.json`/`.txt` API paths; interrupted bank decisions resume on a
same-outcome retry (core, redeployed with Lorenzo's OK, tested live); narrow-screen identity and sign-out; wire
wording (sent vs prepared, stopped wires, "From", held reason); failed lookups shown as failures; Back after sign-out;
Approvals keeps approved wires that never reached the ledger. Lorenzo decided to hold back the records export (K7)
until the core produces a real export (G14): its endpoint writes `record.bulk_export.completed` with no file.
Round 5 (candidate d6faaab) still FAIL: one live finding (the older "Held for dual control" queue shows wire ids
without a link to the new wire page) and source-only edge cases where a failed or truncated read still shows an
empty or "not linked" state (Approvals stalled read, account table truncation, client Activity when accounts fail,
Business search headline). The decision journey was not replayed in round 5 because no held wire existed. Not pushed.
Evidence: scratchpad prepush-* run folders (private, not in Git). Pre-existing core gap found: a wire whose ledger
write fails stays pending_approval and nothing retries it (the reconciler only sweeps rows with a Blnk reference).

## 2026-12-09: pre-push review rounds 6 to 15, pushed with one exception

Ten more independent Codex verifier rounds ran against clean local builds of each candidate on the demo core. Every
round, the live decline journey passed (TFE analyst recommends, bank declines, the decision survives a reload).
Fixed between rounds:
- Approvals links wire ids to the wire page and qualifies partial counts.
- Partial or failed reads are labelled as such: account table, holders, client Activity, Business search and its
  footer count.
- Sign-in gate shows "Checking your sign-in…" and protects Back after sign-out. A failed sign-out says so and
  offers Try again.
- A failed save, or a save whose reload fails, says the screen may be out of date and offers no form until reload.
- Two core changes, each redeployed to the demo core with Lorenzo's OK and tested live with two simultaneous bank
  approvals (one 200, one 409, a single ledger transaction):
  - The bank decision takes the wire's move out of review as its lock.
  - A gate error no longer puts the wire back on hold.
- The recommendation and decision request schemas mark the choice as required.
- `docs/architecture/model.json` was reviewed for the held-over-limit behaviour.
- The narrow header search hint reads "Search".

Round 15 (candidate 1ed5544) was still FAIL on one Major that predates this work: `submitWire` logs and swallows a
failure to open the client's approval record, so the wire reads "submitted" with nothing to approve. The bank
approval path added here now reaches that code too. Lorenzo decided on 2026-12-09 to push and fix it as a
follow-up, together with:
- the tie-unsafe `created_at` list cursor (7 list endpoints, including GET /wire-transfers);
- the "contact engineering" wording, which a colleague can briefly see during an in-flight approval;
- the pre-existing gap that a wire whose ledger write fails is never retried.

Records export (K7) stays hidden until G14.

- Pushed 48e0378 to origin main on 2026-12-08 (user's go-ahead).

## 2026-12-09: Compliance Monitoring load time

- User report: the Compliance Monitoring tab, and opening a policy from it, take too long.
- Measured on the live site: each visit fetched the 1.26 MB manifest, the heartbeat (232 KB) and the aggregates afresh. The core takes about 0.6 to 1.4 s for each call, so the overview took about 1.7 s, and a policy page took 1.2 s more, because it fetched all three again.
- Fix (`ui/src/lib/useDashboard.js`): keep the last result in memory, and the heartbeat and aggregates in sessionStorage. A page with a kept copy shows it at once and refreshes behind it, with the note "Showing figures from HH:MM, updating…" (`components/compliance/RefreshNote.jsx`). A failed refresh over kept figures says which time they are from. Checked locally against the live core (production build): policy click 1.2 s to 58 ms; back to the overview 0.3 s; no console errors. A first visit still waits on the core.
- Open: the aggregates query (`compliance/dashboard/data`, about 1 s) and the heartbeat are slow in the core itself. Speeding them up is core work and needs a manual edge-function deploy.
- Pushed 6901105 on 2026-12-09 without the independent pre-push check (user: "push directly"). Live, signed in as the bank BSA test seat: a policy opens in 48 ms with the refresh note; the first overview load takes 2.3 s; no console errors.

## 2026-12-09: shared admin login

- The user asked for one login for admin purposes (for Lorenzo and Steff). There is no admin seat, so it uses the broadest one: `admin@cassandralabs.org`, "Console admin", seat `bank_bsa` (cu_admin + bsa_officer), with its own core token. It is a shared login, so the core records its actions as "Console admin", not as a named person.
- The password is in `~/Documents/cassandra-console-admin-login.txt` on Lorenzo's Mac (mode 600), never in chat or Git. Move it to a password manager and delete the file.
- The roster lives in `cassandra-platform-wt/console-gaps/ui/.env.local`. `CONSOLE_STAFF` was updated on Vercel (Production and Preview, `vercel env update`, user-approved), then production was redeployed. Checked live: admin@ signs in and Compliance Monitoring loads.

## 2026-12-09: the console opens without a sign-in

- The user asked for a simpler demo login, then decided: "drop the login". The admin login's password had been changed to a short demo one (local roster and Vercel, redeployed) just before.
- Now sign-in is off unless `CONSOLE_SIGN_IN=required` (`ui/src/lib/signInMode.js`). The middleware lets everything through; `/api/auth/me` returns a "Demo viewer" with no staff actions; the rail shows "Sign in" instead of "Sign out". The staff write routes (`/api/staff/*`) still need a session, so held-wire actions work only after signing in.
- Checked locally (production build): home, Business banking, Compliance Monitoring, Approvals and Admin open with no sign-in; a staff write without a session gets 401.
- The TFE console walk (`core/verifier/scenarios/console_walk.cjs`) checks that an anonymous browser is sent to sign-in. That check now fails unless the deployment sets `CONSOLE_SIGN_IN=required`.

## 2026-12-09 — Due diligence on the client record (Cedar Health)

- The client record's Overview shows the ownership traced through every layer, the risk rating with its reasons, expected activity and source of funds, and the client's EDD files (`components/members/DiligenceParts.jsx`). A failed read says it failed; it is never shown as "none on file".
- The bank BSA officer seat (`edd.approve` in `lib/seats.js`) signs off an EDD file from the record through `pages/api/staff/edd-approval.js`, with the officer's own core token and roster name. Other seats see who must sign it off.
- The console walk now checks the officer's sign-off end to end and that the TFE analyst is not offered it. Its anonymous-browser check was changed for the no-sign-in demo mode: staff action routes must answer 401 without a session, and an anonymous record view must show "Demo viewer".
- Walk against a local production build reading the live demo core: 31 of 51 (was 25). Not yet on Vercel at the time of writing (needs the push).

## 2026-12-10: RiverBank reconciliation walkthrough

- Added the wire reconciliation panel, a reconciliation queue and a case view in
  the `codex/wire-reconciliation` worktree. The sample follows the Bright Labs
  sent wire from a missing posting to escalation and closure, using clearly
  labeled illustrative DCI evidence. The sample is enabled by server
  configuration and case stages are read-only.
- In the Cassandra Labs Chrome profile, exercised the local console with the
  actual wire from the live demo core. Confirmed the case opens from the wire,
  moves through the sample escalation and closure, appears in the queue and can
  be reopened. RiverBank DCI access and operational case persistence are open.

## 2026-12-24 | Cedar Health

- The member record now reads due diligence roles and shows trustee names in the ownership trace. The Vercel deployment returned HTTP 402, so the first verification target is the local signed-in console with the demo core. See [the scenario log](../core/verifier/scenarios/discussion-log.md).
- 2026-12-24. The ownership evidence panel lists text exhibits and identifies each direct holding, the certification and its specific exhibits. The signed-in local console's analyst and reviewer both opened all eight documents from the deployed core. See [the provisional walk](../walks/cedar-documents/walk.md).
- 2026-12-24. Approvals now queues business applications. The bank reviewer opened Cedar savings after the officer review, and the decision persisted through reload. The signed-in local console used the deployed demo. See [the provisional approval walk](../walks/cedar-approval/walk.md).

## 2026-12-25 UTC | Bright Labs

- Staff review began with the provisional [opening walk](../walks/bright-opening/walk.md). The application queue currently lacks a visible identity hold. Show the business restriction from the core, retaining the existing release guard. A missing restriction does not establish verification. See [the scenario log](../core/verifier/scenarios/discussion-log.md).
- 2026-12-25 UTC. The [provisional staff supplement](../walks/bright-staff/walk.md) by staff_walk ran on the local signed-in console with the real demo API. The analyst and reviewer reopened the observed roles and three agreement timestamps. The signed exhibit opened from the delivery link and matched the original text. The [savings recommendation](src/pages/api/staff/opening-recommendation.js) survived reload for both seats. A separate local production build in guest mode verified missing and invalid session denials, the withheld signed exhibit and the two staff permissions. No hosted deployment. The bank release and Kate’s viewer nomination lack independent verification.
- 2026-12-25 UTC. Cedar retained all 12 console checks on the same local build, including bank release after enhanced review and a reload. The local servers stopped. Evidence in [the scenario log](../core/verifier/scenarios/discussion-log.md).
- 2026-12-25 UTC. The provisional [wire staff supplement](../walks/bright-wire-staff/walk.md) by limit_staff_walk found a $120,000 per-wire hold labeled as daily in Approvals. The console now reads the original reason from the demo API. No change to decision routes or payment authority. See the [scenario log](../core/verifier/scenarios/discussion-log.md) for private evidence.
- 2026-12-25 UTC. Both staff seats reopened all three decisions on the local production build against demo. The approved exception still required the second approver. See [the scenario log](../core/verifier/scenarios/discussion-log.md) for results, limits and the separate savings advice read failure on the opening queue.
- 2026-12-25 UTC. Fresh read-only sign-ins retrieved both original opening recommendations on the same Bright records. The scored savings read failure still stands pending diagnosis. See [the scenario log](../core/verifier/scenarios/discussion-log.md).

## 2026-12-25 UTC | Harbor record requests

- The [provisional walk](../walks/harbor-request/walk.md) by harbor_walk uses [scenario 4](../core/verifier/scenarios/s4_exam_record_request.test.ts), attributed to the 2026-12-01 RiverBank card. Who, “the bank's BSA officer” and “TFE's compliance analyst”. Job, “the bank's BSA officer requests Harbor's full record for the last 90 days”. Success, “the request is recorded with who asked, for what and the window”. We assume separate staff logins, a server-fixed elapsed UTC window, and a pending record both can reopen in Compliance. The bank alone files. Confirm authority and scope with Lorenzo and RiverBank. No export or release in this step.
- The unchanged signed-in local production build on demo v153 reached the business as the bank officer and failed at the missing Exam request panel. The separate API scenario has a pending record for console verification. See the [scenario log](../core/verifier/scenarios/discussion-log.md).
- The [exam filing](src/pages/api/staff/exam-request.js) uses the signed-in officer's credential and a new request key per submission. An uncertain result directs staff to check the queue. The private read proxy requires the appropriate seat and staff credential. The [queue and receipt](src/components/ExamRequests.jsx) show the business, purpose, original timestamp, period, officer name where known and saved officer reference.
- On demo v153, the isolated production build accepted one filing, and the bank officer and TFE compliance reopened it after reload. The ordinary reviewer and analyst had no action, link or purpose on the member file. The signed-in script verified one pending receipt and one filing event. Both temporary partner credentials were revoked. On the separate API scenario the same staff seats retrieved the recorded request. Console position 6 passed, position 5 lacked referrals and support history, and the other six positions were blocked. No external delivery, payment or hosted verification. See the [scenario log](../core/verifier/scenarios/discussion-log.md).

## 2026-12-25 UTC | Pending exam records

- The [provisional review walk](../walks/harbor-records/walk.md) by records_walk cites [scenario 4](../core/verifier/scenarios/s4_exam_record_request.test.ts) and its staff checks. “The bank's BSA officer” and “TFE's compliance analyst” need to verify that “each part of the record is available to the bank seat” and “the BSA alert on that wire is on Harbor's record”. This exercise assumes both may inspect individual outgoing orders and linked alerts during the filing window. Q13, any broader history and release authority remain open.
- On demo v154, the officer found the pending receipt on the isolated local production build. Its first canceled order was missing. The run left three undecided approval records for canceled wires, no pending debits and two pending requests. All three alerts closed and five temporary credentials were revoked.
- The [pending receipt](src/components/ExamRequests.jsx) opens read-only wire history grouped by account. The [data layer](src/lib/api.js) follows each cursor, rejects a truncated result and checks the account, period and exact wire reference. [The proxy](src/pages/api/core/%5B...path%5D.js) requires a personal duty credential for either section. Ordinary wire reads remain separate.
- On demo v154 the unchanged signed-in walk passed on an isolated local production build. The officer and compliance analyst each reopened the same receipt and matched both canceled wires to their own closed alerts after reload. The later wire and its alert and the second business were absent. Ordinary staff lacked the exam view. Each run left two pending requests and three undecided approval records for canceled orders, with $50,000 posted and no pending debit. All temporary API credentials were revoked and alerts closed. No payment, export, fulfilment or hosted console check. This supplements the scored workflow on separate test records.
- A separate read-only signed-in replay on those same test records confirmed both duties could page through one order and one alert at a time and the proxy rejected a duplicated request reference. The bank reviewer and analyst were refused on the Compliance page and both private reads. Every seat retained ordinary access to all three orders.

## 2026-12-25 UTC | Support inbox and pending exam records

- The [provisional walk](../walks/harbor-contacts/walk.md) by contacts_walk cites [scenario 4](../core/verifier/scenarios/s4_exam_record_request.test.ts) and its staff checks. “The bank's BSA officer” and “TFE's compliance analyst” need “each part of the record” for “the last 90 days”. The test requires “referrals and support contacts are on Harbor's record”. This exercise assumes written partner submissions, internal handoffs by a separate TFE analyst and case-bound inspection by two distinct duties. Confirm Q13 and coverage with Lorenzo and RiverBank.
- On demo v155 the signed-in analyst reached the test business after four labeled partner submissions across two businesses. The local production build lacked the support inbox. No referral or request yet. All five temporary API credentials were revoked.
- The [support panel](src/components/Support.jsx) shows current partner questions to the analyst. The [staff route](src/pages/api/staff/support-referral.js) files the reason under that analyst's credential. For two readers with exam duties, the [pending receipt](src/components/ExamRequests.jsx) opens the questions and referrals in the request period. The [data layer](src/lib/api.js) validates company, times and original contact references across the returned pages.
- The unchanged staff walk passed on an isolated local production build against demo v155. Both analyst receipts persisted. Each duty reader found the same three questions and two referrals after reload. Later and unrelated records stayed out, and ordinary seats lacked the exam view. Both filings remained pending. Six temporary credentials were revoked and the temporary foreign fixture was removed. No payment, export, external communication or scenario credit. No hosted check.
- Separate readback on the same demo records used a guest-enabled local build. Its guest saw neither staff panel and received HTTP 401 on all three private reads and an empty referral POST. Signed-in one-row pages yielded four current questions for the analyst and three period questions with two linked referrals per exam duty. Other seats received HTTP 403. Repeated, missing or extraneous scope filters returned HTTP 400. See [the scenario log](../core/verifier/scenarios/discussion-log.md) for evidence.

## 2026-12-25 UTC | Exam review and release

- The [provisional release walk](../walks/harbor-review/walk.md) by review_walk cites [scenario 4](../core/verifier/scenarios/s4_exam_record_request.test.ts) and its assumptions. “The bank's BSA officer” and “TFE's compliance analyst” need a process where the latter “checks completeness and releases it, without removing anything”. Evidence includes “the bank seat sees the full export and how long it took” and “every access to it logged”. Assume a distinct written support and referrals filing may be reviewed by one investigator then released to the requesting officer only. It cannot change or satisfy the separate full filing. Confirm Q13 with Lorenzo and RiverBank.
- On demo v156 the signed-in officer reached a labeled company in an isolated local production build and found no scope choice. Both setup cases stayed pending with no file access. Five temporary credentials were revoked.
- The [review controls](src/components/ExamReview.jsx) check the inspected file, present missing evidence and keep review separate from release. On demo v156 and an isolated local production build, the officer filed the limited case. TFE compliance inspected both cases and released only the reviewed written questions and referrals after reload. Both officer downloads matched the saved file. The private log retained one inspection on each case and one review, one release and two downloads on the limited case. Availability took 31,588 ms from filing. The full and empty requests stayed pending. Five more temporary credentials were revoked.
- Guest and four-seat checks on the same demo cases denied downloads through the generic JSON proxy. The dedicated download required the requesting officer and one matching business and case. Both exam duties retained the full pending history controls. Neither a pending nor a released limited request allowed direct contact, referral or alert history. The guest, ordinary analyst and bank reviewer could not access the queue or download.
- The original [filing walk](../walks/harbor-request/walk.md) passed on a new business under the same setup. The untouched scope choice saved a full request and both duties reopened it after reload. It stayed pending with no inspection or release. The last temporary credential was revoked. No hosted check, full-file completion or additional score.

## 2026-12-25 UTC | Exam working copy

- The [provisional source copy walk](../walks/harbor-bundle/walk.md) by bundle_walk quotes [scenario 4](../core/verifier/scenarios/s4_exam_record_request.test.ts) on “TFE's compliance analyst” and “the bank's BSA officer”. Assume separate sign-ins. The bank requests “Harbor's full record for the last 90 days” and TFE “checks completeness and releases it, without removing anything”. Assume only the inspecting investigator can examine the immutable source copy. Success includes “the bank seat sees the full export and how long it took” and [the G14 assumption](../core/verifier/scenarios/support.ts) “every access to it logged”. Missing sources should keep the bank's request pending while each internal reading is logged. Lorenzo directed “Keep Win disabled and mark those checks open”. Q13 remains provisional.
- The [launcher](../scripts/bright-wire-staff.mjs) checks the labeled sign-ins and uses the existing Harbor filing and separate G16 records. Both missing-receipt checks passed before any demo access.
- On demo v157 and the isolated production build at f59d72b, the investigator could inspect Harbor’s full request but could not open the source copy. There was one private inspection and no source reading, export or release. Both retained requests stayed pending and no temporary credentials were created.
- The [signed-in bundle check](../walks/harbor-bundle/staff.ts) verified two reads of each original copy. A previous [inspection check](../walks/harbor-full-inspection/walk.md) caught the missing boundary between a source name and status. The findings now separate these and group the exact scope descriptions under **What these counts cover**.
- Final signed-in verification on the isolated console with demo v157 passed the earlier inspection check and the independent source copy check. After reload the investigator reopened the identical private JSON for each filing. Harbor had three questions and two referrals. The separate G16 business showed its opening, incoming credit, two canceled orders and their closed alerts. The later order stayed out. Each inspection and reading had a private audit entry. The bank saw two pending cases with no working copy or delivery.
- A guest and the other three staff seats could not open the private copy. All four seats and the guest were denied through the generic read proxy. No successful access was added during these checks. On a fresh business the [limited release regression](../walks/harbor-review/staff.ts) preserved two matching officer downloads and measured 26,743 ms to availability. The full and empty cases stayed pending. All five new temporary credentials were revoked. No hosted console check, outside delivery, full release or new score. Win and the broader evidence requirements remain open. See [the scenario log](../core/verifier/scenarios/discussion-log.md).

## Harbor full record review controls, 2026-12-25 UTC

- In the [provisional source copy walk](../walks/harbor-bundle/walk.md) by bundle_walk at ee3eed5, “TFE's compliance analyst” and “the bank's BSA officer” have separate roles. The bank requests “Harbor's full record for the last 90 days”. TFE “checks completeness and releases it, without removing anything”. Success includes “the bank seat sees the full export and how long it took” and “every access to it logged”. Assume the private read happens while pending. Reopen the reviewed reference by file ID and digest before release. Confirm Q13 with Lorenzo and RiverBank.
- The original positive release checks are blocked. Independent review found that the console also rejected complete full requests unconditionally. The [staff form](src/components/ExamReview.jsx) and [data layer](src/lib/api.js) now require complete scope, known payment statuses, exact matching documents, a separate review and release and a matching download. No complete case created or authorized. Per Lorenzo, “Keep Win disabled and mark those checks open”. Verification on the pending and separate limited cases is in progress.
- At a6d6235, the isolated signed-in console against demo v157 with migration 20261225210000 reopened the exact same version twice on each retained full filing. The investigator inspected Harbor three times including the earlier inspection check, inspected the other filing twice and opened each private copy twice. Both bank receipts stayed pending. No new access during guest and four-seat privacy checks. A separate limited filing reached internal availability after 28,157 ms, then the original officer retrieved the same reviewed bytes twice. That run's full and empty requests stayed pending. All five new temporary credentials were revoked. No positive full-file release, hosted verification, external delivery or score change. Evidence in .cache/harbor-bundle-release-ui/ and [the scenario log](../core/verifier/scenarios/discussion-log.md).

## 2026-12-25 UTC | Sweep access approval

- The [access walk](../walks/summit-placements/access-walk.md) step 3 has the bank reviewer check the saved mandate against each claim and record a reason. It says “The TFE analyst cannot approve.” Every condition in that walk is an assumption for this demo.
- The [sweep access panel](src/components/members/SweepAccess.jsx) on a business record shows the board resolution, one article per named signer, and the saved decision with reviewer, time and reason. The [approval route](src/pages/api/staff/sweep-approval.js) acts with the reviewer's own core token. After every attempt the [data layer](src/lib/api.js) reads the file again, and the screen reports what that record shows.
- Only the bank reviewer seat has the new `sweep.approve` permission, for the approval and for reading the resolution through [the proxy](src/pages/api/core/%5B...path%5D.js). The bank BSA officer's core token could also do both, so the console is narrower than the core here. Confirm with Lorenzo.
- A business with no resolution shows nothing. A failed read says so. Pending claims also appear under Needs attention.
- Built, not yet verified live. Pending: `scripts/scenarios.sh --summit-access-staff` with SUMMIT_POST_PILOT_DEMO=1 on the demo.

## 2026-12-25 UTC | End-of-day sweep screen

- The [placement walk](../walks/summit-placements/walk.md) steps 3 and 4 have the bank run the sweep and staff reopen it to check all 24 amounts. The [Sweep panel](src/components/members/Sweep.jsx) shows the signed instruction, exclusions, latest run, each program bank and one total split into operating and sweep. Money in transit appears when it isn't zero.
- The [run route](src/pages/api/staff/sweep-run.js) needs the new `sweep.run` permission, held only by the bank reviewer seat, and so does reading `/accounts/{id}/sweep` through [the proxy](src/pages/api/core/%5B...path%5D.js). It sends the account, date and a new key for each submission. The core posts a date once.
- After every attempt the panel reads the record again and reports that. If the read fails, it hides the figures and offers only another read.
- The sweep read has no funding receipt. The panel lists the latest credited wires from the existing incoming wire read, and does not say which one funded the sweep.
- The access panel says Suspended when the account status is not open. After the core refuses a sweep because of a hold, it warns that access may be suspended too. Gap: `GET /accounts` returns only the status. A hold placed through `/resolution/freezes`, a lock or a restriction leaves that status open, so the page cannot see it on load. The core would have to return it.
- `GET /accounts/{id}/sweep-access` returns no claim date, though the core stores one, so none is shown.
- The authority item under Needs attention now points to signers on file when the record shows any.
- Built, not yet verified live. Pending: the signed-in [staff check](../walks/summit-placements/staff.cjs) through check.ts with SUMMIT_STAFF=1 on the demo.

## 2026-12-25 | Identity evidence, release and savings review

- The [opening queue](src/components/OpeningQueue.jsx) now opens the [identity evidence](src/components/IdentityEvidence.jsx) for an application: each required person, the check on file, why it cannot be relied on, and any release with the checks it named. The release form appears only when the core says this reviewer could release now.
- A later savings request shows its own hold, one TFE recommendation and one bank follow-up. The [business record](src/pages/members/%5Bid%5D.jsx) now says when a check was simulated or vouched for by the partner.
- Both bank seats can release, matching who can approve an opening today. Confirm with Lorenzo.
- Built, not yet verified live. The production build passed and guests get 401 on the new routes. No signed-in screen was opened.

## 2026-12-25: identity evidence after review (Claude Code)

- [Identity evidence](src/components/IdentityEvidence.jsx) now dates every check and list read and marks old ones. "Current" is gone. It names trusts and companies at 25% or more that lead to nobody, notes where the trace stops below 25%, warns when no owners are on file, and states the provisional limits.
- The [ownership panel](src/components/members/DiligenceParts.jsx) says when a trust at 25% or more has no trustee.
- Lint and the production build passed. No signed-in screen was opened, so this is not verified live.
## 2026-12-25 | Staff screens for a wire paid from swept money

- For step 7 of the [payments walk](../walks/summit-payments/walk.md), where the bank officer looks at DR-77. The walk is provisional and by another author. It was not run here.
- The [wire page](src/pages/wires/%5Bid%5D.jsx) has a [Funding sources](src/components/wires/FundingSources.jsx) panel: the operating part, each program bank, anything going back to operating, the total against the wire amount, and when the money was reserved, expires or was released. It says so when the amounts do not add up or the core has not confirmed the hold. The payee's sanctions result is now shown too.
- The [Sweep panel](src/components/members/Sweep.jsx) shows Reserved for wires and Available, and links each held placement to its wire. The [account page](src/pages/accounts/%5Bid%5D.jsx) shows the same two figures to the bank reviewer, and Suspended while a freeze is in place.
- `held` on an account is a yes or no from the core, not an amount. For an account with no sweep the page has no held figure, only the existing Available funds.
- The core reports a freeze only to a staff credential, so [the proxy](src/pages/api/core/%5B...path%5D.js) now reads accounts with the signed-in person's own token. This closes the gap noted in the end-of-day sweep entry above. Locks, restrictions and identity holds are still not reported.
- [Payment access](src/components/members/SweepAccess.jsx) shares one panel with sweep access and shows each claim's scope. Only the bank reviewer seat has the new `payment.approve` permission, as for sweep access, although the core would also let the bank BSA officer approve. Confirm with Lorenzo. Recording a payment resolution stays an API call, because it needs each signer's sign-in ID, which the console never sees.
- Checked on a local production build against demo v160, signed in as the bank reviewer and the TFE analyst, reads only: existing member, account and wire pages load, and the figures the demo does not return yet say Not reported. The payment access panel says its file could not be read, because that route does not exist there, so deploy the core before the console.
- The layout with a reservation was looked at only with handwritten values in a scratch copy. That is not evidence that it works. Pending: `scripts/scenarios.sh --summit-payments-staff` after the core is deployed.
