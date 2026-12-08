#!/usr/bin/env bash
# Run the TFE sponsor-bank scenarios (core/verifier/scenarios/) against the
# deployed core. They are evals, not regression tests: a failing step marks a
# gap between a written scenario and the core, and the step's message names it.
# This script never deploys; use scripts/flow.sh for that.
#
#   scripts/scenarios.sh                 every scenario
#   scripts/scenarios.sh -f "scenario 1" only matching scenarios / steps (no console walk)
#
# Credentials come from .env.local (DEMO_API_KEY, SUPABASE_URL,
# SUPABASE_SERVICE_ROLE_KEY), or from the file named by ENV_FILE.
set -euo pipefail
cd "$(dirname "$0")/.."

FILTER=""
while [ $# -gt 0 ]; do
  case "$1" in
    -f) FILTER="$2"; shift 2 ;;
    *) echo "unknown arg: $1" >&2; exit 2 ;;
  esac
done

set -a; source "${ENV_FILE:-.env.local}"; set +a
args=(--no-check --allow-net --allow-env --allow-read --allow-write=.cache/scenario-coverage)
[ -n "$FILTER" ] && args+=(--filter "$FILTER")
[ -z "$FILTER" ] && rm -rf .cache/scenario-coverage
mkdir -p .cache/scenario-coverage
status=0
NO_COLOR=1 deno test "${args[@]}" core/verifier/scenarios/ || status=$?
# Then the same steps as staff in the banking console (console_walk.cjs), when
# Playwright is available: PW=<path to the playwright package>, or ui/'s own.
# CONSOLE_URL picks the console (default: the Vercel deployment).
[ -z "${PW:-}" ] && [ -d ui/node_modules/playwright ] && PW="$PWD/ui/node_modules/playwright"
if [ -z "$FILTER" ] && [ -n "${PW:-}" ]; then
  PW="$PW" node core/verifier/scenarios/console_walk.cjs || status=$?
elif [ -z "$FILTER" ]; then
  rm -f .cache/scenario-coverage/console.json
  echo "console walk skipped: set PW to a playwright package path" >&2
fi
# The scenarios are evals: failing steps are expected. The report is the result.
PY="${PYTHON:-python3}"; [ -z "${PYTHON:-}" ] && [ -x .venv/bin/python3 ] && PY=.venv/bin/python3
"$PY" scripts/scenario_coverage.py
exit $status
