#!/usr/bin/env python3
"""Parse core-api.yaml (+ vocab-migration.json) into core-vocabulary.json.

core-api.yaml is an **OpenAPI 3** document (migrated from the original bespoke flat format).
build() auto-detects the `openapi:` key and adapts it to the internal spec shape via
openapi_to_spec() — components/schemas -> resources + flat fields, x-event-types / x-task-types /
x-state-machines -> the corresponding sections, paths -> endpoints. A legacy bespoke spec (with
top-level resources/fields/...) is still parsed directly. Either source yields the same
core-vocabulary.json shape consumed by .skills/vocabulary/scripts/extract_vocabulary.py.

Sources
-------
core-api.yaml          meta, resources (states + properties), fields
                       (flat dotted tokens), event_types (verbs),
                       task_types, state_machines, endpoints — and the
                       registries: x-events (code -> {subject, type}),
                       x-tasks, x-task-map. The spec is the single
                       source of registered event codes.
vocab-migration.json   the historical migration record. Read ONLY for
                       provisional_fields (policy field tokens not yet
                       registered). Its event/task tokens were stamped
                       into the spec by core-api-loop/migrate/
                       author_events.py and are ignored when the spec
                       carries x-events (a legacy spec without x-events
                       still falls back to it, with a warning).

Mapping
-------
entities        one per resource (schema fields) + one per flat-field
                prefix (vocabulary fields).
fields          resource properties (entity = schema name) + flat
                fields (entity = prefix).
events          every x-events entry; name is the code policies cite,
                entity is the subject, description names the canonical
                event_type verb.
endpoints       one row per path+method, summary = operation id.
state_machines  from the spec's state_machines section.
plugins         none in the minimal spec.

Extra keys (ignored by the renderer, kept for tooling):
task_types, tasks (from x-tasks + x-task-map), provisional_fields
(migration field refs not registered in the spec).

Usage:
    python3 scripts/parse_core_api.py [-s core-api.yaml]
        [-m vocab-migration.json] [-o core-vocabulary.json]
"""

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import yaml
import spec_io
from generated import write_catalogue

PARSER_VERSION = "0.2.0"

SNAKE_RE = re.compile(r"(?<!^)(?=[A-Z])")


def snake(name: str) -> str:
    return SNAKE_RE.sub("_", name).lower()


def field_record(entity, field, ftype, fmt=None):
    if fmt:
        ftype = f"{ftype} ({fmt})"
    return {
        "path": f"{entity}.{field}",
        "field": field,
        "entity": entity,
        "type": ftype,
        "required": False,
        "nullable": True,
        "description": "",
        "enum_values": None,
        "pii": False,
        "is_computed": False,
        "computed": None,
        "plugin": None,
        "freshness": None,
        "is_state_machine": False,
        "bound_controls": [],
    }


