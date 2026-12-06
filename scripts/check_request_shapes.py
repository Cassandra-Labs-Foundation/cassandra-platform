#!/usr/bin/env python3
"""Hold every request shape in the spec to what the live flow tests actually send.

A flow test sends `api("POST", "/transfers", { source_account_id, ... })` to the running system.
That is a fact about the system which depends on neither the spec nor the generator
(scripts/gen_request_shapes.py). So for every endpoint: each body field a flow sends must be a
property of that endpoint's request shape in the spec. If the generator misses a field, or a
hand-written shape has drifted from the code, this goes red.

What it cannot see: a property in the spec that the handler does not really read (no flow would
break), and endpoints no flow calls. Both are reported as counts, not hidden.

A flow may send a field on purpose that the handler ignores (cda.test.ts sends `version: 99` to
prove the version is derived, not supplied). Those are listed, each with a reason, in
request-shape-ignored.json. An entry there that no flow sends any more fails the build, so the
list cannot outlive its reason. Anything else a flow sends that the shape lacks is a finding.

Findings that exist today are held in request-shape-baseline.json, which only shrinks: a finding
not in it fails the build; fixes are banked with --update.

  python3 scripts/check_request_shapes.py            # report
  python3 scripts/check_request_shapes.py --check    # exit 1 on NEW findings
  python3 scripts/check_request_shapes.py --update   # bank fixes (refuses to add)
  python3 scripts/check_request_shapes.py --init     # first baseline; refuses if one exists
"""
import argparse
import collections
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import spec_io  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEC = ROOT / "core" / "core-api.yaml"
FLOWS = ROOT / "core" / "verifier" / "flows"
BASELINE = ROOT / "request-shape-baseline.json"
IGNORED = ROOT / "request-shape-ignored.json"
CALL = re.compile(r'\bapi\(\s*"(GET|POST|PUT|PATCH|DELETE)"\s*,\s*')
COMMENT = re.compile(r"(?<!:)//[^\n]*|/\*.*?\*/", re.S)


def balanced(text, i, open_="{", close="}"):
    depth, quote, j = 0, None, i
    while j < len(text):
        ch = text[j]
        if quote:
            if ch == "\\":
                j += 1
            elif ch == quote:
                quote = None
        elif ch in "\"'`":
            quote = ch
        elif ch == open_:
            depth += 1
        elif ch == close:
            depth -= 1
            if depth == 0:
                return text[i:j + 1]
        j += 1
    return None


def split_top(inner):
    out, depth, cur, quote = [], 0, "", None
    for ch in inner:
        if quote:
            cur += ch
            if ch == quote:
                quote = None
            continue
        if ch in "\"'`":
            quote = ch
        elif ch in "{[(":
            depth += 1
        elif ch in "}])":
            depth -= 1
        if ch == "," and depth == 0:
            out.append(cur.strip())
            cur = ""
        else:
            cur += ch
    if cur.strip():
        out.append(cur.strip())
    return out


def literal_keys(lit):
    """Top-level keys of an object literal, looking inside conditional spreads `...(c ? {k} : {})`."""
    keys = set()
    for entry in split_top(lit[1:-1]):
        if entry.startswith("..."):
            for m in re.finditer(r"\{", entry):
                sub = balanced(entry, m.start())
                if sub and sub != "{}":
                    keys |= literal_keys(sub)
            continue
        m = re.match(r'^["\']?([A-Za-z_]\w*)["\']?\s*(?::|$)', entry)
        if m:
            keys.add(m.group(1))
    return keys


def spec_path_for(path, spec_paths):
    segs = path.strip("/").split("/")
    best = None
    for sp in spec_paths:
        ss = sp.strip("/").split("/")
        if len(ss) == len(segs) and all(a == b or a.startswith("{") for a, b in zip(ss, segs)):
            score = sum(a == b for a, b in zip(ss, segs))
            if best is None or score > best[0]:
                best = (score, sp)
    return best[1] if best else None


