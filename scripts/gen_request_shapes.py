#!/usr/bin/env python3
"""Write each write endpoint's request shape into the spec, read from its handler. No model.

Why: 349 operations had no request or response shape, and the few written by hand had drifted
from the code (the transition endpoints read `to`; the spec said `to_state`). What an endpoint
takes is a fact about its handler, so it is read from the handler, not invented.

How a handler is read (pattern matching on source text; scripts/gen_endpoint_events.py supplies
the splitting into functions):
  * the body variable is the one assigned from `parseJsonBody(req)` / `req.json()`, plus any
    alias of it (`const rec = body as Record<string, unknown>`);
  * a field is a name read off that variable (`rec.amount_cents`, `rec["x"]`, destructuring), or
    named in a validation error (`field: "amount_cents"`) by the handler or by a function the
    handler passes the body to;
  * a field is required when a `missing_field` validation error names it.

What is written: `requestBody` with an inline object schema, one property per field, `required`
where known, marked `x-generated-from: handler`. Types are NOT inferred yet: a property is left
without a type, which says "unknown" honestly.

A requestBody written by hand (no marker) is kept only while its property names are exactly the
names the handler reads; it then keeps its types and descriptions. One that disagrees with the
handler is replaced by the generated shape and listed in the report, because a shape that does
not describe the running code misleads every caller. Independently of this script,
scripts/check_request_shapes.py holds every shape to what the live flow tests send.

  python3 scripts/gen_request_shapes.py           # stamp the spec
  python3 scripts/gen_request_shapes.py --check   # exit 1 if the stamped shapes are stale
  python3 scripts/gen_request_shapes.py --report  # print what would be written
"""
import argparse
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import spec_io  # noqa: E402
import gen_endpoint_events as events  # noqa: E402
import check_request_shapes as shapes  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEC = ROOT / "core" / "core-api.yaml"
MARK = "x-generated-from"
WRITES = ("post", "put", "patch", "delete")
BODY_DECL = re.compile(r"(?:const|let)\s+(\w+)\s*(?::[^=]+)?=\s*(?:\(?\s*await\s+)?(?:parseJsonBody|req\.json)\b")
PARAMS = re.compile(r"^[^(]*\(([^)]*)\)", re.S)
NOT_FIELDS = {"length", "map", "filter", "then", "catch", "constructor", "toString"}
IDENT = r"[a-z_][A-Za-z0-9_]*"


def _reads(text: str, variables: set) -> set:
    """Field names read off any of `variables` in `text`."""
    if not variables:
        return set()
    alt = "|".join(map(re.escape, sorted(variables)))
    out = set(re.findall(rf"\b(?:{alt})\??\.({IDENT})\b(?!\s*\()", text))
    out |= set(re.findall(rf"\((?:{alt})\s+as\s+[^)]+\)\??\.({IDENT})", text))
    out |= set(re.findall(rf'\b(?:{alt})\[\s*"({IDENT})"\s*\]', text))
    for m in re.finditer(rf"(?:const|let)\s*\{{([^}}]+)\}}\s*=\s*\(?\s*(?:{alt})\b", text):
        out |= {x.split(":")[0].split("=")[0].strip() for x in m.group(1).split(",")
                if x.strip() and not x.strip().startswith("...")}
    return {f for f in out if re.fullmatch(IDENT, f)} - NOT_FIELDS


def _aliases(text: str, variables: set) -> set:
    """`variables` plus names assigned from them as a plain object view."""
    variables = set(variables)
    for _ in range(3):
        if not variables:
            break
        alt = "|".join(map(re.escape, sorted(variables)))
        for m in re.finditer(rf"(?:const|let)\s+(\w+)\s*(?::[^=]+)?=\s*[^;]{{0,120}}?\b(?:{alt})\b"
                             rf"[^;]{{0,80}}?(?:as\s+Record|\?\?\s*\{{\}}|:\s*\{{\}})", text):
            variables.add(m.group(1))
    return variables


def _validation(text: str):
    names, required = set(), set()
    for m in re.finditer(rf'type:\s*"(\w+)"\s*,\s*field:\s*"({IDENT})"', text):
        names.add(m.group(2))
        if m.group(1) == "missing_field":
            required.add(m.group(2))
    names |= set(re.findall(rf'field:\s*"({IDENT})"', text))
    return names, required


