# Banking API for policy generation

The `x-policy-api` section of [core-api.yaml](core-api.yaml) defines policy inputs, review roles, writer layouts and checks before acting. The HTTP routes and their request bodies still describe the existing transport. A review object is a view of one policy occurrence. Adding a policy does not create an endpoint, a form, a grant or an extra request.

## Author or regenerate a policy

In an EVENTS input cell write the source field, for example `verification.provider_result`. The [compiler](../scripts/policy_api.py) produces `policy_decision.check_result` `from verification`. You may also write this pair directly. Keep each selector attached to its own field. For example, `policy_resource.total` `from capital/rwa` and `policy_resource.total` `from capital/tier1` identify different amounts even in one cell. Unknown source fields stay direct and visible for vocabulary review. An invalid or missing selector on a shared field stops compilation.

Run from the repository root in an environment with PyYAML.

```sh
python3 scripts/parse_core_api.py
python3 scripts/regenerate_policy.py --all
python3 scripts/regenerate_policy.py --all --check
python3 scripts/extract_controls.py
python3 scripts/extract_vocab.py .
python3 scripts/check_vocab_drift.py --check
python3 core/verifier/flows/walks/policy_generation.py
```

For one existing document use `python3 scripts/regenerate_policy.py member --compile-only`. The offline compiler preserves authored prose, source requirements, dates, triggers and outcomes. It replaces derived input references and action notes. A fresh model draft uses the same compiler after the normal prompt and reference preparation. The [standard rebuild](../scripts/rebuild_artifacts.sh) checks current bindings and updates downstream artifacts.

The [inventory check](../scripts/policy_inventory.py) compares the draft with the published rules before saving. A new policy, control or row can use existing sources immediately. Dropping a published trigger, source or output requires a reviewed change to the obligation and its dependent bindings. The check cannot interpret free-text business requirements or prove that a new deadline is appropriate.

A rejected model draft is not installed. It is kept at `.cache/regen/<slug>.rejected.md`, and the log lists every published row it changed or dropped and what changed (inputs, produced codes, deadline wording, timer). The workflow uploads the kept draft. Run the same report on any draft with `python3 scripts/policy_inventory.py <slug> <draft.md>`. Deadline wording is compared with spacing normalised, because a timer cited mid-sentence leaves a stray space in the published text. What a draft's model is shown, and what it is not, is in the [redrafting proposal](policy-regeneration-proposal.md).

A draft is also refused for two faults outside its rows. A control heading must end with its `{#anchor}`, because the timing matrix and the dashboard link to it. And where the policy's `prompt.md` names a file under `compliance/policies/shared-controls/`, the draft's copy of that control must match the file's block, or the copy the policy already publishes, in everything but line breaks. The block is now placed in the drafting inputs under "Shared-control blocks for this policy", since the prompt tells the author to read a file the draft call never received. The existing-rows table also shows a trigger's status ("with status `approved`") where the published row carries one. `python3 scripts/policy_inventory.py <slug> <draft.md>` lists these faults after the row report. A draft is refused, too, when one of its controls stops citing a code that the published text of the same control cites, in a row or in prose, because a cited code is something the policy asks the API to provide. The drafting inputs list those codes per control under "Codes each control cites today, outside its EVENTS rows". To retire one on purpose, a person adds it to [policy-retired-codes.json](../policy-retired-codes.json) with the control and the reason; an agent proposes an entry and does not add it. Documents already published are not checked for shared-control drift in the rebuild; today privacy's SC-01 differs from the file in two places.

## Change the contract

