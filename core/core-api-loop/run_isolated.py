#!/usr/bin/env python3
"""
run_isolated.py — one self-contained, repeatable run of the inner loop.

Why: run_loop.py edits and git-commits the live core/core-api.yaml, so two runs can never start
from the same place and a run cannot be compared with another model's. This runner never touches
the live spec and never calls git to change anything. Each run gets its own folder:

    runs/<UTC time>-<name>/
      run.json          who ran (backend, model), on what (sha256 of every input), and the result
      moves.jsonl       every move proposed, its score, kept or reverted
      best.json         the full score of the best spec found
      best.patch        the best spec as a diff against the starting spec
      spec.start.yaml   the starting spec (a copy of the live one)        (not committed)
      spec.yaml         the working copy the proposer edits               (not committed)
      spec.best.yaml    the best spec found                               (not committed)
      inputs/           frozen copies of the controls list, the architecture checklist,
                        the scoring config and the emitted-events inventory

The rule is the loop's own: a move is kept only if the score is strictly lower. To compare
models, run each with the same inputs (the sha256 values in run.json say whether they were) and
compare `end.score`.

    python3 run_isolated.py --name greedy-baseline --backend greedy --max-moves 20
    python3 run_isolated.py --name opus --backend api --model claude-opus-5-5 --max-moves 50
    python3 run_isolated.py --list

The LLM backends spend money on every move; greedy is free and deterministic.
"""
from __future__ import annotations

import argparse
import difflib
import functools
import hashlib
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
PREPARE = os.path.join(HERE, "prepare")
RUNS = os.path.join(HERE, "runs")
sys.path.insert(0, HERE)
sys.path.insert(0, PREPARE)

import fitness            # noqa: E402
import score as score_mod  # noqa: E402
import propose            # noqa: E402
import move_memory        # noqa: E402

