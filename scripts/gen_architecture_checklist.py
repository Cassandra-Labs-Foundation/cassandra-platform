#!/usr/bin/env python3
"""Build the architecture checklist from the decisions document. No model, no judgement:
the same document always gives the same checklist.

Source:  core/architecture-decisions.md
Output:  core/core-api-loop/prepare/architecture-spec.json   (GENERATED; never hand-edit)

Each "### Decision N: Title" section carries one fenced block tagged `requires`. A line is
`kind: value`, optionally followed by `[also D16]` (the line serves a second decision) and
`  # note`:

    object: account_number                          a schema with this name exists
    states: Account = open, frozen, closed          the state machine exists with these states
    events: account                                 at least one event under this prefix
    field: account_number.informational_entity_id   this field exists
    endpoint: POST /transfers                       this operation exists (or is declared proposed)
    convention: idempotency_key                     the token appears somewhere in the spec
    none: <reason>                                  the decision asks nothing of the spec
    todo: <what is undecided>                       requirements not written yet

A decision with no block fails the build, so a new decision cannot be added without saying
what it requires (or that it requires nothing). Appendix C carries one `requires-settings`
block: how endpoints are derived, which path prefixes are not resources, and which resources
are unbuilt on purpose.

  python3 scripts/gen_architecture_checklist.py           # write the checklist
  python3 scripts/gen_architecture_checklist.py --check   # exit 1 if the committed one is stale
"""
import argparse
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOC = ROOT / "core" / "architecture-decisions.md"
OUT = ROOT / "core" / "core-api-loop" / "prepare" / "architecture-spec.json"

HEADING = re.compile(r"^### Decision (\d+): (.+?)\s*$", re.M)
BLOCK = re.compile(r"^```requires\n(.*?)^```\s*$", re.M | re.S)
SETTINGS = re.compile(r"^```requires-settings\n(.*?)^```\s*$", re.M | re.S)
ALSO = re.compile(r"\s*\[also (D\d+(?:\s*,\s*D\d+)*)\]\s*$")
METHODS = ("GET", "POST", "PUT", "PATCH", "DELETE")


class DocError(Exception):
    pass


def split_line(raw: str, where: str):
    """`kind: value [also Dn]  # note` -> (kind, value, [extra decisions], note)."""
    body, _, note = raw.partition("  # ")
    if ":" not in body:
        raise DocError(f"{where}: expected `kind: value`, got {raw!r}")
    kind, value = (part.strip() for part in body.split(":", 1))
    extra = []
    m = ALSO.search(value)
    if m:
        extra = [d.strip() for d in m.group(1).split(",")]
        value = value[:m.start()].strip()
    if not value:
        raise DocError(f"{where}: `{kind}` has no value")
    return kind, value, extra, note.strip()


def lines_of(block: str):
    return [ln.strip() for ln in block.splitlines() if ln.strip() and not ln.strip().startswith("#")]


