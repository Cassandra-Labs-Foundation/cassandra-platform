Provisional

# Bright Labs sign-in before the bank opens the account

This supplements [step 4](walk.md). Quotations come from Nichol and Steff’s
2026-11-29 Built-out scenarios 3, scenario 1, as recorded in that walk.
There is no recording of enrollment or example of an approved access file.

**Who.** “Ana starts an account application for Bright Labs.” Ana needs to
bring Ben and Kate onto the application without sharing her own login.

**Job.** “Set up a sign-in with multi-factor authentication for each person.”
Ana brings the board’s instructions. She is the administrator, Ben the
approver and Kate the viewer. Each person signs in independently.

**Success.** “Turn on each person's access in the role from step 4.” That
instruction comes at opening in step 9. I assume each person can confirm
their assignment beforehand while access to accounts stays off.

1. With the application still incomplete, Ana signs in. Before assignment,
   even a successful second factor grants no session for Bright.
2. The submitting partner records each role once, with that person's own
   second factor. A password alone, a different person's sign-in, a staff
   credential or a person from another partner must fail. A viewer cannot
   give herself administration.
3. Ana, Ben and Kate each reopen their own session. Check the company,
   person and exact role against the original instructions. All three are
   pending. Each must be refused the account list the partner can request.
   The bank reopens the file and sees exactly the three assignments.
4. Kate closes her session. Neither the old session nor the same sign-in
   can restore it. Ana and Ben still see their own pending assignments.
   Close those sessions too. Leave the file awaiting independent verification
   and the bank's decision.

## Assumptions and limits

The [script](../../core/verifier/scenarios/bright_sessions.test.ts) tests the
partner API and real authentication. The partner's authority to bind users,
the pending state and the requirement for fresh authentication after
revocation are provisional. This check covers neither the client screens nor
proof that the person behind a login is the named founder. It does not submit
an account, verify identities, approve access, grant sharing or move money.
Keep the full opening, consent and post-approval checks in the main scenario.
