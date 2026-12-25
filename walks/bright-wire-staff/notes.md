# Assumptions and outstanding work

- Confirm [Q1](../../core/verifier/scenarios/DECISIONS.md) with the bank.
  The case supplies the per-wire figure. As in the [limit supplement](../bright-limits/notes.md),
  assume the same daily ceiling, outstanding reservations count toward it,
  and a per-wire breach takes precedence. Run within one UTC day.
  The extra cent, $12,000, $60,000 and written reasons are test choices.
- No staff demonstration, timing baseline or source invoice was available.
  Seeing a purpose and invoice reference cannot verify the document or
  payment history. Separate seats establish different credentials only.
  The full case still requires identity and company verification, client
  authority, screening, callback, notice, real approvals and reconciliation.
- Use only the isolated local console backed by the authorized demo,
  the existing labeled staff logins and a freshly approved independent
  business. No grants to the scored application, contact, payment
  confirmation, external movement or claim of settlement. On failure,
  the test can close leftover holds by decline through staff APIs. These
  cleanup decisions cannot satisfy the signed-in checks.
- Run the Deno file explicitly with the scenario environment, permissions
  for network, environment, reads and running node, CONSOLE_URL set to the
  loopback build and PW pointing to Playwright if outside ui/node_modules.
  The first expected failure on the old console is the $120,000 queue
  reason. Preserve private run logs outside Git.