def request_fields(module: str, fn: str, cache: dict):
    """-> (sorted fields, sorted required) or None when the handler reads no JSON body."""
    info = events.module_info(module, cache)
    own = info[0][fn]
    reached = dict(events.handler_text(module, fn, cache))
    if not re.search(r"parseJsonBody|req\.json\(", "\n".join(reached.values())):
        return None
    variables = _aliases(own, set(BODY_DECL.findall(own)))
    read = _reads(own, variables)
    named, required = _validation(own)
    # functions the handler hands the body to: read their parameter the same way
    if variables:
        alt = "|".join(map(re.escape, sorted(variables)))
        for (mod, name), text in reached.items():
            if (mod, name) == (module, fn):
                continue
            call = re.search(rf"\b{re.escape(name)}\(([^;]*?)\)", own)
            if not call or not re.search(rf"\b(?:{alt})\b", call.group(1)):
                continue
            args = [a.strip() for a in call.group(1).split(",")]
            pm = PARAMS.match(text[text.find(name):] if name in text else text)
            params = [p.split(":")[0].strip() for p in (pm.group(1).split(",") if pm else [])]
            passed = {params[i] for i, a in enumerate(args)
                      if i < len(params) and re.fullmatch(rf"(?:{alt})", re.sub(r"\s+as\s+.*", "", a))}
            passed = _aliases(text, passed)
            read |= _reads(text, passed)
            n2, r2 = _validation(text)
            named |= n2
            required |= r2
    else:
        # body parsed inside a helper: fall back to everything the reached code names
        for text in reached.values():
            inner = _aliases(text, set(BODY_DECL.findall(text)))
            read |= _reads(text, inner)
            n2, r2 = _validation(text)
            named |= n2
            required |= r2
    fields = read | named
    if "body" in fields and "body" not in read:
        fields.discard("body")     # `field: "body"` is the "must be a JSON object" message
        required.discard("body")
    return sorted(fields), sorted(required & fields)


def schema_for(fields, required) -> dict:
    schema = {"type": "object", "properties": {f: {} for f in fields}}
    if required:
        schema["required"] = list(required)
    return {MARK: "handler", "content": {"application/json": {"schema": schema}}}


def plan(doc: dict):
    """{(path, method): requestBody or None} for operations this script owns."""
    cache, out = {}, {}
    skipped = {"hand-written and agrees": 0, "reads no body": 0, "unresolved": 0, "no fields found": 0}
    replaced = []
    for path, methods in (doc.get("paths") or {}).items():
        for m, op in (methods or {}).items():
            if m not in WRITES or not isinstance(op, dict):
                continue
            current = op.get("requestBody")
            hand = current is not None and current.get(MARK) != "handler"
            module, _, fn = (op.get("x-handler") or "").partition(".")
            info = events.module_info(module, cache)
            if not info or fn not in info[0]:
                skipped["unresolved"] += 1
                if not hand:
                    out[(path, m)] = None
                continue
            got = request_fields(module, fn, cache)
            if hand:
                declared = shapes.request_properties(op, doc) or set()
                if got and set(got[0]) == declared:
                    skipped["hand-written and agrees"] += 1
                    continue
                if not got or not got[0]:
                    continue     # nothing read from the handler to replace it with
                replaced.append((m.upper(), path, sorted(declared - set(got[0])), sorted(set(got[0]) - declared)))
            if got is None:
                skipped["reads no body"] += 1
                out[(path, m)] = None
            elif not got[0]:
                skipped["no fields found"] += 1
                out[(path, m)] = None
            else:
                out[(path, m)] = schema_for(*got)
    return out, skipped, replaced


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--report", action="store_true")
    args = ap.parse_args()
    doc = spec_io.load_spec(SPEC)
    wanted, skipped, replaced = plan(doc)
    stale = 0
    for (path, m), body in wanted.items():
        op = doc["paths"][path][m]
        if op.get("requestBody") != body:
            stale += 1
            if body is None:
                op.pop("requestBody", None)
            else:
                # keep the operation readable: requestBody sits before responses
                rebuilt = {}
                for k, v in op.items():
                    if k == "requestBody":
                        continue
                    if k == "responses":
                        rebuilt["requestBody"] = body
                    rebuilt[k] = v
                rebuilt.setdefault("requestBody", body)
                op.clear()
                op.update(rebuilt)
    written = sum(1 for b in wanted.values() if b)
    nfields = sum(len(b["content"]["application/json"]["schema"]["properties"]) for b in wanted.values() if b)
    print(f"request shapes: {written} operations, {nfields} fields read from handlers; "
          f"left alone: {skipped}")
    for method, path, only_spec, only_code in replaced:
        print(f"  hand-written shape disagrees with the handler, replaced: {method} {path} "
              f"(spec had {only_spec[:5]}{'...' if len(only_spec) > 5 else ''}; handler reads {only_code[:5]})")
    if args.report:
        return 0
    if args.check:
        if stale:
            print(f"{stale} operations have a stale generated requestBody: run scripts/gen_request_shapes.py")
            return 1
        return 0
    if stale:
        spec_io.dump_spec(doc, SPEC)
        print(f"stamped {stale} operations")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