def build(text: str) -> dict:
    heads = list(HEADING.finditer(text))
    if not heads:
        raise DocError("no `### Decision N: Title` headings found")
    end_of_decisions = re.search(r"^## Appendix", text[heads[-1].end():], re.M)
    last_end = heads[-1].end() + end_of_decisions.start() if end_of_decisions else len(text)

    out = {"resources": [], "state_machines": [], "event_families": [], "endpoints": [],
           "fields": [], "tokens": []}
    none, todo = [], []
    for i, h in enumerate(heads):
        n = int(h.group(1))
        section = text[h.end():heads[i + 1].start() if i + 1 < len(heads) else last_end]
        blocks = BLOCK.findall(section)
        where = f"Decision {n}"
        if len(blocks) != 1:
            raise DocError(f"{where}: expected exactly one ```requires block, found {len(blocks)}")
        rows = lines_of(blocks[0])
        if not rows:
            raise DocError(f"{where}: empty requires block; write `none: <reason>` or `todo: <what>`")
        kinds = set()
        for raw in rows:
            kind, value, extra, note = split_line(raw, where)
            kinds.add(kind)
            decision = "/".join([f"D{n}"] + extra)
            entry = {"decision": decision}
            if note:
                entry["note"] = note
            if kind == "object":
                out["resources"].append({"name": value, **entry})
            elif kind == "states":
                name, _, states = value.partition("=")
                states = [s.strip() for s in states.split(",") if s.strip()]
                if not name.strip() or not states:
                    raise DocError(f"{where}: `states: Name = a, b, c` expected, got {value!r}")
                out["state_machines"].append({"name": name.strip(), "decision": decision,
                                              "states": states, **({"note": note} if note else {})})
            elif kind == "events":
                out["event_families"].append({"prefix": value, **entry})
            elif kind == "field":
                out["fields"].append({"path": value, **entry})
            elif kind == "endpoint":
                method, _, path = value.partition(" ")
                if method not in METHODS or not path.startswith("/"):
                    raise DocError(f"{where}: `endpoint: METHOD /path` expected, got {value!r}")
                out["endpoints"].append({"method": method, "path": path.strip(), **entry})
            elif kind == "convention":
                out["tokens"].append({"token": value, "decision": decision,
                                      "kind": "field_substring", **({"note": note} if note else {})})
            elif kind == "none":
                none.append({"decision": f"D{n}", "title": h.group(2), "reason": value})
            elif kind == "todo":
                todo.append({"decision": f"D{n}", "title": h.group(2), "open": value})
            else:
                raise DocError(f"{where}: unknown kind `{kind}`")
        if "none" in kinds and len(kinds) > 1:
            raise DocError(f"{where}: `none` cannot be combined with requirements")

    settings = SETTINGS.findall(text)
    if len(settings) != 1:
        raise DocError(f"expected exactly one ```requires-settings block, found {len(settings)}")
    derive, exempt, unbuilt = None, [], []
    for raw in lines_of(settings[0]):
        kind, value, _, note = split_line(raw, "requires-settings")
        if kind == "derive-endpoints":
            if value not in ("stateful", "all"):
                raise DocError(f"requires-settings: derive-endpoints is `stateful` or `all`, got {value!r}")
            derive = value
        elif kind == "exempt-prefix":
            exempt.append(value)
        elif kind == "unbuilt":
            unbuilt.append({"resource": value, **({"note": note} if note else {})})
        else:
            raise DocError(f"requires-settings: unknown kind `{kind}`")
    if derive is None:
        raise DocError("requires-settings: `derive-endpoints` is missing")

    version = re.search(r"^\*\*Version:\*\*\s*(\S+)", text, re.M)
    return {
        "meta": {
            "title": "Architecture coverage checklist for core-api.yaml",
            "generated_by": "scripts/gen_architecture_checklist.py",
            "generated_from": "core/architecture-decisions.md",
            "source_doc_version": version.group(1) if version else None,
            "do_not_edit": "GENERATED. Edit the `requires` blocks in the decisions document.",
        },
        "resources": out["resources"],
        "state_machines": out["state_machines"],
        "event_families": out["event_families"],
        "endpoints": out["endpoints"],
        "endpoint_derivation": derive,
        "endpoint_exempt_prefixes": exempt,
        "deliberately_unbuilt_resources": unbuilt,
        "fields": out["fields"],
        "conventions": {"tokens": out["tokens"]},
        "decisions_requiring_nothing": none,
        "decisions_not_yet_written": todo,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    try:
        checklist = build(DOC.read_text())
    except DocError as e:
        print(f"architecture-decisions.md: {e}")
        return 1
    rendered = json.dumps(checklist, indent=2, ensure_ascii=False) + "\n"
    counts = (f"{len(checklist['resources'])} objects, {len(checklist['state_machines'])} lifecycles, "
              f"{len(checklist['event_families'])} event families, {len(checklist['endpoints'])} endpoints, "
              f"{len(checklist['fields'])} fields, {len(checklist['conventions']['tokens'])} conventions; "
              f"{len(checklist['decisions_requiring_nothing'])} decisions require nothing, "
              f"{len(checklist['decisions_not_yet_written'])} not yet written")
    if args.check:
        if not OUT.exists() or OUT.read_text() != rendered:
            print("architecture-spec.json is stale: run scripts/gen_architecture_checklist.py")
            return 1
        print(f"architecture checklist is current ({counts})")
        return 0
    OUT.write_text(rendered)
    print(f"wrote {OUT.relative_to(ROOT)} ({counts})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
