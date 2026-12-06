#!/usr/bin/env python3
"""Record on each endpoint the events its handler emits: `x-emits` in core/core-api.yaml.

Why: a control cites event codes, the core emits event codes, and an endpoint names its
handler, but nothing said which ENDPOINT produces which event. Without that, nothing reading
the spec (the spec-minimising loop above all) can tell an endpoint a control depends on from
one nothing depends on.

How, with no model and no judgement:
  * an operation's `x-handler: module.function` names a function in
    core/supabase/functions/api/<module>.ts;
  * that function, plus every function it calls in the same module or imports by name from a
    sibling api module (followed transitively), is the handler's code. The splitting is the one
    scripts/build_crosswalk.py already uses to guard the emitted-events inventory;
  * every code that code emits, and that the inventory (crosswalk-emitted-events.json) lists,
    goes into the operation's `x-emits`, sorted. A templated code (`ach_transfer.${verb}`)
    is placed by the source line the inventory records for it, or by its template text appearing
    in the handler's code, and contributes the values the inventory says it expands to.

Known limits: a call is recognised by name followed by `(`, so a function passed as a value or
reached through a namespace import is not followed; and code that no endpoint runs (scheduled
jobs, the Blnk reconciler) is rightly on no endpoint. The report line says how many inventory
codes ended up on no endpoint.

  python3 scripts/gen_endpoint_events.py           # stamp the spec
  python3 scripts/gen_endpoint_events.py --check   # exit 1 if the spec's x-emits are stale
  python3 scripts/gen_endpoint_events.py --report  # print the join without writing
"""
import argparse
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import spec_io  # noqa: E402
import build_crosswalk as bc  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEC = ROOT / "core" / "core-api.yaml"
API = ROOT / "core" / "supabase" / "functions" / "api"
INVENTORY = ROOT / "crosswalk-emitted-events.json"
METHODS = ("get", "post", "put", "patch", "delete")


IMPORT = re.compile(r'import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*"\./([\w-]+)\.ts"', re.S)


def module_info(module: str, cache: dict):
    """({function name: source text}, {local name: (module, function)} for imports from sibling
    api modules) for one api module, comments stripped. None when the file does not exist."""
    if module not in cache:
        path = API / f"{module}.ts"
        if not path.exists():
            cache[module] = None
        else:
            text = bc.COMMENT.sub("", path.read_text())
            decls = [(m.start(), m.group(1) or m.group(2)) for m in bc.FN_DECL.finditer(text)]
            bounds = [pos for pos, _ in decls] + [len(text)]
            segments = {name: text[bounds[i]:bounds[i + 1]] for i, (_, name) in enumerate(decls)}
            imports = {}
            for m in IMPORT.finditer(text):
                for item in m.group(1).split(","):
                    parts = item.replace("type ", "").split(" as ")
                    name = parts[0].strip()
                    if name:
                        imports[parts[-1].strip()] = (m.group(2), name)
            cache[module] = (segments, imports)
    return cache[module]


def handler_text(module: str, fn: str, cache: dict) -> list:
    """Source of `module.fn` and of every function it reaches: in the same module, and in sibling
    api modules through named imports, followed transitively."""
    reach, todo = set(), [(module, fn)]
    while todo:
        mod, name = todo.pop()
        info = module_info(mod, cache)
        if (mod, name) in reach or not info or name not in info[0]:
            continue
        reach.add((mod, name))
        segments, imports = info
        body = segments[name]
        for other in segments:
            if (mod, other) not in reach and re.search(rf"\b{re.escape(other)}\s*\(", body):
                todo.append((mod, other))
        for local, target in imports.items():
            if target not in reach and re.search(rf"\b{re.escape(local)}\s*\(", body):
                todo.append(target)
    return [((m, n), cache[m][0][n]) for m, n in sorted(reach)]


def templated_by_function(templated: list) -> dict:
    """{(module, function): codes} for the inventory's templated entries. A templated code is
    built at run time, so it is placed by the line the inventory records for it: the function
    whose declaration is the last one at or before that line."""
    out = {}
    for t in templated:
        path, _, line = t["source"].rpartition(":")
        file = ROOT / path
        if file.parent != API or not file.exists():
            continue
        text = file.read_text()
        offset = sum(len(ln) + 1 for ln in text.split("\n")[:int(line) - 1])
        owner = None
        for m in bc.FN_DECL.finditer(text):
            if m.start() > offset:
                break
            owner = m.group(1) or m.group(2)
        if owner:
            out.setdefault((file.stem, owner), set()).update(t["expands_to"])
    return out


def join(doc: dict):
    inv = json.loads(INVENTORY.read_text())
    literal = {r["code"] for r in inv["literal"]}
    templates = templated_by_function(inv["templated"])
    cache, per_op, problems = {}, {}, []
    for path, methods in (doc.get("paths") or {}).items():
        for m, op in (methods or {}).items():
            if m not in METHODS or not isinstance(op, dict):
                continue
            handler = op.get("x-handler") or ""
            module, _, fn = handler.partition(".")
            info = module_info(module, cache)
            if not info or fn not in info[0]:
                problems.append(f"{m.upper()} {path}: handler `{handler}` not found as a function in {module}.ts")
                per_op[(path, m)] = None
                continue
            codes = set()
            for (mod, name), text in handler_text(module, fn, cache):
                codes |= bc.literal_codes_in_text(text) & literal
                codes |= templates.get((mod, name), set())
                for t in inv["templated"]:
                    if t["template"] in text:
                        codes |= set(t["expands_to"])
            per_op[(path, m)] = sorted(codes)
    return per_op, problems, literal | {c for t in inv["templated"] for c in t["expands_to"]}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--report", action="store_true")
    args = ap.parse_args()

    doc = spec_io.load_spec(SPEC)
    per_op, problems, inventory = join(doc)
    stale = 0
    for (path, m), codes in per_op.items():
        op = doc["paths"][path][m]
        want = codes or None
        if op.get("x-emits") != want:
            stale += 1
            if want is None:
                op.pop("x-emits", None)
            else:
                op["x-emits"] = want
    attributed = {c for codes in per_op.values() for c in (codes or [])}
    emitting = sum(1 for codes in per_op.values() if codes)
    print(f"endpoint events: {len(per_op)} operations, {emitting} emit at least one event, "
          f"{len(per_op) - emitting} emit none; {len(attributed)} of {len(inventory)} inventory codes "
          f"attributed to an endpoint, {len(inventory - attributed)} to none")
    for p in problems:
        print(f"  unresolved: {p}")
    if args.report:
        return 0
    if args.check:
        if stale:
            print(f"{stale} operations have stale x-emits: run scripts/gen_endpoint_events.py")
            return 1
        return 0
    if stale:
        spec_io.dump_spec(doc, SPEC)
        print(f"stamped x-emits on {stale} operations")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
