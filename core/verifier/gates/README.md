# Gate rules: declared, compiled, proven, compared

A gate is a place where the core decides whether money moves. Its decisions
used to be typed by hand into the handler. They are now declared once, in
`x-gates` in [core/core-api.yaml](../../core-api.yaml), and everything else is
derived from that declaration or checked against it.

## Current state (2026-12-25 UTC)

The outbound rules below now share a fingerprint with the demo inbound
funding rules. [The inbound adapter](inbound_funding.ts) passes boundary
inputs directly to the [funding decision](../../supabase/functions/api/inbound.ts).
The [separate demo walk](../scenarios/bright_inbound.test.ts) checks real
source data, receipts, balances and alert handling. A name match or cumulative
excess is held. Missing screening or ineligible accounts cannot receive a
new credit. See [the scenario log](../scenarios/discussion-log.md) for limits.

## Historical state (2026-12-02)

- **One gate is declared:** `money_movement`, the gate every outbound rail goes
  through (`runGate` in
  [transfers.ts](../../supabase/functions/api/transfers.ts)).
- **Verified live on 2026-12-02** against the deployed core: gate evidence
  carries the rule-set fingerprint, read both from the table and through
  `GET /control-results`.
- **Not committed** as of this entry. The work is in the working tree on local
  main.
- **Owner:** Lorenzo.

## How it fits together

| Step | File | What it does |
|---|---|---|
| Declare | `x-gates` in `core/core-api.yaml` | limits, inputs, ordered rules (`when`, `effect`, the evidence ids it `records`) and properties |
| Require | `compliance/policies/<slug>/<slug>.requirements.json`, written by `scripts/compile_requirements.py` | what the policy document `<slug>.md` requires of the gate, each with the policy sentence it comes from, in the gate's vocabulary; plus what the policy asks that the gate cannot express. Compiled from the policy document, which is itself generated from `prompt.md` |
| Compile | `scripts/gen_gate_rules.py` | writes `core/supabase/functions/api/gate_rules.gen.ts` (the predicates the handler calls) and `core/gate-rules.json` (the rules as data, with their fingerprint) |
| Prove | `scripts/check_gates.py` | hands the rules to a solver; fails on a dead rule, a broken property, a policy requirement the rules do not meet, or a known gap that has closed; reports rules no policy asks for; derives which rules each requirement rests on; writes `proof.json` |
| Compare | `gate_diff.ts` + one adapter per gate (`money_movement.ts`) | runs every boundary case in `proof.json` through the real handler and fails on any difference |
| Stamp | the handler | writes `rule_set` (the fingerprint) on every `control_result` it creates |

All four generated or checked steps run in `scripts/rebuild_artifacts.sh`.

For one policy, `scripts/compile.sh <slug>` runs the whole chain in one command: compile the requirements, prove the rules meet them, run the boundary cases through the handler. Add `--via cli` on a machine with no API key; it sends the same instructions through the signed-in `claude` command-line tool.

The order is one-way: `prompt.md` (written by a person) → `<slug>.md` (regenerated in CI) → requirements → proof. When the regeneration job rewrites a policy that already has a requirements file, it recompiles that file and puts it in the same pull request. `doc-gate.yml` and the pre-push hook run `--validate`, so a policy whose requirements file is out of date goes red. Nothing yet checks that the policy says only what the prompt asked for: a sentence the policy's writer adds from its own knowledge becomes a requirement like any other.

## Changing a rule

1. Edit the rule, limit or property in `x-gates`.
2. Run `./scripts/rebuild_artifacts.sh` (needs `pyyaml` and `z3-solver`; the
   repo-root `.venv` has both).
3. If the order of rules or the kind of outcome changed, change the handler to
   match. `gate_diff.ts` stays red until it does.

A limit or a comparison needs no handler change: the handler calls the
generated predicate.

## What this does and does not establish

- **Proven:** every property marked `expect: holds` is true for every possible
  movement, not for sampled ones.
- **Known gaps:** properties marked `expect: fails` are false today and carry
  an `open_question`. Two are open for Patrick: a large movement that is
  refused leaves no alert, and a movement refused for funds can already have
  opened one.
- **Compared, hermetically:** `gate_diff.ts` uses the drill's in-memory
  database and a fixed ledger balance. It shows the handler's decisions match
  the rules. It is not a live run; the flows in `core/verifier/flows/` are.
- **Not established:** that the rules are the right rules. The policy text does
  not state the daily sending limit or the alert line for these checks, so the
  spec is where they are first written down. As of 2026-12-02 the BSA policy yields one
  requirement (a sanctions hold refuses the movement), which is proven. The
  three $10,000 alert checks, the daily sending limit and the funds check have
  no sentence behind them in the policy or in its prompt, and are reported as
  NO POLICY. Prompts are
  written by people only: an agent proposes wording, it never edits a
  `prompt.md`. What the proof
  cannot show is that the compiled requirement says what the policy sentence
  means: that step is a model reading, checked only by quoting its source.
- **Opaque inputs:** safe mode and freezes are single yes/no inputs here. Their
  own logic (`safeModeGate`, `freezeGate`) is not modelled.

## Files

- `proof.json`: generated. Verdicts and boundary cases.
- `gate_diff.ts`: the comparison runner.
- `money_movement.ts`: stages a case for the money movement gate.
- History of the idea: [docs/experiments/gate-solver/](../../../docs/experiments/gate-solver/README.md).
- Log: [core/discussion-log.md](../../discussion-log.md), entries dated 2026-12-02.
