# TFE scenarios: step-by-step analysis and the decisions they need

Written 2026-12-08 from the live run in [COVERAGE.md](COVERAGE.md): 107 checks against the deployed demo core, 52 pass (7 only through a stand-in), 55 stop on a named gap, 0 blocked, 0 errors. Gap numbers (G1…) are the ledger in [README.md](README.md).

**Corrected 2026-12-25.** The step tables below describe the 2026-12-08 run and are kept as history. Much of what they call missing is now built. The dated status lines under Q2, Q3, Q6, Q8, Q13 and Q14 say what changed, and the [alignment](../../../walks/scenario-alignment.md) says how the tests follow it. The changed checks have never run.

Each decision below is Lorenzo's (or the bank's). Building something did not settle its decision: the tests and the product follow the assumption written there until Lorenzo or the bank confirms it. Where I have a recommendation it is marked, with the reason.

## How to read the coverage

- A **check** is one thing a story step asks for. "Store the formation document and link it to the file" is two checks. A step that does half of what it asks scores half.
- **pass** means the core did it in this run. **gap** means a check failed and names the ledger entry that explains why. **blocked** means an earlier result it needed did not exist, so it was not measured (none in this run). **error** means something that should already work broke, or the test is wrong (none in this run).
- **stand-in** passes succeeded only because the test substituted something the story does not say, for example a TFE analyst token playing Ben. They are counted as passes but listed separately so they cannot hide a gap.
- Each failing check records the route it called and whether that route is built (in the spec's `paths:`), designed but not built (`x-proposed-paths:`), or a name the test made up (not in the spec). That split is in COVERAGE.md's "By gap" table.
- Run it again with `scripts/scenarios.sh`; the report is rebuilt from that run.

Two test faults were found and fixed while building this, both of which had produced false passes:
1. "The TFE analyst cannot open the account" passed with a 409, but only because the account was already open. It now counts only a refusal for lack of authority on an account that is still waiting, so today it is a G3 gap.
2. "Access ends when the permission is removed" passed with a 401, but the revoke had failed. The core revokes a permission token the moment it is used outside its scope, and an earlier check had done exactly that. Each check that tries something out of scope now uses a fresh permission.

## Scenario 1: Bright Labs (50 checks: 29 pass, 4 of them stand-ins; 21 gaps)

| Step | What the story asks | Today | Gap | Decision |
|---|---|---|---|---|
| 1 | A restricted business type (a money services business) is refused before the application starts | Accepted | G12 | Q11 |
| 2 | KYB, OFAC and the time of the check are kept | **Works** | | |
| 2b | The certificate of incorporation is stored and linked | No document store | G7 | Q6 |
| 3 | Owners 55% and 35% recorded, verified, screened | **Works** | | |
| 3b | Ana recorded as control person | No roles | G4 | Q3 |
| 4 | Ana administrator, Ben approver, Kate viewer; the board resolution kept | No client users or roles; no documents | G4, G7 | Q3, Q6 |
| 5 | Ana grants Oak a cash-view permission; who, what, when kept | Scope and time **work**; the person who granted it is not kept | G11 | Q10 |
| 6 | Expected activity and a LOW rating, with reasons | The rating **works**; expected activity and reasons are not stored | G10 | Q9 |
| 7 | E-sign consent and agreement delivery, with times | **Works** (both). G15 is closed by the existing delivery route | | |
| 8 | The application waits for the bank; the TFE analyst cannot open it | Opens immediately, so the analyst's authority cannot be tested | G3 | Q2 |
| 9 | A bank reviewer, a different person, approves | No approval step; the account is simply open | G3 | Q2 |
| 10 | $500k and $250k arrive by wire, are screened, credited | No inbound wire (the test funds the account at opening instead) | G8 | Q7 |
| 11 | $38k, under Bright Labs' $50k per-wire limit, goes to a second approver | Held for review by the fixed $25k daily limit; released through the exception to keep measuring | G1 | Q1 |
| 11b | A callback to the number on file confirms the new payee | Not recorded | G9 | Q8 |
| 11c | Ana cannot approve her own wire | **Works** | | Q3 (see note) |
| 12 | Ben approves and it is sent | **Works**, with an analyst token playing Ben | stand-in | Q3 |
| 13–15b | $120k over the limit: held, Ana told, analyst recommends, bank approves the exception, then two approvers send it | **Works** end to end (built and deployed 2026-12-08) | | |
| 17 | Kate sees only the cash view; cannot pay or read outside it | **Works** | | Q15 |
| 17b | Each view is logged | Not logged | G11 | Q10 |
| 5b | Ana removes the permission; access ends at once | No revoke route; access continues | G11 | Q10 |
| end | Balances and wires add up, nothing left open | **Works** | | |

Note on 11c: "Ana cannot approve her own wire" passes because the core refuses approval from the token that prepared it. Ana and Ben would use the same company token today, so real dual control between two people at Bright Labs depends on Q3.

## Scenario 2: Cedar Health, layered ownership (23 checks: 10 pass, 1 stand-in; 13 gaps)

| Step | What the story asks | Today | Gap | Decision |
|---|---|---|---|---|
| 1 | Four direct holders recorded; the account cannot open while Hill's owners are unknown | Holders **work**; the account opens anyway | G5, G3 | Q2, Q4 |
| 2 | Hill verified; the trust's 27% and Ridge's 18% computed | Verification and Hill's owners **work**; indirect shares are not computed | G5 | Q4 |
| 3 | John verified, screened, recorded as trustee | Screening **works**; no trustee role | G4 | Q3, Q4 |
| 4 | Sam's 10% direct plus 18% through Ridge = 28% | Not added | G5 | Q4 |
| 5 | The reason the trace stops at Lake Fund (15%) is recorded | Not recorded | G5 | Q4 |
| 6 | The chart adds to 100%, each line links to a document, Maria certifies | The direct holdings add up; no documents or certification | G7 | Q6 |
| 7 | Layered ownership starts EDD; the analyst cannot approve | No category for it (opened as `pep` to measure the rest); the analyst **is refused** | G6 | Q5 |
| 8 | The bank's BSA officer approves; rating and reasons recorded; account opens after approval | Officer approval and rating **work**; reasons not stored; no bank approval of the account | G10, G3 | Q2, Q9 |
| end | Three beneficial owners and a control person on record | Not derivable | G5, G4 | Q3, Q4 |

## Scenario 3: Summit Bio sweep (15 checks: 5 pass, 2 stand-ins; 10 gaps)

Framework v0.6 keeps the sweep out of the pilot, so its 9 sweep gaps (G13) are expected. Only steps 6 and 7 are pilot features: the $1.2M wire is held instead of refused, but by the fixed $25k limit, not by anything Summit Bio-specific (G1, Q1). Two approvers then send it. The monthly statement works; per-bank interest lines do not exist.

## Scenario 4: Harbor Analytics record request (19 checks: 8 pass; 11 gaps)

This was "setup only" before because the test asked for one export route that does not exist, so nothing after the fixture could be measured. It now checks each section of the record separately, read with the bank's own token, to show how much already exists:

| Section | Today with the bank's token | Gap |
|---|---|---|
| Client file: entity record | **Works** | |
| Client file: identity checks | **Works** | |
| The account | **Works** | |
| Account decisions (who approved opening it) | Nothing to show: there is no approval (G3) | G3 |
| A payment, read by its id | **Works** | |
| Every payment of this client | No list by client | G16 |
| Alerts | The alert exists in the database; no route lets the bank read it | G16 |
| Referrals, support contacts | No route | G16 |
| Win logs | Not in the core (Win is off in the pilot) | G14 |
| One bundled export | None | G14 |
| The request logged (who, why, when) | The nearest route, `POST /members/{id}/records/export`, **logs** purpose and requester, but it exports nothing | G14 for the bank's request itself |
| Release by TFE after a completeness check; time to fulfil | None | G14 |

## Decisions

**Q1. Per-client payment limits (G1).** Bright Labs' story gives a $50k per-wire limit; the core has one $25k daily limit for every client.
- Who sets a client's limits (the bank at approval, or TFE within bank-set bands)?
- Per wire, per day, or both?
- Do they come from the risk rating and the account's age (PAY-3, PAY-7), and if so what is the table?
- *Recommendation:* the bank approves a default table by risk tier, which TFE applies at account opening, and an exception changes one client's numbers. That keeps every limit traceable to a bank decision.

**Q2. Who opens an account (G3).** When this was written, `POST /accounts` opened immediately.
- *Status 2026-12-25:* built as recommended. An application waits, and the bank first releases the identity hold on current provider results, then opens the account. Any owner or role filed after a check makes that check out of date. No identity provider is connected, by decision (Lorenzo, 2026-12-25; Persona is the intended one, Middesk was never selected), so Bright Labs cannot open yet. Provisional: either bank seat may release the hold. A savings request filed after checking needs its own signed savings terms, which nothing can record.
- Does every pilot account wait for a bank reviewer, or only some (by risk tier or ownership complexity)?
- Is opening refused until beneficial ownership is complete (scenario 2 step 1)?
- *Recommendation:* every pilot account waits for the bank, and opening is refused while ownership is incomplete. The pilot volume is small, and it gives the bank the approval record scenario 4 asks for.

**Q3. Client users and roles (G4).** This was the largest design choice: when it was written, the core had no notion of individual people at a client, and Ana, Ben and Kate would all have acted through the same company token.
- *Status 2026-12-25:* (a) is built. Each person signs in with MFA, the bank's opening activates the roles, only the administrator prepares and sends a wire, only the approver approves, and the viewer can do neither. It has not run end to end.
- (a) The core stores each client's users and roles (administrator, approver, viewer, control person, trustee). The TFE app says which user is acting on each call, and the core checks the role and the two-person rule against that user.
- (b) The TFE app owns users and roles entirely, and the core only records whatever name the app passes.
- *Recommendation: (a).* Dual control and "who approved" are compliance evidence. If the core only records a name the app passes, it cannot prove two different people approved. `/entities/{id}/roles` is already designed (in `x-proposed-paths`).

**Q4. How ownership is counted (G5).**
- Is the effective share multiplied through each layer, with one person's direct and indirect shares added (Sam: 10% + 18% = 28%)?
- Does a trust at 25% or more make its trustee a beneficial owner?
- How deep is the trace, and does it stop when no one further down can reach 25% (Lake Fund at 15%), with the reason recorded?
- Which version of the story do we build to: the written 7-party story, or the simpler one Lorenzo asked for around 2026-11-23 (one company, one direct and one indirect owner)? The tests follow the written story.
- *Recommendation:* multiply through each layer, add a person's shares together, make the trustee the owner for a trust, and stop at a branch that cannot reach 25%, recording why. Keep the written story: it exercises every one of those rules, while the simpler story exercises only the first.

**Q5. An EDD category for layered ownership (G6).** Add a layered-ownership category that only the bank's BSA officer can sign off, or route these cases under an existing category? *Recommendation:* add it. Filing them under `pep` would mislabel the evidence.

**Q6. Documents (G7).** When this was written, `/documents` was not built. It now stores the formation document, board resolution, signed agreement, invoice and ownership certification (status 2026-12-25). The questions stay open.
- Which document types are in the pilot?
- Is a document linked to the entity, to a single owner line, or to both?
- Who certifies, and what does the certification record?

**Q7. Inbound wires (G8).** For the pilot, is it enough to simulate receiving a wire, as long as the sender screening and the comparison with expected activity are real? Or does it need the real rail? *Recommendation:* simulate the receipt, but run the real screening on it. Today the test works around this by depositing the round when the account opens.

**Q8. The payee callback (G9).** Who calls the number on file: TFE operations or the client? Which wires need it (every new or changed beneficiary, or only above an amount)? Does it hold the wire until it is recorded?
- *Status 2026-12-25:* built on provisional answers. TFE operations verify the payee's number, call it and file both. A first wire to a new or changed payee waits for that call. A payee the same business already confirmed and paid needs no new one, and one call supports one wire. The core keeps the operator's evidence but cannot prove a call took place.

**Q9. Expected activity (G10).** Which fields are stored? For example: monthly amount in and out, number of payments, countries, and kinds of counterparty. Are the rating's reasons free text or picked from a list?

**Q10. Investor sharing in the pilot (G11).** v0.6 keeps investor sharing off in the pilot, yet scenario 1 steps 5, 5b, 17 and 17b test it.
- Is it in the pilot? If not, mark those steps post-pilot as with the sweep.
- If it is in: record who granted it, add a client revoke, and log each view.

*Built 2026-12-25, not deployed:* the personal cash view, demo only. [The rules it chose](../../../walks/bright-cash-view/notes.md) need confirming, and step 5 of scenario 1 asks for the grant before Ana can be active.

*Order question, open for Lorenzo and RiverBank (2026-12-25).* The test keeps the written order: Ana grants at step 5, the bank opens the account and activates her at step 9. The source file says the scenario records Ana's permission at the start, and it also says nobody gets access before the account opens. Step 8 checks the second half: Kate sees nothing while the application waits. The product refuses any grant before step 9, so checks 5, 17, 17b and 5b cannot pass as built. Moving the grant after step 9 would hide that. Choose one:
- the core files Ana's permission before opening and it takes effect when the bank activates her and Kate, which is what the source describes, or
- RiverBank agrees that the permission is given after opening, and then the step moves.

**Q11. Eligibility (G12).** Who supplies the restricted business types (the bank)? Is a match a hard refusal, or a referral to review?

**Q12. Sweep (G13).** Confirm it stays post-pilot. Nothing is to be built now; the tests stay as the acceptance test for later.
- *Added 2026-12-25:* which placements come back first? The source leaves it to the agreement ("first in last out or equivalent share"). The core returns the last placed first, and the terms Dan signs do not say so. The returns check stays blocked until they do.

**Q13. The bank's record request (G14, G16).** This decides the shape of scenario 4.
- *Status 2026-12-25:* built for the demo close to the recommendation. TFE compliance inspects, reviews and releases one file, and only the bank officer who asked can download it. While a request is pending that officer can also list the client's wires, alerts, referrals and support contacts. No full request can be released yet, because every full file reports Win history as unavailable and older activity as unchecked. Lorenzo asked for Win to stay disabled and those checks to stay open.
- *Access:* does the bank seat read client records directly at any time (that needs the G16 list routes), or only through an export TFE releases after a completeness check, as the story says? If export-only, G16 is not needed.
- *Contents:* which sections are in the pilot export? Win logs cannot be included while Win is off.
- *Window:* the story asks for 90 days, but its flagged transaction is nine months old. Does the export cover activity in the window only, or also every alert or case still open, or connected to activity in the window, whatever its date?
- *Form and timing:* one file or a set of files, and what fulfilment time is promised?
- *Recommendation:* export-only through TFE's release, which is what the story describes and keeps TFE the gate. Include anything still open, or connected to activity in the window, whatever its date, so a nine-month-old alert is not silently left out.

**Q14. Stand-ins to retire.** *Status 2026-12-25:* scenario 1 no longer uses any of these. Its checks stay blocked instead. On 2026-12-08 these passed only through a substitution, and each goes away with its decision: an analyst token plays Ben or Lily (Q3); the round is deposited when the account opens (Q7); the $38k wire is released through a limit exception (Q1); the EDD file is opened as `pep` (Q5).

**Q15. A scope violation revokes the permission at once (found in this run).** If Kate's view token is ever used outside its scope, the core revokes it immediately (privacy.ts). That is safe, but it means one mistake by the investor's software cuts off its access with no warning to Ana. Keep it, or refuse the call and alert instead? *Recommendation:* keep it for the pilot, but tell the client when it happens.

*Built 2026-12-25, not deployed:* a personal cash view is not ended by a refused request. App-held connections keep the behavior above.

**Q16. How old may a check be when an account opens?** The build uses 90 days for identity and business checks and 7 days for reading the sanctions list. Both are provisional, and the bank has to confirm them. No policy gives an age for a check relied on before opening. The nearest rules, for clients already open, are in [the BSA policy](../../../compliance/policies/bsa/bsa.md): refresh every 12 to 36 months by risk (BSA-04), and re-screen within one business day of a new list (BSA-05). The second is stricter than 7 days.

**Q17. Are owning companies and trusts screened?** Today the business and every person behind it are screened by name. A company or trust in between is not screened itself, whatever its share. At 25% or more it must lead to a person, or a trustee for a trust. Below 25% the trace may stop there, with the reason kept on the release.