def build(spec, migration_doc):
    policy_api = spec.get("x-policy-api")
    if isinstance(spec, dict) and spec.get("openapi"):   # OpenAPI 3 source -> adapt to bespoke
        spec = openapi_to_spec(spec)
    resources = spec.get("resources") or {}
    flat_fields = spec.get("fields") or {}
    event_types = set(spec.get("event_types") or [])
    task_types = spec.get("task_types") or []
    state_machines = spec.get("state_machines") or {}
    endpoints_in = spec.get("endpoints") or {}
    migration = (migration_doc or {}).get("migration") or {}

    warnings = []

    # The spec's x-events / x-tasks / x-task-map registries are authoritative
    # (stamped once by core-api-loop/migrate/author_events.py, hand-owned
    # since). A spec without them is an error, not a fallback — the silent
    # fallback would be the frozen demand-side snapshot this parser was once
    # limited to, which is exactly the drift this pipeline exists to prevent.
    events_in = spec.get("events")
    tasks_in = spec.get("tasks")
    task_map = spec.get("task_map")
    if events_in is None or tasks_in is None or task_map is None:
        sys.exit("spec carries no x-events/x-tasks/x-task-map registries — "
                 "run core/core-api-loop/migrate/author_events.py to stamp them.")

    # --- fields ---------------------------------------------------------
    fields = []
    registered_paths = set()
    for rname, rspec in sorted(resources.items()):
        for pname, pspec in sorted((rspec.get("properties") or {}).items()):
            pspec = pspec or {}
            rec = field_record(rname, pname, pspec.get("type", "string"),
                               pspec.get("format"))
            # Policies cite snake_case paths (account.id), so register the
            # path that way; entity stays CamelCase for renderer grouping.
            rec["path"] = f"{snake(rname)}.{pname}"
            fields.append(rec)
            registered_paths.add(rec["path"])
    for token, ftype in sorted(flat_fields.items()):
        prefix, _, rest = token.partition(".")
        rec = field_record(prefix, rest, ftype or "string")
        rec["path"] = token
        fields.append(rec)
        registered_paths.add(token)

    # --- entities -------------------------------------------------------
    sm_names = set(state_machines)
    entities = []
    for rname, rspec in sorted(resources.items()):
        props = rspec.get("properties") or {}
        entities.append({
            "name": snake(rname),
            "schema_name": rname,
            "field_count": len(props),
            "computed_field_count": 0,
            "state_machine_field": "status" if rname in sm_names and "status" in props else None,
            "events": [],
            "control_refs": [],
            "retention": rspec.get("retention"),
            "kind": rspec.get("kind"),
        })
    prefix_counts = {}
    for token in flat_fields:
        prefix_counts[token.partition(".")[0]] = prefix_counts.get(token.partition(".")[0], 0) + 1
    resource_snakes = {snake(r) for r in resources}
    for prefix, count in sorted(prefix_counts.items()):
        if prefix in resource_snakes:
            continue
        entities.append({
            "name": prefix,
            "schema_name": prefix,
            "field_count": count,
            "computed_field_count": 0,
            "state_machine_field": None,
            "events": [],
            "control_refs": [],
            "retention": None,
            "kind": "vocabulary",
        })

    # --- events ---------------------------------------------------------
    events = []
    for code, entry in sorted(events_in.items()):
        etype = entry.get("type", "")
        if etype not in event_types:
            warnings.append(f"event code {code!r} uses unregistered event_type {etype!r}")
        events.append({
            "name": code,
            "code": code,
            "entity": entry.get("subject", ""),
            "description": f"canonical event_type: `{etype}`",
        })

    # --- endpoints ------------------------------------------------------
    endpoints = []
    for path, methods in sorted(endpoints_in.items()):
        for method, op_id in sorted((methods or {}).items()):
            endpoints.append({
                "method": method.upper(),
                "path": path,
                "summary": op_id,
                "control_refs": [],
                "audit_events": [],
                "request_schema": None,
                "response_schema": None,
            })

    # --- state machines ---------------------------------------------------
    sms = []
    for name, states in sorted(state_machines.items()):
        props = (resources.get(name) or {}).get("properties") or {}
        sms.append({
            "name": name,
            "field": "status" if "status" in props else "",
            "states": list(states or []),
        })

    # --- tasks (extra, not rendered) --------------------------------------
    tasks = []
    for token, entry in sorted(tasks_in.items()):
        ttype = entry.get("type", "")
        if ttype not in set(task_types):
            warnings.append(f"task token {token!r} uses unregistered task_type {ttype!r}")
        rec = {"name": token, "subject": entry.get("subject", ""), "type": ttype}
        timer_of = entry.get("timer_of") or entry.get("timer")
        if timer_of:
            rec["timer_of"] = timer_of if timer_of != "due_at" else None
            rec["is_timer"] = True
        tasks.append(rec)
    for tname, entry in sorted(task_map.items()):
        tasks.append({"name": tname, "subject": entry.get("subject", ""),
                      "type": entry.get("type", ""), "source": "task_map"})

    # --- subject registry --------------------------------------------------
    subjects = sorted(
        {e.get("subject") for e in events_in.values() if e.get("subject")}
        | {e.get("subject") for e in tasks_in.values() if e.get("subject")}
        | {e.get("subject") for e in task_map.values() if e.get("subject")}
    )

    # --- provisional fields (extra, not rendered) --------------------------
    provisional = sorted({
        entry.get("ref") or token
        for token, entry in migration.items()
        if entry.get("as") == "field"
        and (entry.get("ref") or token) not in registered_paths
    })

    # Canonicalize every field path + event code to the dotted form under BOTH grammars (event
    # object.property.action / timer object.[qualifier.]task_type.due_at), so core-vocabulary.json —
    # the single source of registered codes — is the canonical form every downstream consumer
    # (controls, DESIGN_NOTES, oracles) matches against. The fused spellings never escape the parser.
    try:
        import code_format  # scripts/ is on sys.path for every caller
        _acts, _tts = set(spec.get("event_types") or []), set(task_types)
        for _f in fields:
            _cp = code_format.canonical_code(_f["path"], _acts, _tts)
            if _cp != _f["path"]:
                _f["path"] = _cp
                _f["field"] = _cp.split(".", 1)[1] if "." in _cp else _cp
        for _e in events:
            for _k in ("code", "name"):
                if _e.get(_k):
                    _e[_k] = code_format.canonical_code(_e[_k], _acts, _tts)
    except Exception:  # pragma: no cover — never let canonicalization break parsing
        pass

    meta_in = spec.get("meta") or {}
    out = {
        "meta": {
            "spec_title": meta_in.get("spec_title", "Unknown spec"),
            "spec_version": str(meta_in.get("spec_version", "?")),
            "parser_version": PARSER_VERSION,
            "parsed_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "note": meta_in.get("note"),
            "sources": (["core-api.yaml"]
                        + (["vocab-migration.json (provisional-field record)"]
                           if migration_doc else [])),
        },
        "stats": {
            "entities": len(entities),
            "fields": len(fields),
            "computed_fields": 0,
            "events": len(events),
            "endpoints": len(endpoints),
            "state_machines": len(sms),
            "plugins": 0,
            "task_types": len(task_types),
            "tasks": len(tasks),
            "provisional_fields": len(provisional),
        },
        "entities": entities,
        "fields": fields,
        "events": events,
        "endpoints": endpoints,
        "state_machines": sms,
        "plugins": [],
        "task_types": list(task_types),
        "event_types": list(spec.get("event_types") or []),
        "subjects": subjects,
        "tasks": tasks,
        "provisional_fields": provisional,
    }
    if policy_api is not None:
        from policy_api import Contract
        Contract(policy_api)  # Reject ambiguous selectors and dangling layout references.
        out["policy_api"] = policy_api
    return out, warnings


