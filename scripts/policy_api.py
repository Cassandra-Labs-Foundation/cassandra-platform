"""Compile policy inputs from the banking API. No transport operation is created.

The EVENTS input cell is the authoring surface. Source selectors are part of
the identity of a fact, even when two facts share a field in the same row.
Only that cell and generated action guidance change. The inverse gives
existing consumers the same transport fields, triggers, clocks and outcomes.
"""
from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=2)
def _load(spec: Path, migration: Path, spec_version, migration_version):
    import parse_core_api
    import spec_io

    data, _ = parse_core_api.build(spec_io.load_spec(spec),
                                  json.loads(migration.read_text()) if migration.exists() else None)
    if not data.get("policy_api"):
        raise ValueError(f"{spec} must define x-policy-api for policy generation")
    return data


def vocabulary(root: Path) -> dict:
    """Always use the source in the selected checkout, even before its first rebuild."""
    spec = Path(root) / "core/core-api.yaml"
    migration = Path(root) / "vocab-migration.json"
    return _load(spec, migration, spec.stat().st_mtime_ns,
                 migration.stat().st_mtime_ns if migration.exists() else None)


# The array suffix belongs to the mention, not to the underlying fact.
MENTION = re.compile(r"`([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+)(\[\])?`(?:[ \t]+`from ([^`\n]+)`)?")
GUIDANCE = re.compile(r"\n<!-- policy-api:start -->\n(?:[^\n]*\n)*?<!-- policy-api:end -->\n")


def identity(row: dict):
    return row["policy"], row["control_id"], row["trigger_event"]


def signature(row: dict):
    return (*identity(row), tuple(sorted(row["required_inputs"])))


class Contract:
    def __init__(self, api: dict):
        if api["version"] != 1:
            raise ValueError("Unsupported policy API version")
        self.api = api
        self.forward = {}
        self.inverse = {}
        self.fields = set()
        self.stages = {}
        self.producers = {}
        self.layouts = {}
        prefixes = [re.escape(obj["prefix"]) for obj in api["objects"].values()]
        self.shared = re.compile(r"\b(?:" + "|".join(prefixes) + r")\.[a-z0-9_]+")
        for obj in api["objects"].values():
            for field, definition in obj["fields"].items():
                path = f"{obj['prefix']}.{field}"
                if path in self.fields or not definition["sources"]:
                    raise ValueError(f"Ambiguous or empty field {path}")
                self.fields.add(path)
                for selector, source in definition["sources"].items():
                    self._bind(source, path, selector)
        # An older spelling still identifies the original caller's fact. Keep
        # its provenance distinct even when the new source is itself direct.
        for source, target in api["source_aliases"].items():
            if target in api["source_aliases"]:
                raise ValueError(f"Chained policy alias {source}")
            path = self.forward.get(target, (target, None))[0]
            self._bind(source, path, source.replace(".", "/"))
        for writer, write in api["writes"].items():
            if not (write.get("layouts") or write.get("lifecycle")):
                raise ValueError(f"Missing layout for {writer}")
            for name, layout in write.get("layouts", {}).items():
                keys = layout["key"] or []
                if isinstance(keys, str):
                    keys = [keys]
                if (name in self.layouts or not layout["roles"] or not layout["fields"]
                        or not set(keys).issubset(layout["fields"])):
                    raise ValueError(f"Invalid or duplicate layout {name}")
                self.layouts[name] = writer
        for row in api["producers"]:
            key = signature(row)
            if key in self.producers:
                raise ValueError(f"Duplicate producer assignment {key}")
            self.producers[key] = {
                group: [{"layout": name, "write": self.layouts[name]} for name in row[group]]
                for group in ("automatic", "chains", "ledger") if group in row
            }
        for stage in api["stages"]:
            stages = self.stages.setdefault(identity(stage), [])
            if not stage["required_inputs"] or any(signature(s) == signature(stage) for s in stages):
                raise ValueError(f"Invalid or duplicate action gate {stage}")
            stages.append(stage)

    def _bind(self, source, path, selector):
        if source in self.forward or (path, selector) in self.inverse or not selector:
            raise ValueError(f"Ambiguous policy binding {source} -> {path} from {selector}")
        self.forward[source] = (path, selector)
        self.inverse[path, selector] = source

    def project(self, source: str) -> dict:
        path, selector = self.forward.get(source, (source, None))
        return {"source": source, "path": path, "selector": selector}

    def restore(self, text: str) -> str:
        def resolve(match):
            path, suffix, selector = match.groups()
            if selector is None:
                if path in self.fields:
                    raise ValueError(f"Missing source selector for {path}")
                return match[0]
            if (path, selector) not in self.inverse:
                raise ValueError(f"Unknown policy field or selector {path} from {selector}")
            return f"`{self.inverse[path, selector]}{suffix or ''}`"

        text = GUIDANCE.sub("", text)
        if "<!-- policy-api:" in text:
            raise ValueError("Malformed generated policy guidance")
        restored = MENTION.sub(resolve, text)
        invalid = self.shared.search(restored)
        if invalid:
            raise ValueError(f"Unknown or malformed shared field {invalid[0]}")
        return restored

    def project_cell(self, text: str) -> str:
        def replace(match):
            source, suffix, _ = match.groups()
            if source not in self.forward:
                return match[0]
            path, selector = self.forward[source]
            return f"`{path}{suffix or ''}` `from {selector}`"

        return MENTION.sub(replace, text)

    def describe(self, event: dict, rule: dict):
        """Join on policy-qualified semantics, never on a mutable row number."""
        sources = rule["required_inputs"]
        event["policy_inputs"] = [self.project(s) for s in sources]
        event["producers"] = self.producers.get(signature(rule), {})
        matches = [s for s in self.stages.get(identity(rule), ())
                   if set(s["required_inputs"]).issubset(sources)]
        if len(matches) > 1:
            raise ValueError(f"Ambiguous action requirements for {signature(rule)}")
        event["action_gate"] = matches[0] if matches else None
        if matches:
            requirements = matches[0].get("prerequisites", {})
            if (not set(requirements.get("inputs", ())).issubset(sources)
                    or not set(requirements.get("outcomes", ())).issubset(rule["produced_events"])
                    or ("trigger_status" in requirements
                        and event["trigger"]["status"] != requirements["trigger_status"])):
                raise ValueError(f"Missing action prerequisites for {identity(rule)}")