def flows_send(spec_paths):
    """{(method, spec path): {field: flow file}} for every literal body a flow sends."""
    sent = collections.defaultdict(dict)
    matched = unmatched = 0
    for f in sorted(FLOWS.glob("*.test.ts")):
        text = COMMENT.sub("", f.read_text())
        for m in CALL.finditer(text):
            call = balanced(text, text.index("(", m.start()), "(", ")")
            args = split_top(call[1:-1]) if call else []
            if len(args) < 2:
                continue
            lit = re.match(r'^(["`\'])(.*)\1$', args[1].strip(), re.S)
            path = re.sub(r"\$\{[^}]*\}", "{}", lit.group(2)).split("?")[0] if lit else None
            sp = spec_path_for(path, spec_paths) if path else None
            if not sp:
                unmatched += 1
                continue
            matched += 1
            if len(args) > 2 and args[2].strip().startswith("{"):
                body = balanced(args[2].strip(), 0)
                for key in (literal_keys(body) if body else ()):
                    sent[(m.group(1).lower(), sp)].setdefault(key, f.name)
    return sent, matched, unmatched


def resolve(schema, doc, depth=0):
    if not isinstance(schema, dict) or depth > 8:
        return set()
    if "$ref" in schema:
        return resolve(doc["components"]["schemas"].get(schema["$ref"].split("/")[-1], {}), doc, depth + 1)
    props = set(schema.get("properties") or {})
    for k in ("allOf", "oneOf", "anyOf"):
        for sub in schema.get(k) or []:
            props |= resolve(sub, doc, depth + 1)
    return props


def request_properties(op, doc):
    """Property names of the operation's request shape, or None when it has none."""
    for media in ((op.get("requestBody") or {}).get("content") or {}).values():
        if isinstance(media, dict) and "schema" in media:
            return resolve(media["schema"], doc)
    return None


def findings():
    doc = spec_io.load_spec(SPEC)
    sent, matched, unmatched = flows_send(list(doc["paths"]))
    out, stats = [], collections.Counter(calls_matched=matched, calls_unmatched=unmatched)
    ignored = {(e["endpoint"], e["field"]) for e in
               (json.loads(IGNORED.read_text())["sent_but_not_read"] if IGNORED.exists() else [])}
    used = set()
    for (method, path), fields in sorted(sent.items()):
        op = (doc["paths"].get(path) or {}).get(method)
        if not isinstance(op, dict):
            continue
        stats["endpoints_checked"] += 1
        stats["fields_checked"] += len(fields)
        props = request_properties(op, doc)
        if props is None:
            out.append(f"no request shape: {method.upper()} {path} (flows send {', '.join(sorted(fields))})")
            continue
        for field, where in sorted(fields.items()):
            if field in props:
                continue
            if (f"{method.upper()} {path}", field) in ignored:
                used.add((f"{method.upper()} {path}", field))
                stats["sent_but_not_read"] += 1
                continue
            if True:
                out.append(f"field a flow sends is not in the shape: {method.upper()} {path} `{field}` ({where})")
    for endpoint, field in sorted(ignored - used):
        out.append(f"stale entry in {IGNORED.name}: {endpoint} `{field}` (no flow sends it, or the shape now has it)")
    writes = [(p, m) for p, ms in doc["paths"].items() for m in ms if m in ("post", "put", "patch", "delete")]
    stats["write_endpoints"] = len(writes)
    stats["write_endpoints_no_flow_body"] = len([1 for p, m in writes if (m, p) not in sent])
    return sorted(set(out)), stats


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--update", action="store_true")
    ap.add_argument("--init", action="store_true")
    args = ap.parse_args()
    current, stats = findings()
    print(f"request shapes vs flows: {stats['endpoints_checked']} endpoints and {stats['fields_checked']} "
          f"fields checked against what the flows send; {stats['write_endpoints_no_flow_body']} of "
          f"{stats['write_endpoints']} write endpoints are sent no body by any flow (not checked); "
          f"{stats['sent_but_not_read']} fields are sent by a flow but not read by the handler (listed with reasons)")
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
        print("A flow sends a field the spec's request shape does not have. Fix the handler reader "
              "(scripts/gen_request_shapes.py) or the hand-written shape. The baseline only shrinks.")
        return 1 if (args.check or args.update) else 0
    if args.update and fixed:
        BASELINE.write_text(json.dumps({"findings": current}, indent=1) + "\n")
        print(f"banked {len(fixed)} fixes; baseline is now {len(current)}")
    elif fixed and args.check:
        print(f"{len(fixed)} fixed and not banked; run with --update")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
