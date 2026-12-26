#!/usr/bin/env bash
# Run the TFE sponsor-bank scenarios (core/verifier/scenarios/) against the
# deployed core. They are evals, not regression tests: a failing step marks a
# gap between a written scenario and the core, and the step's message names it.
# This script never deploys; use scripts/flow.sh for that.
#
#   scripts/scenarios.sh                 every scenario
#   scripts/scenarios.sh -f "scenario 1" only matching scenarios / steps (no console walk)
#
#   SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh -f "scenario 3"  original Summit API positions only
#   SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-acceptance-staff  inspect the original Summit run
#   SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-access  limited existing signers on demo only
#   SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-access-staff  bank signs in to review each claim
#   SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-placements  fund, sign and place one demo sweep
#   SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-placements-staff  bank signs in to run that sweep
#   SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-payments  separate payment grants, then reserve and withdraw DR-77
#   SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-payments-undo  the bank stops DR-77 during a freeze, before and after its release started
#   SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-payments-staff  bank signs in to see where DR-77's money comes from
#   scripts/scenarios.sh --harbor-bundle-staff  signed-in source checks on both retained incomplete filings
#   scripts/scenarios.sh --harbor-full-inspection-staff  isolated duty checks on an existing pending filing
#   scripts/scenarios.sh --harbor-bundle  inspect both retained incomplete filings without new payments
#   scripts/scenarios.sh --harbor-full-inspection  inspect the original incomplete Harbor case only
#   scripts/scenarios.sh --harbor-review-staff  isolated signed-in request, review and delivery only
#   scripts/scenarios.sh --harbor-review  independent demo exam review and delivery only
#   scripts/scenarios.sh --harbor-contacts-staff  isolated signed-in analyst referrals and exam history only
#   scripts/scenarios.sh --harbor-contacts   independent demo support and referral records only
#   scripts/scenarios.sh --harbor-records-staff  isolated signed-in exam wires and alerts only
#   scripts/scenarios.sh --harbor-records    independent demo request-scoped records only
#   scripts/scenarios.sh --harbor-request-staff  isolated signed-in Harbor request only
#   scripts/scenarios.sh --harbor-request    independent demo BSA request only
#   scripts/scenarios.sh --bright-inbound-staff  isolated signed-in demo receipt review only
#   scripts/scenarios.sh --bright-wire-invoice  isolated signed-in demo invoice review only
#   scripts/scenarios.sh --bright-wire-staff  isolated signed-in demo wire review only
#   scripts/scenarios.sh --bright-callback  independent missing-contact walk only
#   scripts/scenarios.sh --bright-limits  independent demo wire limits only
#   scripts/scenarios.sh --bright-pending-sharing  independent pending instruction walk only
#   scripts/scenarios.sh --bright-cash-view  refusals around Oak's cash view before the account opens
#   scripts/scenarios.sh --bright-inbound  independent demo inbound funding walk only
#   scripts/scenarios.sh --bright-sessions  independent demo login and revocation walk only
#   scripts/scenarios.sh --bright-recommendation  independent staff review and refusal walk only
#   scripts/scenarios.sh --bright-privacy  independent electronic delivery consent walk only
#   scripts/scenarios.sh --bright-agreement independent disclosure and signing walk only
#
# Credentials come from .env.local (DEMO_API_KEY, SUPABASE_URL,
# SUPABASE_SERVICE_ROLE_KEY), or from the file named by ENV_FILE.
set -euo pipefail
cd "$(dirname "$0")/.."

