# Scenario tests aligned with the product, 2026-12-25

Scenario 1 (Bright Labs) and scenario 4 (Harbor) were written before the identity release, client role activation, payee callback and exam release existed. This lists every check that changed, by an author who built none of the product. **None of the changed checks has ever run.** They were type-checked, linted and registered offline only.

Positions, labels, order and gap numbers are the same as before: Bright 50 core and 28 console, Harbor 19 core and 8 console. Numbers below are positions in that order. "Stricter" means it asks for everything it asked before and more.

## Bright Labs, core ([s1](../core/verifier/scenarios/s1_founder_account_opening.test.ts))

| Check | Before | Now | Why | Effect |
|---|---|---|---|---|
| 24. The bank's approval is on the record | Approved straight away | Approval without a release is refused. Everyone is checked again after the last role is filed, each through the unchanged `requireProvider`. Out-of-date checks, a missing person, the analyst, compliance, the partner and Ana are all refused a release. The bank releases on the four current results, the account is still closed, then the bank approves | The product needs a release per application, and a later role makes a check out of date | Stricter. With no provider it now reads blocked, not gap |
| 25. The account is open | Open, with four active roles | Also needs the release, and each client role switched on by this approval, for this account, on the same login | Opening activates the roles | Stricter |
| 29. The $38,000 wire goes to the second approver | Ana prepares | The partner, Ben and Kate are refused first. The wire names Ana as preparer and administrator. Blocked when the account is not open | Only the administrator may prepare | Stricter |
| 32. A beneficiary callback is recorded | Attached the reference in `BRIGHT_CALLBACK_REFERENCE` | Also refuses a reference nobody filed and refuses the partner, the bank and Ben as filers. The call must already be on file, and the number verified before it. With no reference, or evidence that says it was not real, it is blocked and says why. The test never files a contact or a call | Operations file both, and a contact filed by the test would replace the person's | Stricter |
| 33. Self-approval is refused | Kate, the analyst and the partner got 403 or 404 | Exactly 403, and the analyst and partner are told a personal approval is required | The API gives a stated reason | Stricter |
| 34. Ben approves the $38,000 and Ana sends | Ben approves, Ana confirms | Blocked without an attached call. Ana cannot send before Ben approves. After it, the partner, Ben and Kate cannot send. Both people and the approver role are on the record | Personal wire authority | Stricter. Without a call it reads blocked, not error |
| 35. The $120,000 wire is held | Held | Also names Ana as preparer | Same | Stricter |
| 37. Client approvals cannot send it while held | Ben's early approval could answer 200 or 409 | Must be refused with `review_required` | The bank decides first | Stricter |
| 42. Ben approves and Ana sends the $120,000 | As 34 | As 34. No second call: Maple must have been confirmed and paid by this business. Blocked until it has been | The product's rule for a known payee, provisional under Q8 | Stricter on people, equal on the callback |

Unchanged on purpose: `requireProvider`, the first checks in steps 2 to 4, and the cash-view and permission checks (13 to 15, 43, 46 to 49), whose product is not built.

## Bright Labs, console ([console walk](../core/verifier/scenarios/console_walk.cjs))

| Check | Before | Now | Why | Effect |
|---|---|---|---|---|
| Step 8, application in the bank's queue | After release, only the text of both requests was compared | After release, savings must show its hold for signed savings terms with no approval control, and checking must show open with no identity warning | Checking's approval does not cover savings | Stricter |
| Step 9, the bank approves from the console | Would have tried to approve savings once checking opened | Verifies the savings hold and then fails, saying signed savings terms cannot be recorded. If approval is ever offered without signed savings terms, it fails for that. The original approval checks remain for when the terms exist | The terms do not exist, so a pass would be false | Stricter |
| Step 9, an anonymous browser cannot act | Five staff routes, two reads | Also the identity release, savings recommendation, savings follow-up and identity review | New staff routes | Stricter |
| Step 11, the wire waited for a second approver | Both names somewhere on the page | Also Ana as administrator and Ben as approver, each with a time, in the client approval panel | The page now says who did what | Stricter |
| Steps 14-15, the wire's record | Same | Same addition | Same | Stricter |

## Harbor, core ([s4](../core/verifier/scenarios/s4_exam_record_request.test.ts))

One delivery now serves checks 4, 15, 16, 18 and 19: inspect, private source copy, full-record check, review, release, download. An incomplete file must be refused review, release and download, and then these checks are blocked, naming what is missing.

