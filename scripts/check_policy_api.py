#!/usr/bin/env python3
"""GATE: every entry in the spec's x-policy-api is tied to a live policy row.

`x-policy-api` in core/core-api.yaml says, for the policies' event rows, which
writer layouts produce their inputs (`producers`), what must be checked before
acting (`stages`), and what each writer takes (`writes`). The compiler
(scripts/policy_api.py) looks entries up by policy, control, trigger and input
set, and treats a miss as "nothing to say". So an entry that names a policy,
control or trigger that does not exist, or an input set a policy row no longer
has, was dropped without a word: a review on 2026-12-31 pointed a producers
row at a policy that does not exist and added an action check for a control
that does not exist, and every gate passed.

This check reads the block from the spec and the event rows from
controls.json, and fails when:

  1. a `producers` row matches no event row (same policy, control, trigger
     and exact input set);
  2. a `stages` entry is the action check of no event row (same policy,
     control and trigger, and its inputs among the row's);
  3. a stage guards an `act` that its own control neither triggers on nor
     produces;
  4. a `writes` layout is produced for no row at all;
  5. a layout field has a type outside TYPES, or `requires_edition` is not
     true or false.

What it cannot check: the role names and field names inside `writes`. They
describe writers that exist only in the local prototype, so nothing in the
spec's paths, the handlers or the database says what they should be. A
misspelt role or field there still passes.

`--self-test` makes each of the five mistakes on a copy in memory and
requires the matching failure.

Run it after extract_controls.py, as scripts/rebuild_artifacts.sh does.
"""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import policy_api  # noqa: E402

GROUPS = ("automatic", "chains", "ledger")
TYPES = {"str", "int", "bool", "list", "dict"}


def event_rows(root: Path) -> list[dict]:
    """The policies' event rows, as the catalogue publishes them."""
    catalogue = json.loads((root / "controls.json").read_text(encoding="utf-8"))
    return [rule for control in catalogue["controls"] for rule in control["control_rules"]]


def where(entry: dict) -> str:
    trigger = entry["trigger_event"] or "a trigger with no code"
    return f"{entry['policy']} {entry['control_id']} on {trigger}"


def inputs(entry: dict) -> str:
    return ", ".join(sorted(entry["required_inputs"])) or "none"


def nearest(entry: dict, rows: list[dict]) -> str:
    """Say how far off the entry is, so the fix is obvious."""
    same_row = [r for r in rows if policy_api.identity(r) == policy_api.identity(entry)]
    if same_row:
        return "the policy row there asks for " + " / ".join(inputs(r) for r in same_row)
    controls = {(r["policy"], r["control_id"]) for r in rows}
    if (entry["policy"], entry["control_id"]) in controls:
        return "that control has no row on that trigger"
    if entry["policy"] in {r["policy"] for r in rows}:
        return f"policy {entry['policy']} has no control {entry['control_id']}"
    return f"there is no policy {entry['policy']}"


def problems(api: dict, rows: list[dict]) -> list[tuple[str, str]]:
    """(check, message) for every entry that is tied to nothing."""
    found: list[tuple[str, str]] = []
    by_signature = {policy_api.signature(r) for r in rows}
    by_identity: dict[tuple, list[dict]] = {}
    cited: dict[tuple, set] = {}
    for row in rows:
        by_identity.setdefault(policy_api.identity(row), []).append(row)
        events = cited.setdefault((row["policy"], row["control_id"]), set())
        events.update(row["produced_events"])
        events.add(row["trigger_event"])

    produced_for = set()
    for row in api["producers"]:
        if policy_api.signature(row) in by_signature:
            produced_for.update(name for group in GROUPS for name in row.get(group, ()))
        else:
            found.append(("producers", f"producers row for {where(row)} with inputs {inputs(row)} "
                                       f"matches no policy row: {nearest(row, rows)}"))

    for stage in api["stages"]:
        needed = set(stage["required_inputs"])
        if not any(needed.issubset(r["required_inputs"]) for r in by_identity.get(policy_api.identity(stage), ())):
            found.append(("stages", f"action check for {where(stage)} needing {inputs(stage)} "
                                    f"applies to no policy row: {nearest(stage, rows)}"))
        elif stage["act"] not in cited[stage["policy"], stage["control_id"]]:
            found.append(("act", f"action check for {where(stage)} guards {stage['act']}, which "
                                 f"{stage['control_id']} neither triggers on nor produces"))

    for writer, write in api["writes"].items():
        for name, layout in write.get("layouts", {}).items():
            if name not in produced_for:
                found.append(("layouts", f"layout {name} of writer {writer} is produced for no policy row"))
            for field, kind in layout["fields"].items():
                if kind not in TYPES:
                    found.append(("shape", f"layout {name} field {field} has type {kind!r}; "
                                           f"known types are {', '.join(sorted(TYPES))}"))
            if not isinstance(layout.get("requires_edition"), bool):
                found.append(("shape", f"layout {name} must say requires_edition: true or false"))
    return found


def self_test(api: dict, rows: list[dict]) -> list[str]:
    """Make each mistake once on a copy and require the matching failure."""
    def producers(block):
        block["producers"][0]["policy"] = "no-such-policy"

    def stages(block):
        block["stages"].append({**block["stages"][0], "control_id": "NO-99"})

    def act(block):
        block["stages"][0]["act"] = "nothing.ever.happens"

    def layouts(block):
        writer = next(w for w in block["writes"].values() if w.get("layouts"))
        template = next(iter(writer["layouts"].values()))
        writer["layouts"]["no_such_layout"] = copy.deepcopy(template)

    def shape(block):
        writer = next(w for w in block["writes"].values() if w.get("layouts"))
        layout = next(iter(writer["layouts"].values()))
        layout["fields"][next(iter(layout["fields"]))] = "strr"

    failures = []
    for mistake in (producers, stages, act, layouts, shape):
        block = copy.deepcopy(api)
        mistake(block)
        if mistake.__name__ not in {check for check, _ in problems(block, rows)}:
            failures.append(f"self-test: a wrong {mistake.__name__} entry was not caught")
    if not failures:
        print("policy api self-test: a dead producers row, a dead action check, a wrong act, "
              "an unused layout and a wrong field type are each caught")
    return failures


def main(argv: list[str]) -> int:
    api = policy_api.vocabulary(ROOT)["policy_api"]
    rows = event_rows(ROOT)
    if "--self-test" in argv:
        current = problems(api, rows)
        if current:
            print("FAIL policy api: self-test needs a passing tree; run without --self-test first",
                  file=sys.stderr)
            return 1
        failures = self_test(api, rows)
    else:
        failures = [message for _, message in problems(api, rows)]
    for failure in failures:
        print(f"FAIL policy api: {failure}", file=sys.stderr)
    if failures and "--self-test" not in argv:
        print("Each entry under x-policy-api in core/core-api.yaml must describe a row the policies "
              "have. Fix or remove the entry (see core/policy-api.md); if the policy row is what "
              "changed, rebuild controls.json first with scripts/extract_controls.py.", file=sys.stderr)
    if not failures and "--self-test" not in argv:
        layouts = sum(len(w.get("layouts", {})) for w in api["writes"].values())
        print(f"policy api: {len(api['producers'])} producers rows, {len(api['stages'])} action checks "
              f"and {layouts} layouts are each tied to a policy row")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