def transport_markdown(markdown: str, root: Path) -> str:
    return Contract(vocabulary(root)["policy_api"]).restore(markdown)


def guidance(stage: dict) -> str:
    start = stage["begin"] or "Keep the opening prerequisite in place"
    protect = " Maintain immediate protection." if stage["protect"] else ""
    exception = stage.get("protective_outcome")
    outcome = f" {exception['requires']}." if exception else ""
    return (f"- **Before {stage['act']}** {start}.{protect} "
            f"{stage['reason']}.{outcome}")


def compile_policy(markdown: str, root: Path, slug: str, *, inventory: list | None = None) -> str:
    import extract_controls as controls

    data = vocabulary(root)
    contract = Contract(data["policy_api"])
    source = contract.restore(markdown)
    result = []
    # A policy may span several files, particularly the shared controls.
    ids = {heading["id"] for heading in controls.CONTROL_HEADING_RE.finditer(source)}
    pending = {signature(s) for s in contract.api["stages"]
               if s["policy"] == slug and s["control_id"] in ids}
    pos = 0
    headings = list(controls.ANY_H2_RE.finditer(source))
    for index, heading in enumerate(headings):
        match = controls.CONTROL_HEADING_RE.match(source, heading.start())
        if not match:
            continue
        end = headings[index + 1].start() if index + 1 < len(headings) else len(source)
        body = source[match.end():end]
        section = controls.split_sections(body).get("events", "")
        lines = section.splitlines(keepends=True)
        rows = [i for i, line in enumerate(lines) if line.lstrip().startswith("|")]
        columns = controls.event_columns(lines[rows[0]]) if rows else {}
        if (len(rows) < 3 or set(columns.values()) != {"trigger", "inputs", "outputs", "within"}
                or any(len(cells) != 4 or not all(cells)
                       for cells in (controls.event_cells(lines[i]) for i in rows))
                or any(not re.fullmatch(r":?-{3,}:?", cell)
                       for cell in controls.event_cells(lines[rows[1]]))):
            raise ValueError(f"Incomplete EVENTS table in {slug} {match['id']}")
        events = controls.parse_events_table(section)
        rules = controls.normalize_rules(match["id"], slug, events,
                                         set(data["event_types"]), set(data["task_types"]))
        if inventory is not None:
            inventory.extend(rules)
        notes = []
        for event, rule in zip(events, rules, strict=True):
            contract.describe(event, rule)
            if event["action_gate"]:
                stage = event["action_gate"]
                if signature(stage) not in pending:
                    raise ValueError(f"Duplicate action gate for {identity(rule)}")
                pending.remove(signature(stage))
                notes.append(guidance(stage))
        # Retain leading pipe and whitespace when replacing the input cell.
        column = next(i + 1 for i, role in columns.items() if role == "inputs")
        for i in rows[2:]:
            cells = lines[i].split("|")
            cells[column] = contract.project_cell(cells[column])
            lines[i] = "|".join(cells)
        if notes:
            lines[rows[-1]] += "\n<!-- policy-api:start -->\n" + "\n".join([
                "**Action checks**", "",
                "Keep the original deadlines, alerts and independent approval. "
                "Review status alone never authorizes action.", "",
                *notes, "<!-- policy-api:end -->", "",
            ])
        start = match.end() + body.index(section)
        result.extend((source[pos:start], "".join(lines)))
        pos = start + len(section)
    if not result:
        raise ValueError(f"No controls with EVENTS in {slug}")
    if pending:
        raise ValueError(f"Missing required action checks in {slug}: {sorted(pending, key=str)}")
    result.append(source[pos:])
    compiled = "".join(result)
    if contract.restore(compiled) != source:
        raise ValueError(f"Lossy policy projection for {slug}")
    return compiled


def validate_policy(markdown: str, root: Path, slug: str) -> None:
    if compile_policy(markdown, root, slug) != markdown:
        raise ValueError(f"Outdated policy API bindings or action guidance in {slug}")
