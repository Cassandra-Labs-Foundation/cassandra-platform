Provisional

# Schedule expired records while a legal matter remains open

Lorenzo asked to “keep iterating until everything passes end to end” (2026-12-24 release request). The [retention flow brief](../../core/verifier/flows/retention.test.ts) names “the credit union's records staff” and says “the sweep (operations) schedules what is eligible, skips a record still held by a surviving matter, and destroys NOTHING”. It requires readback from “core.record / core.legal_hold / core.record_hold / core.event”.

**Assumptions.** Operations runs the sweep for the staff member. Staff want to reconcile every scheduled record with stored audit evidence on the populated demo and retain the result for review. The case and follow-up are provisional. No staff interview or finished register was supplied.

1. Two records reach the end of their term. Two matters cover the same subject on the first record. The other subject is clear. As demo records staff, classify both under a new zero-year Schedule A class and place the two holds. Confirm the expiry dates and both active memberships. These are assumed test inputs for the brief.
2. Counsel releases the newer matter. Check the first membership remains active and a disposal request with approval and a certificate still fails. The surviving matter in the brief requires continued protection.
3. Have operations run one sweep against the populated register. Check that the request completes within the existing client deadline, the count matches the list and the result says whether the list was truncated. The first record must stay off the list. Expect the other on a complete list. A partial list leaves its inclusion open.
4. Reconcile the list against the saved records. For each scheduled ID, find both a scheduling event and a destruction log entry, including previously filed evidence on a repeat sweep. Confirm the record still exists without a disposal date. Confirm the held record has no scheduling event and remains held. These readbacks implement the brief and the assumed audit check.
5. Keep the result with the run evidence. Staff can now distinguish a pending disposal from a completed one. The separate certified disposal later in the scripted flow applies only to the test record after the last hold is released.

See [coverage and limitations](notes.md).
