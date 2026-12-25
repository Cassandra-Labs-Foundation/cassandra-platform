# What this pending case can establish

The provisional behavior rests on the builder’s assumptions. The source describes approving a limited view and later removing it. It does not settle whether an applicant may file or withdraw an instruction before independent clearance. Treat the demo record as a proposed choice. Neither a login nor a proposed role proves legal identity, signing authority or permission to disclose. The pilot and all non-demo use remain off. Q10 and Q15 are unresolved in the [full walk’s notes](../bright-sharing/notes.md).

## Scope and evidence

- The supplemental Deno flow belongs beside the Bright client helper in `core/verifier/scenarios/`. Run it separately with the same demo configuration as the Bright sessions flow. It changes no scenario score. An ignored run or a missing credential is unverified.
- A fourth temporary sign-in represents an administrator at another company. This tests whether the bank enforces the company boundary even for someone with the same proposed role as Ana. The bank actor checks the pending application. The evidence reader inspects the actual permission and event records. No staff console behavior is established.
- The script assumes one instruction per submission, no issued credential, an inactive state called `pending`, a grant event naming Ana and a separate `connection.consent.revoked` event naming her. It treats calling withdrawal again and replaying the old submission as retries, never as new consent. The field names, HTTP statuses and event labels are provisional mechanics. Preserve the refusal, attribution, timing and saved-state checks if the interface differs.
- Every refusal is checked for an error response and for financial or permission fields in the body. The pending checking application supplies an actual ID for a denied wire preparation. No instruction is sent to a payments rail. The bank’s evidence must show no account opened and no successful cash read tied to this permission. Re-reading unchanged grant and withdrawal evidence after unauthorized actions and retries tests what these clients can change. It cannot prove database-wide immutability or inspect every possible disclosure channel.
- Test data follows the suite’s additive policy. End client sessions, remove temporary Auth users and revoke minted test credentials. Preserve the labelled application and historical records. If a failed run unexpectedly issued an API credential, teardown revokes the token linked to that run’s new company record. This cleanup occurs after assertions and cannot turn a failed check into a pass.

## Evidence still needed

1. Obtain real independent identity and screening results for Bright and the people, verified roles and signer authority, confirmation of Kate’s affiliation with Oak, the bank’s decision and the opened account. This test requests none of those results and supplies no substitutes.
2. On the authorized demo only, carry a previously withdrawn instruction through that real approval. Confirm that it does not activate. The pending case proves only the state through withdrawal and retries. Kate was always denied, so it cannot show that working access was cut off.
3. Separately complete the full [sharing walk](../bright-sharing/walk.md) with an approved account, funded balances and a fresh permission. Inspect the permitted numbers, distinct audit entries for successful opens, refusal of real account and payment details and live payment approval, then withdrawal mid-session. Verify any change of scope separately. Demonstrate staff retrieval, other channels and disabled environments independently.

The independent writer used the supplied brief, the two cited walks and project harness mechanics at `35a87e8`. Only offline Deno type checking with cached imports and lint were performed. The new flow has not run on the demo. No claim is made about deployed behavior.

## Demo implementation on 2026-12-25 UTC

The preceding assumptions and execution status describe the independent author's brief. The builder used a dedicated application route, `/privacy/sharing-proposals`. The accepted party identifier is exactly `oak_ventures`. Only one administrator and one viewer may be nominated when filing. Ana can retrieve her own receipt by ID. The receipt always reports `access_enabled` as false. Withdrawal is final for this business. The demo has no amendment, replacement or activation operation.

Read back `core.sharing_proposal` and both dated events, `connection.sharing.proposed` and `connection.sharing.revoked`. Attribution is stored as `proposed_by` and `revoked_by`. No `connection.consent.granted` event should exist for this instruction. Also check that neither company has a generic connection. The [supplemental script](../../core/verifier/scenarios/bright_pending_sharing.test.ts) tests refusals on both paths, concurrent retries, Ana’s own receipt, the public trace and the revoked session. It does not award any of the scored checks.