LIVE_SPEC = os.path.join(REPO_ROOT, "core", "core-api.yaml")
MIGRATION = os.path.join(REPO_ROOT, "vocab-migration.json")
INPUTS = {
    "demand.json": os.path.join(PREPARE, "demand.json"),
    "architecture-spec.json": os.path.join(PREPARE, "architecture-spec.json"),
    "score-config.json": os.path.join(PREPARE, "score-config.json"),
    "crosswalk-emitted-events.json": os.path.join(REPO_ROOT, "crosswalk-emitted-events.json"),
    "program.md": os.path.join(HERE, "program.md"),
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def sha(path: str) -> str:
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def harness_hash() -> str:
    """One fingerprint for the scorer and the proposer code, so a run records what judged it."""
    h = hashlib.sha256()
    files = sorted(os.path.join(PREPARE, f) for f in os.listdir(PREPARE) if f.endswith(".py"))
    for f in files + [os.path.join(HERE, "propose.py"), os.path.abspath(__file__)]:
        h.update(os.path.basename(f).encode() + b"\0" + open(f, "rb").read())
    return h.hexdigest()


def git_out(*args: str) -> str:
    return subprocess.run(["git", "-C", REPO_ROOT, *args], capture_output=True, text=True).stdout.strip()


def summary(result: dict) -> dict:
    return {"score": result["score"], "feasible": result["feasible"],
            "violations": result["violations"], "complexity": result["complexity"]}


def cmd_list() -> int:
    if not os.path.isdir(RUNS):
        print("no runs yet")
        return 0
    for d in sorted(os.listdir(RUNS)):
        p = os.path.join(RUNS, d, "run.json")
        if os.path.exists(p):
            r = json.load(open(p))
            end = r.get("end") or {}
            print(f"{d}  {r['backend']:<6} {r.get('model') or '-':<18} "
                  f"start {r['start']['score']}  end {end.get('score', '(unfinished)')}  "
                  f"kept {r.get('kept', '?')}/{r.get('moves', '?')}  inputs {r['inputs_fingerprint'][:8]}")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("--name", help="short label for this run")
    ap.add_argument("--backend", choices=["greedy", "api", "cli"], default="greedy")
    ap.add_argument("--model", default=None, help="model id for the api/cli backends")
    ap.add_argument("--max-moves", type=int, default=20)
    ap.add_argument("--patience", type=int, default=3,
                    help="stop after this many moves in a row that were not kept")
    ap.add_argument("--control-budget", type=int, default=None)
    ap.add_argument("--arch-budget", type=int, default=None)
    ap.add_argument("--from-spec", default=LIVE_SPEC,
                    help="starting spec (default: the live spec; it is copied, never edited)")
    ap.add_argument("--list", action="store_true")
    args = ap.parse_args(argv)
    if args.list:
        return cmd_list()
    if not args.name:
        ap.error("--name is required")

    live_before = sha(LIVE_SPEC)
    run_dir = os.path.join(RUNS, f"{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}-{args.name}")
    os.makedirs(os.path.join(run_dir, "inputs"))
    start, work, best_spec = (os.path.join(run_dir, n) for n in
                              ("spec.start.yaml", "spec.yaml", "spec.best.yaml"))
    shutil.copyfile(args.from_spec, start)
    shutil.copyfile(start, work)
    frozen = {}
    for name, src in INPUTS.items():
        frozen[name] = os.path.join(run_dir, "inputs", name)
        shutil.copyfile(src, frozen[name])
    moves_path = os.path.join(run_dir, "moves.jsonl")

    cfg = fitness.load_config(frozen["score-config.json"])
    if args.control_budget is not None:
        cfg["control_budget"] = args.control_budget
    if args.arch_budget is not None:
        cfg["arch_budget"] = args.arch_budget
    demand = json.load(open(frozen["demand.json"]))
    checklist = json.load(open(frozen["architecture-spec.json"]))

    def score(path: str) -> dict:
        return score_mod.score_spec(path, MIGRATION, config=cfg, demand=demand,
                                    checklist=checklist, root=REPO_ROOT)

    # Point the proposer at this run only: its spec, its frozen inputs, its own move history.
    propose.SPEC = work
    propose.DEMAND = frozen["demand.json"]
    propose.CHECKLIST = frozen["architecture-spec.json"]
    propose.CONFIG = frozen["score-config.json"]
    propose.PROGRAM_MD = frozen["program.md"]
    if args.model:
        propose.GENERATE_MODEL = args.model
    move_memory.render_for_prompt = functools.partial(move_memory.render_for_prompt, path=moves_path)

    input_hashes = {"spec.start.yaml": sha(start), **{n: sha(p) for n, p in frozen.items()},
                    "vocab-migration.json": sha(MIGRATION), "harness": harness_hash()}
    best = score(start)
    run = {
        "name": args.name, "backend": args.backend,
        "model": None if args.backend == "greedy" else propose.GENERATE_MODEL,
        "started_at": _now(), "git_head": git_out("rev-parse", "--short", "HEAD"),
        "git_dirty": bool(git_out("status", "--porcelain")),
        "from_spec": os.path.relpath(args.from_spec, REPO_ROOT),
        "budgets": {"control_budget": cfg.get("control_budget", 0), "arch_budget": cfg.get("arch_budget", 0)},
        "max_moves": args.max_moves, "patience": args.patience,
        "inputs": input_hashes,
        "inputs_fingerprint": hashlib.sha256(json.dumps(input_hashes, sort_keys=True).encode()).hexdigest(),
        "start": summary(best),
    }

    def save_run() -> None:
        with open(os.path.join(run_dir, "run.json"), "w", encoding="utf-8") as fh:
            json.dump(run, fh, indent=2)
            fh.write("\n")

    save_run()
    shutil.copyfile(start, best_spec)
    print(f"run folder: {os.path.relpath(run_dir, REPO_ROOT)}")
    print(f"start score {best['score']} (violations {best['violations']}, complexity {best['complexity']})")

    moves = kept = streak = retries = 0
    reason = "max_moves"
    while moves < args.max_moves:
        vocab = fitness.parse_vocab(work, MIGRATION)
        op = (propose.propose_greedy(demand, vocab, best) if args.backend == "greedy"
              else propose.propose_llm(demand, vocab, best, args.backend))
        if op.get("op") in (None, "noop"):
            reason = "proposer_has_no_move"
            break
        try:
            applied = propose.apply_op(op)
        except Exception as e:  # noqa: BLE001 — a bad op is a failed move, not a crashed run
            applied, op = False, {**op, "note": f"op failed to apply: {e}"}
        if not applied:
            shutil.copyfile(best_spec, work)
            retries += 1
            if retries > 2:
                reason = "ops_did_not_apply"
                break
            continue
        retries = 0
        moves += 1
        cand = score(work)
        keep = cand["score"] < best["score"]
        record = {"ts": _now(), "loop": "inner", "n": moves, "op": op,
                  "hypothesis": op.get("label"), "label": op.get("label"), "note": op.get("note"),
                  "candidate_score": cand["score"], "best_score": best["score"],
                  "delta": round(cand["score"] - best["score"], 4), "kept": keep,
                  "feasible": cand["feasible"], "violations": cand["violations"],
                  "coverage": cand["coverage"], "complexity": cand["complexity"]}
        with open(moves_path, "a", encoding="utf-8") as fh:
            fh.write(json.dumps(record) + "\n")
        print(f"  move {moves}: {op.get('op')} {op.get('label') or ''} -> "
              f"{'KEEP' if keep else 'REVERT'} ({record['delta']:+})")
        if keep:
            best, kept, streak = cand, kept + 1, 0
            shutil.copyfile(work, best_spec)
        else:
            shutil.copyfile(best_spec, work)
            streak += 1
            if streak >= args.patience:
                reason = "patience"
                break

    with open(os.path.join(run_dir, "best.json"), "w", encoding="utf-8") as fh:
        json.dump(best, fh, indent=2)
        fh.write("\n")
    a = open(start, encoding="utf-8").read().splitlines(keepends=True)
    b = open(best_spec, encoding="utf-8").read().splitlines(keepends=True)
    with open(os.path.join(run_dir, "best.patch"), "w", encoding="utf-8") as fh:
        fh.writelines(difflib.unified_diff(a, b, "spec.start.yaml", "spec.best.yaml"))
    live_untouched = sha(LIVE_SPEC) == live_before
    run.update({"ended_at": _now(), "moves": moves, "kept": kept, "stopped_because": reason,
                "end": summary(best), "live_spec_untouched": live_untouched})
    save_run()
    print(f"end score {best['score']} after {moves} moves, {kept} kept ({reason})")
    if not live_untouched:
        print("ERROR: the live spec changed during the run")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
