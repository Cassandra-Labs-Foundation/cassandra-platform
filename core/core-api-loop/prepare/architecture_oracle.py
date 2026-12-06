#!/usr/bin/env python3
"""
architecture_oracle.py — Coverage oracle for the system architecture (IMMUTABLE eval harness).

The second of the two coverage oracles. Where control_oracle.py checks that the spec covers
what the *policies* demand, this checks that the spec covers what the *architecture* mandates.

It diffs core-api-loop/prepare/architecture-spec.json (GENERATED since 2026-12-05 by
scripts/gen_architecture_checklist.py from the `requires` blocks in
core/architecture-decisions.md) against a candidate's parsed core-vocabulary.json
and returns the list of uncovered architectural elements across five categories:

  * resources       — a named resource must exist as a parsed entity (snake name)
  * state_machines  — a named state machine must exist AND cover its required states
  * event_families  — at least one event must exist under the required dotted prefix
  * endpoints       — a method+path must exist (path params normalized, e.g. {id} -> {})
  * fields          — a specific dotted field path must exist
  * conventions     — representative cross-cutting tokens (idempotency_key, request_id, ...)
                      appear as a substring of some field path (soft signals)

Two things are NOT gaps (added 2026-12-05, approved by Lorenzo, after the August restructure
made `paths:` the route table and moved unbuilt design endpoints to `x-proposed-paths`):

  * planned   — a required endpoint that is declared under `x-proposed-paths`. The spec says it
                is designed and not built, which is true, so it is reported separately.
  * excluded  — derived endpoints of a resource the checklist lists under
                `deliberately_unbuilt_resources` (lending; see the repo CLAUDE.md).

scripts/check_spec_architecture.py holds both the gaps and the planned list to a shrink-only
baseline, so neither can grow unnoticed.

The candidate vocab is produced by reusing scripts/parse_core_api.py (no reimplementation).
The agent must never edit this file without the owner's explicit yes, and nobody edits
architecture-spec.json: change the decisions document and regenerate.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
SCRIPTS_DIR = os.path.join(REPO_ROOT, "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import parse_core_api   # noqa: E402
import endpoint_rules    # noqa: E402  (derives per-resource REST surface)

try:
    import yaml  # noqa: E402
except ModuleNotFoundError:  # pragma: no cover
    sys.exit("error: PyYAML not installed. Use core-api-loop/.venv "
             "(pip install -r core-api-loop/requirements.txt).")

DEFAULT_SPEC_CHECKLIST = os.path.join(HERE, "architecture-spec.json")


def parse_vocab(spec_path: str, migration_path: str | None) -> dict:
    spec = yaml.safe_load(open(spec_path).read())
    migration_doc = None
    if migration_path and os.path.exists(migration_path):
        migration_doc = json.load(open(migration_path))
    vocab, _warnings = parse_core_api.build(spec, migration_doc)
    return vocab


def _norm_path(path: str) -> str:
    """Normalize an endpoint path for matching: lowercase, strip trailing slash,
    collapse every {param} to {} so {id} and {instance_id} compare equal."""
    p = re.sub(r"\{[^}]*\}", "{}", path.strip().lower())
    if len(p) > 1 and p.endswith("/"):
        p = p[:-1]
    return p


def _names_fields(schema, doc: dict, depth: int = 0) -> bool:
    """True when a schema says what is in it: it has named properties, or it points ($ref) at a
    component that does, or it is an array / combination of such. A bare `{type: object}` does
    not count, so a gap cannot be closed by writing an empty shape."""
    if not isinstance(schema, dict) or depth > 8:
        return False
    ref = schema.get("$ref")
    if isinstance(ref, str):
        node = doc
        for part in ref.lstrip("#/").split("/"):
            node = node.get(part) if isinstance(node, dict) else None
        return _names_fields(node, doc, depth + 1)
    if schema.get("properties"):
        return True
    if schema.get("type") == "array":
        return _names_fields(schema.get("items"), doc, depth + 1)
    for key in ("allOf", "oneOf", "anyOf"):
        if any(_names_fields(s, doc, depth + 1) for s in schema.get(key) or []):
            return True
    return False


def _content_names_fields(node, doc: dict) -> bool:
    return any(_names_fields((media or {}).get("schema"), doc)
               for media in ((node or {}).get("content") or {}).values())


def _contract_gaps(doc: dict) -> list:
    """Every existing operation must carry a contract: a success (2xx) response whose schema names
    its fields (or a 204), and for write methods a requestBody whose schema names its fields. An
    uncontracted endpoint is a scored gap so the loop (and the build gate) can't let contracts
    silently regress. Tightened 2026-12-05: an empty object schema and an error-only response no
    longer count."""
    gaps = []
    for path, methods in (doc.get("paths") or {}).items():
        for m, op in (methods or {}).items():
            if m.lower() not in ("get", "post", "put", "patch", "delete") or not isinstance(op, dict):
                continue
            responses = op.get("responses") or {}
            has_resp = "204" in responses or any(
                str(code).startswith("2") and _content_names_fields(r, doc)
                for code, r in responses.items())
            needs_body = m.lower() in ("post", "put", "patch")
            missing = []
            if needs_body and not _content_names_fields(op.get("requestBody"), doc):
                missing.append("requestBody")
            if not has_resp:
                missing.append("response schema")
            if missing:
                gaps.append({"category": "contract", "element": f"{m.upper()} {path}",
                             "decision": "D12/D16", "detail": "missing " + ", ".join(missing)})
    return gaps


def evaluate(vocab: dict, checklist: dict, doc: dict | None = None) -> dict:
    # --- index the parsed vocab -------------------------------------------------
    entity_names = {e["name"] for e in vocab.get("entities", [])}
    sm_index = {sm["name"]: set(sm.get("states") or []) for sm in vocab.get("state_machines", [])}
    event_prefixes = {e["name"].split(".", 1)[0] for e in vocab.get("events", [])}
    field_paths = {f["path"] for f in vocab.get("fields", []) if f.get("path")}
    endpoint_set = {(ep["method"].upper(), _norm_path(ep["path"])) for ep in vocab.get("endpoints", [])}

    gaps: list[dict] = []
    planned: list[dict] = []
    covered = 0

    # Endpoints the spec declares as designed-but-unbuilt, and resources that are unbuilt on purpose.
    proposed_set = {
        (m.upper(), _norm_path(path))
        for path, methods in ((doc or {}).get("x-proposed-paths") or {}).items()
        for m in (methods or {}) if m.lower() in ("get", "post", "put", "patch", "delete")
    }
    unbuilt = {u["resource"] for u in checklist.get("deliberately_unbuilt_resources", [])}
    excluded = 0

    def missing_endpoint(entry: dict, is_planned: bool) -> None:
        (planned if is_planned else gaps).append(entry)

    # --- resources --------------------------------------------------------------
    for r in checklist.get("resources", []):
        if r["name"] in entity_names:
            covered += 1
        else:
            gaps.append({"category": "resource", "element": r["name"],
                         "decision": r.get("decision"), "detail": "no parsed entity with this name"})

    # --- state machines ---------------------------------------------------------
    for sm in checklist.get("state_machines", []):
        have = sm_index.get(sm["name"])
        required = set(sm.get("states") or [])
        if have is None:
            gaps.append({"category": "state_machine", "element": sm["name"],
                         "decision": sm.get("decision"), "detail": "state machine absent"})
        elif not required <= have:
            gaps.append({"category": "state_machine", "element": sm["name"],
                         "decision": sm.get("decision"),
                         "detail": f"missing states {sorted(required - have)}"})
        else:
            covered += 1

    # --- event families ---------------------------------------------------------
    for ef in checklist.get("event_families", []):
        if ef["prefix"] in event_prefixes:
            covered += 1
        else:
            gaps.append({"category": "event_family", "element": ef["prefix"] + ".*",
                         "decision": ef.get("decision"), "detail": "no events under this prefix"})

    # --- endpoints (architecture-mandated specials + DERIVED per-resource REST) --
    # (a) architecture-mandated special endpoints (payment hub, sandbox sims, entity
    #     creation, etc.) — explicit in the checklist.
    for ep in checklist.get("endpoints", []):
        key = (ep["method"].upper(), _norm_path(ep["path"]))
        if key in endpoint_set:
            covered += 1
        else:
            missing_endpoint({"category": "endpoint", "element": f"{ep['method'].upper()} {ep['path']}",
                              "decision": ep.get("decision"),
                              "detail": "architecture-mandated endpoint absent"}, key in proposed_set)

    # (b) DERIVED per-resource REST — a resource's endpoints are a consequence of the resource
    #     existing, so they are load-bearing: deleting them opens a gap.
    mode = checklist.get("endpoint_derivation", "stateful")
    required, plural_map = endpoint_rules.derive_required(vocab, mode)
    for req in required:
        if req["resource"] in unbuilt:
            excluded += 1
            continue
        if req["kind"] == "rest":
            key = (req["method"], _norm_path(req["path"]))
            if key in endpoint_set:
                covered += 1
            else:
                missing_endpoint({"category": "endpoint", "element": f"{req['method']} {req['path']}",
                                  "decision": f"REST({req['resource']})",
                                  "detail": "resource REST endpoint absent"}, key in proposed_set)
        else:  # lifecycle: any POST under /P/{id}/...
            prefix = _norm_path(req["path"]) + "/"
            if any(m == "POST" and p.startswith(prefix) for (m, p) in endpoint_set):
                covered += 1
            else:
                missing_endpoint({"category": "endpoint", "element": f"POST {req['path']}/<action>",
                                  "decision": f"lifecycle({req['resource']})",
                                  "detail": "stateful resource has no transition/action endpoint"},
                                 any(m == "POST" and p.startswith(prefix) for (m, p) in proposed_set))

    # endpoints with no backing resource and not an exempt non-resource prefix -> reported as
    # orphans (informational; not gated — the complexity term handles genuine orphans).
    exempt = set(checklist.get("endpoint_exempt_prefixes", []))
    special_segs = {endpoint_rules.first_segment(ep["path"]) for ep in checklist.get("endpoints", [])}
    all_plurals = endpoint_rules.all_resource_plurals(vocab)  # attribute to ANY resource, not just in-scope
    endpoint_orphans = sorted({
        f"{m} {p}" for (m, p) in endpoint_set
        if endpoint_rules.first_segment(p) not in all_plurals
        and endpoint_rules.first_segment(p) not in exempt
        and endpoint_rules.first_segment(p) not in special_segs
    })

    # --- fields -----------------------------------------------------------------
    for f in checklist.get("fields", []):
        if f["path"] in field_paths:
            covered += 1
        else:
            gaps.append({"category": "field", "element": f["path"],
                         "decision": f.get("decision"), "detail": "field path absent"})

    # --- conventions (soft) -----------------------------------------------------
    doc_norm = re.sub(r"[-_]", "", json.dumps(doc).lower()) if doc is not None else ""
    for tok in checklist.get("conventions", {}).get("tokens", []):
        needle = tok["token"]
        # satisfied if it appears as a field path OR (separator/case-insensitively) anywhere in the
        # spec doc — e.g. the Error/Pagination components or the Idempotency-Key parameter.
        if any(needle in p for p in field_paths) or re.sub(r"[-_]", "", needle.lower()) in doc_norm:
            covered += 1
        else:
            gaps.append({"category": "convention", "element": needle,
                         "decision": tok.get("decision"),
                         "detail": "convention not present in spec"})

    # --- contract completeness (existing operations must be contracted) ---------
    if doc is not None:
        gaps.extend(_contract_gaps(doc))

    total = covered + len(gaps) + len(planned)
    return {
        "checklist_elements": total,
        "covered": covered,
        "uncovered_count": len(gaps),
        "gaps": gaps,
        "planned_count": len(planned),
        "planned": planned,
        "excluded_count": excluded,
        "endpoint_orphans": endpoint_orphans,
        "by_category": {
            cat: sum(1 for g in gaps if g["category"] == cat)
            for cat in ("resource", "state_machine", "event_family", "endpoint", "field",
                        "convention", "contract")
        },
    }


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("-s", "--spec", default=os.path.join(REPO_ROOT, "core", "core-api.yaml"))
    ap.add_argument("-m", "--migration", default=os.path.join(REPO_ROOT, "vocab-migration.json"))
    ap.add_argument("-c", "--checklist", default=DEFAULT_SPEC_CHECKLIST)
    ap.add_argument("--json", action="store_true", help="Emit JSON only.")
    args = ap.parse_args(argv)

    checklist = json.load(open(args.checklist))
    vocab = parse_vocab(args.spec, args.migration)
    raw = yaml.safe_load(open(args.spec).read())
    doc = raw if isinstance(raw, dict) and raw.get("openapi") else None
    result = evaluate(vocab, checklist, doc)

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(f"checklist elements  : {result['checklist_elements']}")
        print(f"covered             : {result['covered']}")
        print(f"UNCOVERED (arch gap): {result['uncovered_count']}")
        print(f"planned (proposed)  : {result['planned_count']}")
        print(f"excluded (unbuilt)  : {result['excluded_count']}")
        print(f"  by category       : {json.dumps(result['by_category'])}")
        if result["gaps"]:
            print("  gaps:")
            for g in result["gaps"]:
                print(f"    [{g['category']:13}] {g['element']:42} ({g['decision']}) — {g['detail']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