def openapi_to_spec(doc):
    """Adapt an OpenAPI 3 document to the bespoke spec dict build() expects.

    core-api.yaml is an OpenAPI 3 document (migrated from the bespoke flat format). Every
    components/schema is a resource (x-kind != 'vocabulary') or a flat-vocabulary prefix
    (x-kind == 'vocabulary'); events/tasks/state-machines/meta live in x- extensions. This is
    the inverse of core-api-loop/migrate/convert.py and is verified lossless there.
    """
    schemas = (doc.get("components") or {}).get("schemas") or {}

    def rewrite_refs(obj):
        if isinstance(obj, dict):
            return {k: (v.replace("#/components/schemas/", "#/schemas/")
                        if k == "$ref" and isinstance(v, str) else rewrite_refs(v))
                    for k, v in obj.items()}
        if isinstance(obj, list):
            return [rewrite_refs(x) for x in obj]
        return obj

    def merged_props(key, sch, _seen=None):
        """Properties of a schema INCLUDING those inherited via allOf:[{$ref: Base}], so a member
        that factors shared fields into a base still exposes them under its own path (e.g.
        beneficiary.name survives when name moves to a PartyBase mixin). The member's own property
        wins over an inherited one. Without this, factoring would drop inherited paths and silently
        un-register every control citing them."""
        _seen = _seen or set()
        if key in _seen:
            return dict(sch.get("properties") or {})
        _seen = _seen | {key}
        props = dict(sch.get("properties") or {})
        for item in (sch.get("allOf") or []):
            if not isinstance(item, dict):
                continue
            ref = item.get("$ref")
            if isinstance(ref, str) and ref.startswith("#/components/schemas/"):
                base = schemas.get(ref.rsplit("/", 1)[-1])
                if base:
                    for p, ps in merged_props(ref.rsplit("/", 1)[-1], base, _seen).items():
                        props.setdefault(p, ps)
            for p, ps in (item.get("properties") or {}).items():
                props.setdefault(p, ps)
        return props

    resources, fields = {}, {}
    for key, sch in schemas.items():
        if sch.get("x-vocabulary") is False:
            continue  # API-plumbing schema (Error/Pagination/...) — not domain vocabulary
        if sch.get("x-kind") == "mixin":
            continue  # extracted base — its fields register via each member's flattened allOf
        props = merged_props(key, sch)
        if sch.get("x-kind") == "vocabulary":
            for prop, ps in props.items():
                fields[f"{key}.{prop}"] = ps.get("type") if isinstance(ps, dict) else ps
        else:
            rspec = {"kind": sch.get("x-kind")}
            if "x-states" in sch:
                rspec["states"] = sch["x-states"]
            if "x-retention" in sch:
                rspec["retention"] = sch["x-retention"]
            rspec["properties"] = {p: rewrite_refs(ps) for p, ps in props.items()}
            resources[key] = rspec

    endpoints = {}
    for path, methods in (doc.get("paths") or {}).items():
        endpoints[path] = {m: (op or {}).get("x-operation-id", (op or {}).get("operationId"))
                           for m, op in (methods or {}).items()}

    info = doc.get("info") or {}
    meta = {"spec_title": info.get("title"), "spec_version": info.get("version")}
    if info.get("x-note") is not None:
        meta["note"] = info["x-note"]
    if info.get("x-elements") is not None:
        meta["elements"] = info["x-elements"]

    out = {
        "meta": meta,
        "resources": resources,
        "fields": fields,
        "event_types": list(doc.get("x-event-types") or []),
        "task_types": list(doc.get("x-task-types") or []),
        "state_machines": doc.get("x-state-machines") or {},
        "endpoints": endpoints,
    }
    # The registries live in the spec (stamped by core-api-loop/migrate/
    # author_events.py). Absent keys stay absent so build() can distinguish
    # "no registry" (legacy spec -> migration fallback) from "empty registry".
    for spec_key, x_key in (("events", "x-events"), ("tasks", "x-tasks"),
                            ("task_map", "x-task-map")):
        if x_key in doc:
            out[spec_key] = doc[x_key] or {}
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    root = Path(__file__).resolve().parent.parent
    # The spec moved under core/ with the rest of the banking core; the migration map
    # and the generated vocabulary stay at the repo root, where both halves read them.
    ap.add_argument("-s", "--spec", default=str(root / "core" / "core-api.yaml"))
    ap.add_argument("-m", "--migration", default=str(root / "vocab-migration.json"))
    ap.add_argument("-o", "--output", default=str(root / "core-vocabulary.json"))
    args = ap.parse_args()

    try:
        spec = spec_io.load_spec(args.spec)
    except Exception as e:
        sys.exit(f"error: cannot read spec {args.spec}: {e}")
    migration_doc = None
    mpath = Path(args.migration)
    if mpath.exists():
        try:
            migration_doc = json.loads(mpath.read_text())
        except Exception as e:
            sys.exit(f"error: cannot parse migration file {mpath}: {e}")
    else:
        print(f"warning: {mpath} not found — provisional_fields will be empty",
              file=sys.stderr)

    out, warnings = build(spec, migration_doc)
    write_catalogue(args.output, out, "parsed_at")

    for w in warnings:
        print(f"warning: {w}", file=sys.stderr)
    s = out["stats"]
    print(json.dumps({
        "output": str(args.output),
        "spec": f"{out['meta']['spec_title']} v{out['meta']['spec_version']}",
        "stats": s,
        "warnings": len(warnings),
    }, indent=2))


if __name__ == "__main__":
    main()
