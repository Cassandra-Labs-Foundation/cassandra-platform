# Checks and limits

Independent provisional walk by Codex wire_walk, 2026-12-25 UTC, against the contract and regression at 6ead2e8. No live run by the walk author.

## Existing scripted checks

Use the [accepted return flow](../../core/verifier/flows/wires.test.ts#L503) unchanged on the deployed demo with labeled partner and operations credentials. After diagnosing the original failures, run `scripts/flow.sh --no-deploy -f 'wires: completed wire'` on a fresh case. The flow checks the member balance, invalid transitions, saved reason, required entries and events, and the replay headers for both requests. Also run `scripts/flow.sh --no-deploy -f 'wires: return request REJECTED'` for the [separate refusal case](../../core/verifier/flows/wires.test.ts#L577). The $1,500 stays sent, leaving $48,500, both reasons and no reversal entry.

## Additional evidence needed

- The flow does not establish the clearing precondition. Record activity from another demo wire using the same clearing account and its signed balance before acceptance. Reproduce the incident condition with a negative balance large enough that the outbound payment leaves it negative. Keep unrelated activity intact. A run with a funded clearing account alone leaves this regression unverified.
- Match settled ledger movements by original wire and return references, account IDs, amount and direction. Include linked child records when identifying the posted movement. Check pending debits, complete event and bookkeeping counts, and the settled balance again after replay. A shared account’s total balance can change for unrelated reasons. A lookup of one expected event ID cannot exclude a second posting.
- The [incident record](../../core/verifier/scenarios/README.md#post-push-fail-at-6ead2e8-2026-12-25-utc) reports two pending claims and a negative clearing balance. That observation alone does not establish the cause. Preserve both originals. Trace the upstream outcome and reconcile each claim before any recovery attempt. If a posting is uncertain, stop and investigate. A fresh passing case does not settle either original claim.
- The case assumes an accepted decision as input. It grants no overdraft authority and verifies no external Fedwire settlement, bank decision authenticity, staff screen, concurrent duplicate handling or Bright payment authority. No scenario credit. Keep identifiers and evidence private.
