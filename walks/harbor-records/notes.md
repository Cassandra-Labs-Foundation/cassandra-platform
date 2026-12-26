# G16 scope and open decisions

[Q13](../../core/verifier/scenarios/DECISIONS.md) recommends export-only
access. The [evaluation assumption](../../core/verifier/scenarios/support.ts)
expects separate direct reads. Confirm with Lorenzo and RiverBank whether
the BSA officer and TFE investigator may see individual sections before
release, which fields and rails are permitted, and how to treat open or
linked activity outside the period. Until then this provisional walk tests
only case-bound, read-only inspection. The complete package must wait for
TFE review and release.

- [API check](check.ts) and [shared setup](records.ts) exercise a real
  demo business opening without identity adapter calls. This follows the
  [independent limits flow](../../core/verifier/scenarios/bright_limits.test.ts).
  A newly registered business with two owners, an analyst profile and bank
  approval is separate from the scored Harbor application. Use the existing
  scenario environment on the demo only. A second business supplies a
  mismatched filing. This is a same-instance check.
- [Staff setup](staff.ts) and [browser check](staff.cjs) use a fresh run
  with the isolated staff launcher and the four labeled Harbor logins.
  The filing originates with the API officer. The separate [filing
  walk](../harbor-request/walk.md) checks officer submission in the UI.
  The two authorized logins must independently locate the same saved case.
- The API must honor a one-row page size, produce two distinct records
  in each section and stop. Check each alert against its saved causing
  event. A matching word, dollar amount, empty array or case heading is
  insufficient. Keep the existing payment routes and ordinary permissions
  intact outside the exam context. Check separate instance isolation,
  equal timestamps, multi-account history, prior open activity and the
  lower date boundary separately before claiming comprehensive scope.
- Demo actions leave labeled financial history and pending audit receipts.
  Verify canceled reservations, closed alerts, unchanged posted balance,
  no pending ledger debits and revoked temporary credentials. Stop on
  unknown outcomes and reconcile by the printed run, account and order
  references. Never retry an uncertain submission or touch earlier claims.

Keep the [original 19 API and 8 console checks](../harbor-request/notes.md)
and all 106/52 positions. This supplement grants no points. API 9–11 and
console 3–4 still require Harbor's own approved account, payment and alert.
Referrals and support remain open at API 12–13 and console 5. A complaint
alone cannot establish all contacts and an alert escalation alone cannot
establish all referrals. No Win, identity, release, access-log, export or
timing credit follows. The nine-month-old transaction is still unresolved.