- Change a shared field under `objects`. Its source map associates each selector with exactly one original field. Preserve origin and purpose when two amounts, decisions or parties have similar names. The seven review objects are Party, Resource, Event, Evidence, Decision, Obligation and Finding.
- Keep historical names under `source_aliases`. For example, both `record.class` and `record.retention_class` resolve to `record.record_class`. The selector preserves which spelling the existing caller supplies. Before removing or changing an existing binding, migrate documents back to their original source spelling with the old contract's `transport_markdown`. An unknown historical selector must stop regeneration.
- Each `writes` entry owns its existing layouts, fields, roles and edition requirement, or describes a lifecycle operation. A `producers` entry links an exact set of source inputs to existing layouts by policy, control and trigger. Chains and ledger entries describe ordered supporting work. They do not prove every input, request any additional submissions or authorize access. An unmatched row has no inferred producer.
- Each `stages` entry specifies the trigger, evidence, permitted preparation, protection and dependent act. The initial deadline and mandatory escalation continue. Evidence review alone grants no permission to act. MP-01 requires approved verification and eligibility. A pending provider match cannot activate a member. For PR-08 only a current, independently approved hold on that record can continue. Disposal remains blocked. These checks guide policy generation. Actual evidence freshness and action authorization remain responsibilities of the reviewing service.
- Use `prerequisites` on a stage for additional required source fields, output codes and trigger status. An incomplete table, missing stage, repeated match or loss of one of these prerequisites stops compilation.
- The rebuild runs [check_policy_api.py](../scripts/check_policy_api.py) after extraction. It fails when a `producers` row matches no policy row (same policy, control, trigger and exact input set), when a `stages` entry applies to no policy row, when a stage's `act` is an event its own control neither triggers on nor produces, when a layout is produced for no row, or when a layout field has an unknown type. The message says how far off the entry is. Role names and field names inside `writes` have nothing to be checked against, since those writers exist only in the local prototype. A misspelt one still passes.
- Regenerate and review both representations. The [design notes](../.skills/vocabulary/scripts/extract_vocabulary.py) read the source directly by default. In [controls.json](../controls.json), each event contains `policy_inputs`, `producers` and `action_gate`. The parallel `control_rules` preserve transport names for existing database controls. The generated `x-control-rules` mirror is downstream of policy extraction.

## Revise an existing obligation

The normal generator rejects a draft that loses an existing control, trigger, input set or output set. This comparison uses the last published `x-control-rules`. It protects against accidental loss during drafting. An approved revision starts in the authored policy instead.

1. Make the reviewed edits directly in the relevant EVENTS cells. Update affected `producers`, `stages` and field mappings in `x-policy-api` in the same change. Use original source spellings if a shared field is being renamed.
2. Run `python3 scripts/parse_core_api.py` and `python3 scripts/extract_controls.py`. Inspect the complete `controls.json` diff against the authorized revision, including source selectors, approvals, deadlines, affected jobs and every deleted rule. Resolve discrepancies before changing the baseline.
3. Run `python3 core/core-api-loop/migrate/author_control_rules.py` to derive the reviewed baseline from that catalogue. Verify the resulting `x-control-rules` diff. Never hand-edit the mirror or accept an unreviewed draft by restamping it.
4. Run the normal regeneration and rebuild above. If a changed document has a requirements sidecar, recompile its policy requirements through the existing approved workflow and verify its proofs. Review any affected compatibility walk against the new approved expectations.

## Reconciliation on 2026-12-28

The 29 documents contain 333 controls and 1,232 event rows. The 2,546 row-level input mentions use 1,306 historical names. Applying 27 aliases replaces those spellings with 14 names absent from the original set, leaving 1,293 normalized names. The 796 mapped names use 204 shared fields. The 497 direct names bring the total to 701 paths. Counting only paths loses selector distinctions and does not measure work saved.

There are 28 writers across 116 layouts, plus three lifecycle operations. The 440 distinct producer signatures cover 441 rows because two investment rules use the same inputs and writer. The 49 focused action checks permit limited preparation on 23 rows. Other rows retain their existing policy requirements.

The normal vocabulary drift check compares 25 enabled policies against the committed baseline. The same 23 omitted references and 493 registered names in provisional bullets appear before and after projection. The optional `check_vocab_refs.py --strict` check flags one or both issues in 22 of those policies. These free-text Assumptions & Gaps bullets sometimes explicitly identify confirmed codes. They do not determine controls or authorize actions. The compiler preserves their wording for review. The vocabulary checker evaluates the original evidence demand as well as shared paths so that a projection cannot hide missing backing.
