#!/usr/bin/env python3
"""Hold the spec's response shapes to what the live flow tests read. No model.

A flow does `const r = await api("POST", "/investment/intermediaries", {...})` and then reads
`r.body.data.approved`. That the endpoint returns `data.approved` is a fact about the running
system which depends on neither the spec nor the handler reader
(scripts/gen_response_shapes.py). So: every field a flow reads from an endpoint's response must
be in that operation's success shape. The flows are read from source, not run.

What this can and cannot show. It shows a shape that MISSES a field. It cannot show a shape that
invents one, and it says nothing about an endpoint no flow reads. Two limits of reading the
test source rather than running it:

  - a flow also reads error bodies (`r.body.type`, `r.body.errors`) and the source does not say
    which response a read belongs to, so a name that is part of the error envelope
    (components.schemas Error and ValidationError) is accepted on any endpoint;
  - only reads written as `r.body.x` and `r.body.data.x` are seen.

A flow may probe for a field the endpoint does not return (unassessed.test.ts checks
`"list_version" in r.body.data` before reading it). Those are listed, each with a reason, in
response-shape-ignored.json; an entry no flow reads any more fails the build.

Findings that exist today are held in response-shape-baseline.json, which only shrinks: a
finding not in it fails the build; fixes are banked with --update.

  python3 scripts/check_response_shapes.py            # report
  python3 scripts/check_response_shapes.py --check    # exit 1 on NEW findings
  python3 scripts/check_response_shapes.py --update   # bank fixes (refuses to add)
"""
import argparse
import collections
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import spec_io  # noqa: E402
import check_request_shapes as req  # noqa: E402
import gen_response_shapes as gen  # noqa: E402

SPEC = ROOT / "core" / "core-api.yaml"
BASELINE = ROOT / "response-shape-baseline.json"
IGNORED = ROOT / "response-shape-ignored.json"
NOT_FIELDS = {"length", "map", "filter", "find", "some", "every", "at", "includes", "slice",
              "forEach", "reduce", "sort", "flatMap", "findIndex", "join", "concat", "keys"}


def flows_read(spec_paths):
    """{(method, spec path): {field: flow file}}; a field under the payload is `data.x`."""
    read = collections.defaultdict(dict)
    for f in sorted(req.FLOWS.glob("*.test.ts")):
        text = req.COMMENT.sub("", f.read_text())
        for m in req.CALL.finditer(text):
            call = req.balanced(text, text.index("(", m.start()), "(", ")")
            args = req.split_top(call[1:-1]) if call else []
            if len(args) < 2:
                continue
            lit = re.match(r'^(["`\'])(.*)\1$', args[1].strip(), re.S)
            path = re.sub(r"\$\{[^}]*\}", "{}", lit.group(2)).split("?")[0] if lit else None
            sp = req.spec_path_for(path, spec_paths) if path else None
            var = re.search(r"(?:const|let)\s+(\w+)\s*=\s*await\s*$", text[max(0, m.start() - 80):m.start()])
            if not sp or not var:
                continue
            name = re.escape(var.group(1))
            after = text[m.end():]
            # the variable's life: until it is declared again or the test ends
            # (or another function takes a parameter of the same name)
            end = re.search(r"(?:const|let)\s+%s\s*=|\n\}\);?\n|\(\s*%s\s*:" % (name, name), after)
            scope = after[:end.start()] if end else after[:4000]
            key = (m.group(1).lower(), sp)
            for fm in re.finditer(r"\b%s\.body\??\.([a-z_]\w*)(?:\??(?:\[\d+\])?\??\.([a-z_]\w*))?" % name, scope):
                top, inner = fm.group(1), fm.group(2)
                if top in NOT_FIELDS:
                    continue
                read[key].setdefault(top, f.name)
                if top == "data" and inner and inner not in NOT_FIELDS:
                    read[key].setdefault(f"data.{inner}", f.name)
    return read


