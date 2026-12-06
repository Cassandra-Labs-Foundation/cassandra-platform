#!/usr/bin/env python3
"""Fail the build when the spec stops meeting the architecture decisions, with a
shrink-only baseline for what it does not meet yet.

The requirements are core/core-api-loop/prepare/architecture-spec.json (a
checklist written from architecture-decisions.md, each line tagged with its
decision) plus two rules applied by code: every stateful resource has its REST
and action endpoints, and every operation under `paths:` describes its shapes
(a request body for writes, a response schema). The checker is
core/core-api-loop/prepare/architecture_oracle.py; this script only holds its
output to a baseline, so there is one implementation of the check.

Two lists are held:

  gap      a requirement the spec does not meet (today almost all are
           operations with no shapes)
  planned  a required endpoint that is declared under x-proposed-paths:
           designed, not built

A finding that is not in architecture-baseline.json fails the build. So a new
operation cannot land without shapes, a built endpoint cannot quietly become a
proposed one, and neither list can grow. Fixes are banked with --update.
Shrink it, never grow it by hand.

  python3 scripts/check_spec_architecture.py            # report
  python3 scripts/check_spec_architecture.py --check    # exit 1 on NEW findings
  python3 scripts/check_spec_architecture.py --update   # bank fixes (refuses to add)
  python3 scripts/check_spec_architecture.py --self-test  # prove the gate still catches what it should

--self-test breaks a temporary copy of the real spec in each way the gate exists to catch and
fails unless each break is reported as new. It runs with the build, so an edit to the checker
that stops it catching something fails the build too.
"""
import argparse
import collections
import copy
import json
import pathlib
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PREPARE = ROOT / "core" / "core-api-loop" / "prepare"
sys.path.insert(0, str(PREPARE))
import yaml  # noqa: E402
import architecture_oracle as oracle  # noqa: E402

SPEC = ROOT / "core" / "core-api.yaml"
MIGRATION = ROOT / "vocab-migration.json"
BASELINE = ROOT / "architecture-baseline.json"


def findings(spec: pathlib.Path = SPEC) -> list[str]:
    checklist = json.loads((PREPARE / "architecture-spec.json").read_text())
    vocab = oracle.parse_vocab(str(spec), str(MIGRATION))
    doc = yaml.safe_load(spec.read_text())
    result = oracle.evaluate(vocab, checklist, doc)
    out = [f"gap {g['category']}: {g['element']}" for g in result["gaps"]]
    out += [f"planned endpoint: {g['element']}" for g in result["planned"]]
    return sorted(set(out))


def kinds(items) -> dict:
    return dict(collections.Counter(f.split(":", 1)[0] for f in items))


REF_BODY = {"required": True, "content": {"application/json": {"schema": {
    "$ref": "#/components/schemas/Account"}}}}
REF_RESP = {"200": {"description": "ok", "content": {"application/json": {"schema": {
    "$ref": "#/components/schemas/Account"}}}}}
EMPTY_BODY = {"content": {"application/json": {"schema": {"type": "object"}}}}
EMPTY_RESP = {"200": {"description": "ok", "content": {"application/json": {"schema": {"type": "object"}}}}}
ERROR_ONLY = {"400": {"description": "bad", "content": {"application/json": {"schema": {
    "$ref": "#/components/schemas/Error"}}}}}


def _new_op(doc, body, responses):
    op = {"x-handler": "selftest.op", "responses": responses}
    if body is not None:
        op["requestBody"] = body
    doc["paths"]["/zz-selftest/thing"] = {"post": op}


def _demote(doc):
    doc.setdefault("x-proposed-paths", {})["/entities"] = {"get": doc["paths"]["/entities"].pop("get")}


def _drop_state(doc):
    doc["x-state-machines"]["Account"].remove("frozen")
    doc["components"]["schemas"]["Account"]["x-states"].remove("frozen")


# (name, how to break the spec, the finding that must appear; None = nothing new may appear)
CASES = [
    ("unchanged spec", lambda d: None, None),
    ("new endpoint with real shapes", lambda d: _new_op(d, REF_BODY, REF_RESP), None),
    ("new endpoint with no shapes", lambda d: _new_op(d, None, {"200": {"description": "ok"}}),
     "gap contract: POST /zz-selftest/thing"),
    ("new endpoint with empty shapes", lambda d: _new_op(d, EMPTY_BODY, EMPTY_RESP),
     "gap contract: POST /zz-selftest/thing"),
    ("new endpoint whose only shaped response is an error", lambda d: _new_op(d, REF_BODY, ERROR_ONLY),
     "gap contract: POST /zz-selftest/thing"),
    ("required endpoint moved to proposed", _demote, "planned endpoint: GET /entities"),
    ("required state removed", _drop_state, "gap state_machine: Account"),
]


def self_test() -> int:
    baseline = set(json.loads(BASELINE.read_text())["findings"])
    original = yaml.safe_load(SPEC.read_text())
    failed = 0
    with tempfile.TemporaryDirectory() as tmp:
        for name, breaker, expect in CASES:
            doc = copy.deepcopy(original)
            breaker(doc)
            path = pathlib.Path(tmp) / "spec.yaml"
            path.write_text(yaml.safe_dump(doc, sort_keys=False))
            new = [f for f in findings(path) if f not in baseline]
            ok = (new == []) if expect is None else (expect in new)
            failed += not ok
            print(f"  {'ok  ' if ok else 'FAIL'} {name}: "
                  f"{'nothing new' if not new else ', '.join(new)}")
    print(f"gate self-test: {len(CASES) - failed}/{len(CASES)} cases behave as required")
    return 1 if failed else 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--update", action="store_true")
    ap.add_argument("--init", action="store_true",
                    help="write the first baseline; refuses when one exists")
    ap.add_argument("--self-test", action="store_true")
    args = ap.parse_args()
    if args.self_test:
        return self_test()

    current = findings()
    if args.init:
        if BASELINE.exists():
            print(f"{BASELINE.name} exists; use --update to bank fixes")
            return 1
        BASELINE.write_text(json.dumps({"findings": current}, indent=1) + "\n")
        print(f"baseline written: {len(current)} findings {kinds(current)}")
        return 0

    baseline = set(json.loads(BASELINE.read_text())["findings"])
    new = [f for f in current if f not in baseline]
    fixed = sorted(baseline - set(current))
    print(f"spec vs architecture: {len(current)} findings {kinds(current)} "
          f"(baseline {len(baseline)}, fixed {len(fixed)}, new {len(new)})")
    if new:
        print("NEW (not in the baseline):")
        for f in new:
            print(f"  {f}")
        print("An operation needs a request body (writes) and a response schema; a required "
              "endpoint must stay under paths:. Fix the spec. The baseline only shrinks.")
        return 1 if (args.check or args.update) else 0
    if args.update and fixed:
        BASELINE.write_text(json.dumps({"findings": current}, indent=1) + "\n")
        print(f"banked {len(fixed)} fixes; baseline is now {len(current)}")
    elif fixed and args.check:
        print(f"{len(fixed)} fixed and not banked; run with --update")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