FILTER=""
FOCUSED=""
while [ $# -gt 0 ]; do
  case "$1" in
    --summit-acceptance-staff) FOCUSED=summit_acceptance_staff; shift ;;
    --summit-access) FOCUSED=summit_access; shift ;;
    --summit-access-staff) FOCUSED=summit_access_staff; shift ;;
    --summit-placements) FOCUSED=summit_placements; shift ;;
    --summit-placements-staff) FOCUSED=summit_placements_staff; shift ;;
    --summit-payments) FOCUSED=summit_payments; shift ;;
    --summit-payments-undo) FOCUSED=summit_payments_undo; shift ;;
    --summit-payments-staff) FOCUSED=summit_payments_staff; shift ;;
    --harbor-bundle-staff) FOCUSED=harbor_bundle_staff; shift ;;
    --harbor-full-inspection-staff) FOCUSED=harbor_full_inspection_staff; shift ;;
    --harbor-bundle) FOCUSED=harbor_bundle; shift ;;
    --harbor-full-inspection) FOCUSED=harbor_full_inspection; shift ;;
    --harbor-review-staff) FOCUSED=harbor_review_staff; shift ;;
    --harbor-review) FOCUSED=harbor_review; shift ;;
    --harbor-contacts-staff) FOCUSED=harbor_contacts_staff; shift ;;
    --harbor-contacts) FOCUSED=harbor_contacts; shift ;;
    --harbor-records-staff) FOCUSED=harbor_records_staff; shift ;;
    --harbor-records) FOCUSED=harbor_records; shift ;;
    --harbor-request-staff) FOCUSED=harbor_request_staff; shift ;;
    --harbor-request) FOCUSED=harbor_request; shift ;;
    --bright-inbound-staff) FOCUSED=bright_inbound_staff; shift ;;
    --bright-wire-invoice) FOCUSED=bright_wire_invoice; shift ;;
    --bright-wire-staff) FOCUSED=bright_wire_staff; shift ;;
    --bright-callback) FOCUSED=bright_callback; shift ;;
    --bright-limits) FOCUSED=bright_limits; shift ;;
    --bright-pending-sharing) FOCUSED=bright_pending_sharing; shift ;;
    --bright-cash-view) FOCUSED=bright_cash_view; shift ;;
    --bright-inbound) FOCUSED=bright_inbound; shift ;;
    --bright-sessions) FOCUSED=bright_sessions; shift ;;
    --bright-recommendation) FOCUSED=bright_recommendation; shift ;;
    --bright-privacy) FOCUSED=bright_privacy; shift ;;
    --bright-agreement) FOCUSED=bright_agreement; shift ;;
    -f) FILTER="$2"; shift 2 ;;
    *) echo "unknown arg: $1" >&2; exit 2 ;;
  esac
done

set -a; source "${ENV_FILE:-.env.local}"; set +a
if [[ "$FOCUSED" == summit_acceptance_staff ]]; then
  exec node scripts/bright-wire-staff.mjs "$FOCUSED"
fi
if [[ "$FOCUSED" == summit_access || "$FOCUSED" == summit_access_staff || "$FOCUSED" == summit_placements || "$FOCUSED" == summit_placements_staff || "$FOCUSED" == summit_payments || "$FOCUSED" == summit_payments_undo || "$FOCUSED" == summit_payments_staff ]]; then
  [[ "${SUMMIT_POST_PILOT_DEMO:-}" == 1 ]] || { echo "Summit requires SUMMIT_POST_PILOT_DEMO=1" >&2; exit 2; }
fi
if [[ "$FOCUSED" == harbor_full_inspection || "$FOCUSED" == harbor_bundle_staff || "$FOCUSED" == harbor_bundle ]]; then
  export CONTRACT_SINGLE_SEND=1
  facts=${HARBOR_FACTS:-.cache/harbor-acceptance-api/scored/s4.json}
  [[ -f "$facts" ]] || { echo "Missing Harbor scenario 4 receipt" >&2; exit 2; }
  if [[ "$FOCUSED" == harbor_bundle || "$FOCUSED" == harbor_bundle_staff ]]; then
    records=${HARBOR_RECORDS:-.cache/harbor-records-api/green/run.log}
    [[ -f "$records" ]] || { echo "Missing Harbor G16 receipts" >&2; exit 2; }
    if [[ "$FOCUSED" == harbor_bundle_staff ]]; then
      export HARBOR_FACTS="$facts" HARBOR_RECORDS="$records"
      exec node scripts/bright-wire-staff.mjs "$FOCUSED"
    fi
    exec deno test --no-check --allow-net=jynsipdvrgqdkeqrlzcv.supabase.co,jynsipdvrgqdkeqrlzcv.functions.supabase.co --allow-env --allow-read="$facts,$records" walks/harbor-bundle/check.ts
  fi
  exec deno test --no-check --allow-net=jynsipdvrgqdkeqrlzcv.supabase.co,jynsipdvrgqdkeqrlzcv.functions.supabase.co --allow-env --allow-read="$facts" walks/harbor-full-inspection/check.ts
fi
if [[ "$FOCUSED" == harbor_records || "$FOCUSED" == harbor_contacts || "$FOCUSED" == harbor_review ]]; then
  export CONTRACT_SINGLE_SEND=1
  exec deno test --no-check --allow-net=jynsipdvrgqdkeqrlzcv.supabase.co,jynsipdvrgqdkeqrlzcv.functions.supabase.co --allow-env --allow-read "walks/${FOCUSED/_/-}/check.ts"
