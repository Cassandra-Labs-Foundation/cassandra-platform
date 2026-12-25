Provisional

# Keep an invoice review private with or without a citation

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

## Declining after reading an invoice without citing it

Codex added this provisional case on 2026-12-25 UTC for F1 in the
independent review of 5ed3c65. The discrepancy and wording are test
choices. Assume the analyst can decline without citing an exhibit and
the reviewer still needs the original. Neither person's advice should
become public because of that choice.

1. On the same fresh account, hold a third Maple request for $90,000.
   The partner files a separate original for MP-1003 billing $89,000.
   Keep the $60,000 request without an invoice separate. Its own public
   advice is the pre-existing B1 question and cannot establish F1.
2. Read MP-1003 as the analyst. Choose decline, leave “No invoice cited”
   selected and describe the discrepancy. A different bank reviewer
   reopens the original in the company file and declines the order.
   Reopen as both staff members after reload. The owning partner can
   retrieve the original and both verbatim reasons, with the right
   writers and no false citation. Verify no payment. Even on failure,
   close this run's holds and reconcile $500,000 before guest checks.
3. Repeat the public checks above for the rejected order. Open its
   page as a demo viewer too. Show the correct public status while
   withholding the original, its details, both notes and the writers
   of this review. A passing result requires both MP-1002 and MP-1003.

## Run

From the repository root with the usual demo UI configuration, installed
Playwright and its Chromium, retain a private log from the signed-in walk.
Use a fresh log covering all three orders. The same completed log can
be reused for read-only checks while the holds remain on the feed.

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
