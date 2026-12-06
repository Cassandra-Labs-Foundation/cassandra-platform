#!/usr/bin/env bash
# One policy, policy document to proof, in one command. The requirements are
# read from <slug>.md, which CI regenerates from prompt.md; CI also reruns the
# compile then. Run this by hand to opt a policy in or to check one locally:
#   compile what the policy requires of a gate  ->  prove the declared rules
#   meet it  ->  run the proof's boundary cases through the real handler.
#
#   scripts/compile.sh bsa             # CI: Anthropic API, needs ANTHROPIC_API_KEY
#   scripts/compile.sh bsa --via cli   # a laptop: the signed-in `claude` tool
#
# Needs pyyaml and z3-solver (the repo-root .venv has both) and deno.
set -euo pipefail
cd "$(dirname "$0")/.."
slug="${1:?usage: scripts/compile.sh <policy-slug> [--via cli]}"; shift
python3 scripts/compile_requirements.py "$slug" "$@"
python3 scripts/gen_gate_rules.py
python3 scripts/check_gates.py
deno run --allow-read --allow-env --allow-net=esm.sh core/verifier/gates/gate_diff.ts