fi
if [[ "$FOCUSED" == harbor_request ]]; then
  exec deno test --no-check --allow-net --allow-env --allow-read walks/harbor-request/check.ts
fi
if [[ "$FOCUSED" == harbor_full_inspection_staff || "$FOCUSED" == harbor_review_staff || "$FOCUSED" == harbor_contacts_staff || "$FOCUSED" == harbor_records_staff || "$FOCUSED" == harbor_request_staff || "$FOCUSED" == bright_wire_staff || "$FOCUSED" == bright_inbound_staff || "$FOCUSED" == bright_wire_invoice ]]; then
  exec node scripts/bright-wire-staff.mjs "$FOCUSED"
fi
args=(--no-check --allow-net --allow-env --allow-read --allow-write=.cache/scenario-coverage)
# The temporary users sign in with the project's public key. If the demo
# operator already has the CLI configured, select only that key in memory.
if [[ -n "$FOCUSED" || -z "$FILTER" || "$FILTER" == *"scenario 1"* || "$FILTER" == *"scenario 3"* || "$FILTER" == *Summit* || "$FILTER" == *Bright* ]]; then
  if [[ -z "${SUPABASE_ANON_KEY:-}" && "${SUPABASE_URL:-}" == https://jynsipdvrgqdkeqrlzcv.supabase.co ]] &&
     [[ -n "${SUPABASE_ACCESS_TOKEN:-}" ]] && command -v supabase >/dev/null; then
    SUPABASE_ANON_KEY=$(supabase projects api-keys --project-ref jynsipdvrgqdkeqrlzcv -o json |
      python3 -c 'import json,sys; print(next(v["api_key"] for v in json.load(sys.stdin) if v["name"] == "anon"))')
    export SUPABASE_ANON_KEY
  fi
fi
if [[ -n "$FOCUSED" ]]; then
  : "${SUPABASE_ANON_KEY:?Missing demo public key}" "${SUPABASE_SERVICE_ROLE_KEY:?Missing demo service key}" "${DEMO_API_KEY:?Missing core credential}"
  if [[ "$FOCUSED" == summit_access || "$FOCUSED" == summit_access_staff || "$FOCUSED" == summit_placements || "$FOCUSED" == summit_placements_staff || "$FOCUSED" == summit_payments || "$FOCUSED" == summit_payments_undo || "$FOCUSED" == summit_payments_staff ]]; then
    export CONTRACT_SINGLE_SEND=1
    unset SUMMIT_STAFF SUPABASE_ACCESS_TOKEN
    if [[ "$FOCUSED" == *_staff ]]; then
      exec node scripts/bright-wire-staff.mjs "$FOCUSED"
    fi
    walks=(walks/summit-placements/access.ts)
    [[ "$FOCUSED" != summit_placements ]] || walks=(walks/summit-placements/check.ts)
    [[ "$FOCUSED" != summit_payments ]] || walks=(walks/summit-payments/access.ts walks/summit-payments/check.ts)
    [[ "$FOCUSED" != summit_payments_undo ]] || walks=(walks/summit-payments/undo.ts)
    exec deno test --no-check --allow-net=jynsipdvrgqdkeqrlzcv.supabase.co,jynsipdvrgqdkeqrlzcv.functions.supabase.co --allow-env --allow-read "${walks[@]}"
  fi
  focused_tests=("core/verifier/scenarios/$FOCUSED.test.ts")
  if [[ "$FOCUSED" == bright_inbound ]]; then
    focused_tests+=(core/verifier/scenarios/bright_inbound_returns.test.ts)
  fi
  exec deno test "${args[@]}" "${focused_tests[@]}"
fi
# Keep filtered Summit evidence separate from the shared generated reports.
if [[ "$FILTER" == "scenario 3" ]]; then
  : "${SUPABASE_URL:?Missing demo URL}" "${SUPABASE_SERVICE_ROLE_KEY:?Missing demo service key}" "${DEMO_API_KEY:?Missing core credential}"
  export NO_COLOR=1 CONTRACT_SINGLE_SEND=1
  unset SUPABASE_ACCESS_TOKEN SUMMIT_STAFF
  exec deno test --no-check --allow-net=jynsipdvrgqdkeqrlzcv.supabase.co,jynsipdvrgqdkeqrlzcv.functions.supabase.co \
    --allow-env --allow-read --allow-write=.cache/scenario-coverage core/verifier/scenarios/s3_sweep.test.ts
fi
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
