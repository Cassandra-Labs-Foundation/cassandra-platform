Provisional

# Regenerate the banking policies

Written on 2026-12-28 by the independent Codex walk author before implementation. No observed author session.

## Person and job

1. Who. Lorenzo asked about “policy generation” and “caller work” in the 2026-12-28 request. I assume a policy author prepares the catalogue for the banking team and existing callers keep using the same workflows.
2. Job. “Make the new API structure the source of truth for policy generation, then regenerate all the policies” (same request). I assume this covers a fresh policy as well as a repeatable migration of the entire existing catalogue.
3. Success. “make sure everything works end to end without adding specialized operations or caller work” (same request). I assume the original controls, clocks, approval requirements, evidence sources and requests must survive downstream processing.

## From request to review

1. An author receives an update to MP-01. Prepare the normal design notes. Look for the shared decision result, the verification source and the retained 31 writes.
2. Put a new verification requirement through the same path. A provider result must retain its verification context as the shared check result. Change the input and confirm the generated policy follows it.
3. Regenerate the complete catalogue, including the shared controls. Compare all obligations and deadlines, then repeat. Reopening the same inputs should return identical policies.
4. Extract controls from the saved policies and verify that the catalogue a reviewer receives carries the right result and context.
5. Check the pending application. A provider match cannot authorize activation. Require the original approval and deadline. Compare the available operations and inputs with the original workflow.
6. Try an incomplete draft, a truncated event, a mistyped field or selector, and activation with missing provider evidence or pending approval. Each must fail before the compiler writes any changes.
7. Change the shared check result name in a copy of the API, keeping the previous prompt cache and published vocabulary. Prepare the member prompt again and draft a new provider check. Both must use the updated name.
8. Snapshot demand and install a replacement draft using the original provider spelling. Compare it with the published text. Measure coverage and check the same source codes and citing controls in both snapshots, the saved catalogue and the gap report. The report must still flag `exception.approver_id` and must not describe a shared decision field as a missing caller input.
9. Try again with a delayed activation deadline and confirm the draft and published policy stay separate and unchanged.
10. After step 7, ask for the coverage report while the published vocabulary still has the previous name. It must stop, say the vocabulary is behind the spec and name the command that rebuilds it. Replace the previous name in the published policies by hand (no command does this yet), rebuild and ask again. The report and the catalogue must cite the same codes, from the same controls and policies, and the same gaps.

## Sources and assumptions

Expected results come from the [member policy](../../../compliance/policies/member/member.md), the [banking handoff](../../README.md), and the 2026-12-28 local start and action review. The migration method and these acceptance examples are inferred. See [notes](notes.md) and [scripted checks](../../verifier/flows/walks/policy_generation.py).

Changed on 2026-12-31. Step 8 compares a fixed fingerprint of every code any control cites. After 19 policies were redrafted that day, the catalogue cites 2,863 codes where it cited 2,933. 70 codes are no longer cited by any control, none was added, and the 28 gaps are the same. The fingerprint was set to the new list so the walk can pass. Nobody decided those 70 requirements should go. Lorenzo, 2026-12-31: "Let's accept them as gone for now, but write a note that we should review it later. I don't like this idea that the requirements are changing like this." The review is still owed. The codes and the controls that cited them are listed in [codes the redrafted policies no longer cite](../../policy-regeneration-dropped-codes.md).
