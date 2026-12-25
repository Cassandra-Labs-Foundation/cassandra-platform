Provisional

# Reconcile an accepted return of a completed outbound wire

Lorenzo’s 2026-12-24 request was to “keep iterating until everything passes end to end.” The [partner API](../../core/core-api.yaml#L11957) describes the job as “request the return of a completed wire” and “settle the pending return claim”. The [2026-12-25 demo incident](../../core/verifier/scenarios/README.md#post-push-fail-at-6ead2e8-2026-12-25-utc) left two separate members at $48,000 after errors accepting a $2,000 return on each account.

**Assumptions.** A partner operations specialist handles one member’s claim, records the decision received and files the evidence. No interview or external settlement advice was supplied. The amounts come from the incident. The role’s handoff, the separate reconciliation below and the expectation that unrelated demo clearing activity must leave this member’s refund intact are provisional. The [wire behavior record](../../core/verifier/flows/ledger/wires.md#L29) covers requests, decisions, replay and reversal evidence.

1. A member reports suspected fraud on a $2,000 payment to Acme Corp. Find the completed payment and original debit. For a fresh demo case, open a $50,000 checking account, prepare the payment as the partner, obtain separate operations approval and confirm as the partner. Record the original wire reference and verify $48,000 remains. Retain the completion entry and event.
2. Before filing, try an acceptance with no pending claim. Expect a conflict. An empty reason must also fail and leave the wire completed. File “beneficiary fraud claim” from the [demo case](../../core/verifier/flows/wires.test.ts#L529). Repeat the request and verify a replay of the pending claim with its reason intact. An unknown decision must leave it pending. No refund is due at this stage.
3. Record acceptance for that claim while the same demo clearing account carries unrelated wire activity. Expect a successful response and a saved `returned` wire with the original reason. The member should now see $50,000. Reconcile one $2,000 debit to clearing and one corresponding credit to the original member for the return. The original outbound transfer must remain on file.
4. The same acceptance arrives again. Verify a successful replay, then reread the settled account and both sides of the transfer. There must still be $50,000, no residual hold, one completion and one return. Each needs its own $2,000 bookkeeping entry and event. The return event must explain the claim.
5. File the original and compensating references, reason, decision, balance and replay evidence together in the private run record. Keep the case open for investigation if any of them disagree. Reconcile each previously pending case separately before reporting recovery.

See [script, incident precautions and independent readback](notes.md).
