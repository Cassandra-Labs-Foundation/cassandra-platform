#!/usr/bin/env python3
"""GATE: the coverage report and the catalogue read the policies the same way.

Two tools tell an author what the policies ask of the API:

  * scripts/extract_controls.py publishes, per control, the codes it cites and
    the ones the spec does not register (controls.json, `api_references`).
  * core/core-api-loop/prepare/control_oracle.py reports the same demand and
    the same gaps for the whole corpus, and the spec loop steers by it.

They share one parser, but each reaches it by its own path. On 2026-12-28 the
policies moved to shared API fields; the catalogue translated them back and
the report did not, so the report counted 2,668 codes and 224 gaps where the
catalogue had 2,933 and 28. Nothing went red. This check does.

It compares, on the files in this checkout:
  1. every cited code, with the controls and policies that cite it;
  2. the set of codes the spec does not register.

`--self-test` proves the check still catches that failure: it reads the
policies the old way (no translation) and requires a mismatch.

Run it after extract_controls.py, as scripts/rebuild_artifacts.sh does.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "core" / "core-api-loop" / "prepare"))

import control_oracle  # noqa: E402  (puts scripts/ on sys.path)
import extract_controls  # noqa: E402


def catalogue(root: Path):
    """Demand and gaps as controls.json publishes them."""
    demand: dict[str, dict] = {}
    gaps: set[str] = set()
    for control in json.loads((root / "controls.json").read_text(encoding="utf-8"))["controls"]:
        refs = control["api_references"]
        gaps.update(refs["unregistered"])
        for code in refs["all"]:
            entry = demand.setdefault(code, {"controls": set(), "policies": set()})
            entry["controls"].add(control["control_id"])
            entry["policies"].add(control["policy"])
    return {code: {k: sorted(v) for k, v in entry.items()} for code, entry in demand.items()}, gaps


def report(root: Path):
    """Demand and gaps as the coverage report gives them for this checkout's spec."""
    demand = control_oracle.extract_demand(str(root))
    vocab = control_oracle.parse_vocab(str(root / "core" / "core-api.yaml"),
                                       str(root / "vocab-migration.json"))
    return demand["codes"], set(control_oracle.evaluate_vocab(vocab, demand)["unregistered"])


def sample(codes) -> str:
    codes = sorted(codes)
    return ", ".join(codes[:5]) + (f" and {len(codes) - 5} more" if len(codes) > 5 else "")


def compare(root: Path) -> list[str]:
    want, want_gaps = catalogue(root)
    got, got_gaps = report(root)
    problems = []
    for label, missing in (("only in the catalogue", set(want) - set(got)),
                           ("only in the coverage report", set(got) - set(want))):
        if missing:
            problems.append(f"{len(missing)} cited codes {label}: {sample(missing)}")
    moved = [code for code in set(want) & set(got) if want[code] != got[code]]
    if moved:
        problems.append(f"{len(moved)} codes cited by different controls or policies: {sample(moved)}")
    for label, missing in (("only in the catalogue", want_gaps - got_gaps),
                           ("only in the coverage report", got_gaps - want_gaps)):
        if missing:
            problems.append(f"{len(missing)} unregistered codes {label}: {sample(missing)}")
    if not problems:
        print(f"demand parity: {len(want)} cited codes and {len(want_gaps)} unregistered, "
              "coverage report and catalogue agree")
    return problems


def self_test(root: Path) -> list[str]:
    """Read the policies without translating shared fields back, as the report
    did before 12a7c05. The comparison must notice."""
    published = extract_controls._published_vocabulary
    path = root / "core-vocabulary.json"
    contract, actions, task_types, _ = published(path, path.stat().st_mtime_ns)
    if contract is None:
        return ["self-test needs x-policy-api in core-vocabulary.json"]
    extract_controls._published_vocabulary = lambda *_: (None, actions, task_types, None)
    try:
        want, _ = catalogue(root)
        got, _ = report(root)
    finally:
        extract_controls._published_vocabulary = published
    if set(want) == set(got):
        return ["self-test: an untranslated read of the policies matched the catalogue, "
                "so this check can no longer catch the 2026-12-28 miscount"]
    print(f"demand parity self-test: an untranslated read differs on "
          f"{len(set(want) ^ set(got))} codes, as it must")
    return []


def main(argv: list[str]) -> int:
    problems = self_test(ROOT) if "--self-test" in argv else compare(ROOT)
    for problem in problems:
        print(f"FAIL demand parity: {problem}", file=sys.stderr)
    if problems and "--self-test" not in argv:
        print("The coverage report (core/core-api-loop/prepare/control_oracle.py) and controls.json "
              "disagree about what the policies cite. Rebuild both from the same checkout "
              "(scripts/rebuild_artifacts.sh); if they still differ, the two readers have drifted.",
              file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
