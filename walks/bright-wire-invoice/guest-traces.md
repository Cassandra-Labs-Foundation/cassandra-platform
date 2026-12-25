Provisional

# Keep MP-1002 private after filing a decision

Supplement to [the invoice walk](walk.md), written by Codex invoice_review
on 2026-12-25 UTC after observing the guest trace on the demo. No client
recording or real invoice was available. The quoted steps come from
Nichol and Steff's scenario 1 through [the wire walk](../bright-wires/walk.md).

**Who.** “A TFE analyst reviews the invoice, the purpose and the payment
history with Maple Parts.” (14) Assume the bank reviewer must also reopen
the original, while someone browsing the public demo must not see the
private file or its associated staff advice.

**Job.** “The bank's reviewer approves the wire as an exception to the
limit.” (15) Follow the separate $120,000 production order already filed in
the invoice walk. Assume the decision and recommendation survive cleanup,
including cancellation of the unpaid reservation.

**Success.** “Hold the wire for a second approver.” (11) The original walk
checks this before cleanup. This supplement assumes the following privacy
and filing requirements. Confirm the public evidence policy with Lorenzo
and RiverBank.

1. After the reservation is canceled, sign in separately as the analyst
   and bank reviewer. Reopen the order and expand the cited invoice.
   Each should find the same full text, original citation, authors, exact
   reasons and limit exception after reloading. Neither issues a payment.
2. As a demo viewer, open the company's history and the instruction's
   history. Check the event feed too. The exhibit reference, digest,
   filename, text and associated staff reasons must stay private. A
   public event must not identify the writers of that review. The hold
   remains observable. Repeat without any credentials on the demo API.
3. As the same viewer, check the exhibit directly, by company and by
   instruction. No copy should be accessible. The public wire should
   not disclose the citation or private advice.

4. With the shared demo credential, read the sending account's wire list
   and then the original instruction directly from the demo API. Assume
   both can still show the same canceled order while withholding the
   citation, digest, text, file name, both reasons and writer references.
   The script uses the server-side demo key from `ui/.env.local` for
   these two requests. No staff session accompanies them.

## Run

From the repository root with the usual demo UI configuration, installed
Playwright and its Chromium, retain a private log from the signed-in walk.
Use the same log for repeated read-only checks of this filing.

```sh
umask 077
mkdir -p .cache
runlog=$(mktemp .cache/invoice-run.XXXXXX)
scripts/scenarios.sh --bright-wire-invoice >"$runlog" 2>&1 &&
  node walks/bright-wire-invoice/guest-traces.mjs "$runlog"
```

Set `ENV_FILE` for the demo API setup and `PW` for an external Playwright
installation as in [the staff launcher](../../scripts/bright-wire-staff.mjs).
The supplement starts its own guest-enabled production build on localhost.
Use `GUEST_TRACE_PORT` to override its checkout-specific port. It never
submits another wire, changes a decision or replays a claim. It reads
only the newest page of the selected public event codes. Use a fresh
invoice walk if the hold has aged off that page. It does not test hosted
access, delivery to an external system or file authenticity.
