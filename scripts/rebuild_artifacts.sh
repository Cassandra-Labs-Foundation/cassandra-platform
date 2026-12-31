#!/usr/bin/env bash
# The ONE ordered rebuild of everything derived from the spec and the policies.
# CLAUDE.md documents this script and .github/workflows/extract-artifacts.yml
# runs it — the dependency order lives here and nowhere else, because order is
# exactly what breaks silently when maintained in two places by hand.
set -euo pipefail
cd "$(dirname "$0")/.."

python3 scripts/parse_core_api.py              # -> core-vocabulary.json
python3 scripts/regenerate_policy.py --all --check  # GATE: reviewed documents use the current policy API
python3 scripts/check_money_codes.py           # GATE: money allowlists == spec x-money
python3 scripts/extract_controls.py            # -> controls.json
python3 scripts/check_control_collisions.py    # GATE: one policy per bare control id (OQ-11)
python3 scripts/check_demand_parity.py         # GATE: the coverage report (control_oracle.py) and controls.json cite the same codes and gaps
python3 scripts/check_demand_parity.py --self-test  # GATE: the gate above still catches a read that skips the policy API translation
python3 scripts/check_policy_api.py            # GATE: every x-policy-api producers row, action check and layout is tied to a policy row in controls.json
python3 scripts/check_policy_api.py --self-test  # GATE: the gate above still catches a dead row, a dead check, a wrong act, an unused layout and a wrong type
# Re-stamp the spec's compliance annotations from the fresh catalogue (pure
# functions of controls.json; --resync clears only generated descriptions).
python3 core/core-api-loop/migrate/author_control_rules.py
python3 core/core-api-loop/migrate/derive_bound_controls.py
python3 core/core-api-loop/migrate/author_descriptions.py --resync
python3 scripts/build_control_vocabulary.py    # -> control-vocabulary.json
python3 scripts/extract_vocab.py .             # -> extracted-vocab.json
# Downstream derivations rebuild in the same run — crosswalk.json embeds
# controls.json's generated_at, and the staleness gates fail on any
# half-rebuilt state.
python3 scripts/build_crosswalk.py             # -> crosswalk.json + CROSSWALK.md
# Each endpoint is stamped with the events its handler emits (x-emits), so the
# spec itself says which endpoint a control depends on. Reads the emitted-events
# inventory build_crosswalk.py has just guarded.
python3 scripts/gen_endpoint_events.py         # -> x-emits on each operation in core/core-api.yaml
# Each write endpoint's request shape is read from its handler, then held to
# what the live flow tests actually send.
python3 scripts/gen_request_shapes.py          # -> requestBody on each write operation in core/core-api.yaml
python3 scripts/check_request_shapes.py --check  # GATE: every field a flow sends is in the shape (ratchet; exceptions in request-shape-ignored.json)
# The same for what each endpoint returns: read from the handler, held to what
# the live flow tests read from the response.
python3 scripts/gen_response_shapes.py         # -> success responses on each operation in core/core-api.yaml
python3 scripts/check_response_shapes.py --check  # GATE: every field a flow reads is in the shape (ratchet; exceptions in response-shape-ignored.json)
python3 scripts/build_dashboard.py             # -> ui/public/compliance-manifest.json
python3 core/verifier/generator/enumerate.py   # -> core/verifier/targets.json + worklist.md
python3 scripts/gen_proposed_surface.py        # -> docs/proposed-surface.md (reads targets.json)
deno run --allow-all core/supabase/functions/drill/run.ts  # -> drill.json + docs/drill.md
python3 scripts/gen_routes.py                  # -> api/routes.gen.ts
python3 scripts/gen_architecture_checklist.py  # -> core-api-loop/prepare/architecture-spec.json (from the decisions document's requires blocks)
python3 scripts/check_spec_architecture.py --check  # GATE: spec meets the architecture decisions; no new operation without shapes (ratchet)
python3 scripts/check_spec_architecture.py --self-test  # GATE: the gate above still catches shapeless, empty-shaped and demoted endpoints
# Decisions and access, proven rather than sampled. The gate rules are compiled
# from x-gates into the code the handler runs; the solver proves their declared
# properties for every possible movement and emits boundary cases; the diff
# runs those cases through the real handler. Access is the same pattern over
# x-audience / x-actors. Needs z3-solver (pip install z3-solver).
python3 scripts/gen_gate_rules.py              # -> api/gate_rules.gen.ts + core/gate-rules.json
# What each policy requires of a gate is compiled from its policy document
# into <slug>.requirements.json (scripts/compile.sh, a model call; CI redoes
# it when the policy is regenerated). Here it is only validated: every
# requirement quotes the policy, uses the gate's vocabulary and was compiled
# from the policy as it is now.
python3 scripts/compile_requirements.py --validate   # GATE: compiled requirements are current and well-formed
python3 scripts/check_gates.py                 # GATE: rule properties and policy requirements proven -> core/verifier/gates/proof.json
deno run --allow-read --allow-env --allow-net=esm.sh core/verifier/gates/gate_diff.ts    # GATE: handler == rules
python3 scripts/check_access.py                # GATE: who reaches what, proven -> core/verifier/access/access.json
deno run --allow-read --allow-env --allow-net=esm.sh core/verifier/access/access_diff.ts # GATE: internal routes refuse partners
python3 scripts/gen_ui_contract.py             # -> ui allowlist + types
# Documentation runs last: STATE.md is derived from everything above, and the
# claims gate holds hand-written prose to the same standard as the artifacts.
python3 scripts/gen_architecture.py            # -> docs/architecture/system.json (the explorer's inventory)
python3 scripts/gen_state.py                   # -> STATE.md (the live numbers)
python3 scripts/check_doc_claims.py            # GATE: docs may not lie about paths/numbers
