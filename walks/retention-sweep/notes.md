# Coverage and limitations

Independent Codex walk author, 2026-12-25 UTC, baseline 7e3dafb. Run the [deployed retention flow](../../core/verifier/flows/retention.test.ts), including the two-matter case, with the demo credentials. The builder owns live verification. A timeout fails the walk even if an event arrives later. Preserve the first result and avoid replaying a timed-out request to claim success.

This is an API walk. The staff actor classifies test records and manages holds. The operations credential invokes the sweep. The checks read the database directly for evidence. They do not verify a console, actual counsel approval, staff filing or what happens to physical records.

The zero-year term, order of release, audit reconciliation and staff handoff are assumptions based on the existing scenario and release brief. The audit check requires both disposal.scheduled and destruction_log.entry.created for each returned ID in the register. A prior sweep may already have scheduled an ID. Existing evidence counts for that ID because repeating the sweep is idempotent. The unheld fixture has a unique ID and no earlier history. The checks cover the returned list and the two fixtures. They do not independently enumerate every eligible record in the institution or establish coverage beyond a truncated list.