| Check | Before | Now | Why | Effect |
|---|---|---|---|---|
| 4. An export can be logged with purpose and requester | Read a `record.bulk_export.completed` event | Reads the release entry in the exam access log: purpose, requester, releaser and exact file. The old event must be absent | The built release writes the access log, not that event. The old route writes the event and exports nothing | Different source, same obligation, stricter |
| 10 to 13. Payments, alerts, referrals, support | Read at their own positions | Same reads and assertions, taken just before a release if there is one | These reads close when the request stops being pending | Equal |
| 15. One bundled export with every section | An `export` field on the request | The downloaded file itself, byte for byte against its digest, with nothing reported missing | The request returns no file, and the bank downloads it | Stricter |
| 16. The export log names purpose and requester | Same event as 4 | One entry each for inspection, source copy, review, release and download, with the right person, purpose, requester and file | Same as 4 | Different source, stricter |
| 17. The bank's request is on TFE's log | Read once, must be pending | Read at filing, when it must be pending, and again here, when the filing must be unchanged | Check 4 may have released it by now | Equal, plus the second read |
| 18. A release step with a completeness check | Sent `completeness_checked: true` | Review and release each name the inspected file and digest. A tick box, an altered digest, other seats and an early release are refused. The bank receives exactly the reviewed bytes | The built API | Stricter |
| 19. Requested and fulfilled times | Two times | Also the release time and the elapsed time | The API gives them | Stricter |

Check 14 (Win history) is unchanged and open. Lorenzo asked for Win to stay disabled.

## Harbor, console

| Check | Before | Now | Why | Effect |
|---|---|---|---|---|
| Steps 1 and 2, alert, support and request queue (4 to 6) | Read the API run's request | The same until that request has been released. After that, the bank's BSA officer files a second full request here and these checks read it | A released request no longer shows its history | Equal |
| Step 3, staff run the export (7) | An ordinary TFE analyst saw an export control and link | TFE compliance inspects the file, reads the source copy, checks its digest and sections, and marks it complete. The analyst must be refused | The product gives this duty to compliance | Different person, stricter |
| Step 4, TFE releases to the bank (8) | A release control, then a visible download link | Compliance releases the reviewed file. The officer who asked sees the times and downloads the same bytes. The bank reviewer is refused | Only the requesting officer can download | Stricter |

Checks 7 and 8 stay blocked until the API run has really delivered a full file. [queue.cjs](harbor-request/queue.cjs) and [staff.cjs](harbor-acceptance/staff.cjs) take an optional count of earlier requests. Other walks do not pass it and behave as before.

## Where the product falls short

1. **No full exam request can ever be released.** The core reports Win history as unavailable and older activity as unchecked on every full file ([source](../core/supabase/migrations/20261225210000_exam_payment_scope.sql)). Turning Win on would not be enough.
2. **No identity provider is chosen**, so checks are simulated and no Bright account can open. Nothing after step 9 can be measured.
3. **Signed savings terms cannot be recorded**, so no savings request filed after checking can be approved.
4. **The cash view and Ana's permission to Oak are not built** (steps 5, 17, 17b and 5b).
5. A callback rests on the operator's word. The core stores the evidence and cannot prove a call took place.
6. A contact is matched by payee name across the partner's businesses. A newer contact for the same name replaces the older one.
7. Client sessions last 15 minutes and cannot be renewed. A slow full run could outlive Ana's.
8. A full export leaves no event on the client's own record, only an entry in the private exam access log.

## What a run needs

- **Bright steps 2 to 4 and 9 onward:** a chosen provider with its adapter and a test key, giving real results for Bright Labs, Ana, Ben and Kate. If it is not called `alloy` or `middesk`, change the names in the test.
- **Bright steps 11b, 12, 15b and the end state:** a real call, before each run. A person verifies Maple Parts Co.'s number and files it with `POST /beneficiary-contacts`. They then make the call and file it with `POST /beneficiary-contacts/{id}/calls`, giving routing number 021000021, account number 4401229911 and what was said. Last, they set `BRIGHT_CALLBACK_REFERENCE` to that reference. One call serves one run. Nobody may file another Maple Parts contact in between.
- **Bright console step 9:** a way to record signed savings terms.
- **Bright steps 5, 17, 17b and 5b:** the cash view and permission.
- **Harbor step 0 and its dependents:** a real provider result for Harbor.
- **Harbor steps 1, 3, 4 and 5, and console steps 3 and 4:** Win history and a real check of older activity. Win stays off, so these stay open.