def success_names(op, doc):
    """Names in the operation's success shapes (`x`, `data.x`), or None when it has none."""
    out, found = set(), False
    for code, resp in (op.get("responses") or {}).items():
        if not str(code).startswith("2") or not isinstance(resp, dict):
            continue
        for media in (resp.get("content") or {}).values():
            if isinstance(media, dict) and "schema" in media:
                found = True
                out |= gen.schema_names(media["schema"], doc)
    return out if found else None


def findings():
    doc = spec_io.load_spec(SPEC)
    schemas = doc["components"]["schemas"]
    envelope = set()
    for name in ("Error", "ValidationError"):
        envelope |= set((schemas.get(name) or {}).get("properties") or {})
    read = flows_read(list(doc["paths"]))
    out, stats = [], collections.Counter()
    ignored = {(e["endpoint"], e["field"]) for e in
               (json.loads(IGNORED.read_text())["read_but_not_returned"] if IGNORED.exists() else [])}
    used = set()
    for (method, path), fields in sorted(read.items()):
        op = (doc["paths"].get(path) or {}).get(method)
        if not isinstance(op, dict):
            continue
        stats["endpoints_checked"] += 1
        names = success_names(op, doc)
        if names is None:
            real = sorted(f for f in fields if f not in envelope)
            if real:
                out.append(f"no response shape: {method.upper()} {path} (flows read {', '.join(real)})")
            continue
        for field, where in sorted(fields.items()):
            if field in names:
                stats["fields_checked"] += 1
            elif field in envelope:
                stats["error_envelope_names"] += 1
            elif (f"{method.upper()} {path}", field) in ignored:
                used.add((f"{method.upper()} {path}", field))
                stats["read_but_not_returned"] += 1
            else:
                stats["fields_checked"] += 1
                out.append(f"field a flow reads is not in the shape: {method.upper()} {path} `{field}` ({where})")
    for endpoint, field in sorted(ignored - used):
        out.append(f"stale entry in {IGNORED.name}: {endpoint} `{field}` (no flow reads it, or the shape now has it)")
    ops = [(p, m) for p, ms in doc["paths"].items() for m in ms if m in ("get", "post", "put", "patch", "delete")]
    stats["endpoints"] = len(ops)
    stats["endpoints_not_read"] = len([1 for p, m in ops if (m, p) not in read])
    return sorted(set(out)), stats


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--update", action="store_true")
    ap.add_argument("--init", action="store_true")
    args = ap.parse_args()
    current, stats = findings()
    print(f"response shapes vs flows: {stats['endpoints_checked']} endpoints and {stats['fields_checked']} "
          f"fields checked against what the flows read; {stats['endpoints_not_read']} of {stats['endpoints']} "
          f"endpoints have no response read by any flow (not checked); {stats['error_envelope_names']} reads "
          f"of error-envelope names accepted without a check")
    if args.init:
        if BASELINE.exists():
            print(f"{BASELINE.name} exists; use --update to bank fixes")
            return 1
        BASELINE.write_text(json.dumps({"findings": current}, indent=1) + "\n")
        print(f"baseline written: {len(current)} findings")
        return 0
    baseline = set(json.loads(BASELINE.read_text())["findings"]) if BASELINE.exists() else set()
    new = [f for f in current if f not in baseline]
    fixed = sorted(baseline - set(current))
    print(f"findings {len(current)} (baseline {len(baseline)}, fixed {len(fixed)}, new {len(new)})")
    if new:
        print("NEW (not in the baseline):")
        for f in new:
            print(f"  {f}")
        print("A flow reads a field the spec's response shape does not have. Fix the handler reader "
              "(scripts/gen_response_shapes.py) or the hand-written shape. The baseline only shrinks.")
        return 1 if (args.check or args.update) else 0
    if args.update and fixed:
        BASELINE.write_text(json.dumps({"findings": current}, indent=1) + "\n")
        print(f"banked {len(fixed)} fixes; baseline is now {len(current)}")
    elif fixed and args.check:
        print(f"{len(fixed)} fixed and not banked; run with --update")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
