#!/usr/bin/env python3
"""
extract_controls.py — Build a structured catalogue of every control across the
Pynthia policies-and-procedures repo.

Walks each policy markdown file (Table-First / Design-Overlay v2 format), parses
each control section, and emits a single JSON document. For every control it
captures:

  - identity      : control_id, title, anchor, source policy + metadata
  - regulatory    : the WHY (Reg cite) bullet, including every hyperlink
  - system        : the SYSTEM BEHAVIOR prose
  - events        : the EVENTS table, row by row, decomposed into
                    trigger / inputs / outputs / deadline plus the raw codes
  - control_rules : the same EVENTS rows normalized into flat, DB-ready rule
                    records (trigger_event / required_inputs / produced_events /
                    deadline_timer / deadline_text) — the projection that feeds
                    `x-control-rules` in core-api.yaml and the Supabase
                    `control_rule` table
  - alerts        : the ALERTS/METRICS prose
  - api_references: every backticked dotted code used by the control, classified
                    against core-vocabulary.json (the Cassandra Banking Core API model)
                    as a registered event, a registered field, or an
                    unregistered "target" code not yet in the API spec.

Usage:
    python3 scripts/extract_controls.py                 # writes controls.json at repo root
    python3 scripts/extract_controls.py -o out.json     # custom output path
    python3 scripts/extract_controls.py --root /path     # custom repo root

The script is dependency-free (standard library only).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from generated import PROJECT_NAME, write_catalogue

from code_format import event_struct, timer_struct, canonical_code  # object.property.action + object.task_type.due_at

# --------------------------------------------------------------------------- #
# File discovery
# --------------------------------------------------------------------------- #

# Every authored policy lives under this one directory. Scoping the walk here is what keeps
# the extractor honest: core/ (architecture log, research, verifier), ui/, supabase/ and the
# rest are simply outside it, so no denylist has to keep pace with new top-level directories.
# Before this was scoped, any markdown anywhere in the repo was a candidate control source —
# and controls.json is auto-committed to main by extract-artifacts.yml with no review.
POLICY_ROOT_PARTS = ("compliance", "policies")

# Directory names that never contain authored policies, *within* the policy tree.
# references/ holds source material a policy cites (regulations, examiner guidance); .claude
# holds session git worktrees — full stale copies of the policy tree, which would double-count
# every policy and inflate the demand with phantom duplicates.
EXCLUDE_PATH_PARTS = {".git", ".claude", ".skills", ".cache", "references"}

# Top-level markdown files that are repo scaffolding, not policies.
EXCLUDE_FILENAMES = {
    "README.md", "SUMMARY.md", "STATUS.md", "NOTES.md", "prompt.md",
}
EXCLUDE_FILENAME_PREFIXES = ("README",)


def policy_root(root: str) -> str:
    """The one directory authored policies live under."""
    return os.path.join(root, *POLICY_ROOT_PARTS)


def find_policy_files(root: str) -> list[str]:
    """Return absolute paths to every authored policy markdown file.

    `root` is the repo root; the walk is scoped to the policy tree beneath it.
    """
    out: list[str] = []
    for dirpath, dirnames, filenames in os.walk(policy_root(root)):
        # prune excluded directories in-place so os.walk doesn't descend
        dirnames[:] = [d for d in dirnames if d not in EXCLUDE_PATH_PARTS]
        rel_parts = set(os.path.relpath(dirpath, policy_root(root)).split(os.sep))
        if rel_parts & EXCLUDE_PATH_PARTS:
            continue
        for fn in filenames:
            if not fn.endswith(".md") or fn.endswith(".status.md"):
                continue
            if fn in EXCLUDE_FILENAMES or fn.startswith(EXCLUDE_FILENAME_PREFIXES):
                continue
            out.append(os.path.join(dirpath, fn))
    return sorted(out)


# --------------------------------------------------------------------------- #
# Frontmatter + control parsing
# --------------------------------------------------------------------------- #

FRONTMATTER_RE = re.compile(r"^---\n(.*?)\n---\n", re.DOTALL)

# "## EP-01 — Title  {#anchor}"  (em-dash separator, optional anchor)
CONTROL_HEADING_RE = re.compile(
    r"^##[ \t]+"
    r"(?P<id>[A-Z]{2,5}-\d+[A-Za-z]?)"   # control id e.g. EP-01, FL-31, BS-02
    r"[ \t]*(?:—|–|-)[ \t]*"             # em/en/hyphen dash separator
    r"(?P<title>.+?)"                    # title (non-greedy)
    r"(?:[ \t]*\{#(?P<anchor>[^}]+)\})?" # optional {#anchor}
    r"[ \t]*$",
    re.MULTILINE,
)

# Any "## ..." heading — used to bound a control's body.
ANY_H2_RE = re.compile(r"^##[ \t]+.+$", re.MULTILINE)

# Bullet section labels inside a control body.
SECTION_LABELS = {
    "why": re.compile(r"\*\*WHY[^*]*:\*\*", re.IGNORECASE),
    "system_behavior": re.compile(r"\*\*SYSTEM BEHAVIOR:?\*\*", re.IGNORECASE),
    "events": re.compile(r"\*\*EVENTS:?\*\*", re.IGNORECASE),
    "alerts_metrics": re.compile(r"\*\*ALERTS\s*/\s*METRICS:?\*\*", re.IGNORECASE),
}

MARKDOWN_LINK_RE = re.compile(r"\[(?P<text>[^\]]+)\]\((?P<url>[^)]+)\)")
BACKTICK_RE = re.compile(r"`([^`]+)`")
# A dotted API-style code, e.g. eps.proposal.submitted, ach_transfer.amount
DOTTED_CODE_RE = re.compile(r"^[a-z][a-z0-9_]*(?:\.[a-z0-9_\[\]]+)+$")
STATUS_WORD_RE = re.compile(r"^[a-z][a-z0-9_]+$")


def parse_frontmatter(text: str) -> dict:
    m = FRONTMATTER_RE.match(text)
    meta: dict = {}
    if not m:
        return meta
    body = m.group(1)
    # lightweight YAML: only the simple scalar keys we care about
    for key in ("title", "owner", "version", "effective", "next_review"):
        km = re.search(rf"^{key}:[ \t]*(.+?)[ \t]*$", body, re.MULTILINE)
        if km:
            meta[key] = km.group(1).strip().strip('"').strip("'")
    return meta


def slug_from_path(root: str, path: str) -> str:
    # Relative to the POLICY root, not the repo root: the slug is the policy's own folder
    # name (`audit`), not the path that leads to it (`compliance/policies/audit`).
    rel = os.path.relpath(path, policy_root(root))
    parent = os.path.dirname(rel)
    return parent if parent and parent != "." else os.path.splitext(os.path.basename(rel))[0]


def split_sections(body: str) -> dict[str, str]:
    """Split a control body into the four labelled bullet sections."""
    # Find the char offset of each known label.
    hits: list[tuple[int, str]] = []
    for name, rx in SECTION_LABELS.items():
        m = rx.search(body)
        if m:
            hits.append((m.start(), name))
    hits.sort()
    sections: dict[str, str] = {}
    for i, (start, name) in enumerate(hits):
        end = hits[i + 1][0] if i + 1 < len(hits) else len(body)
        sections[name] = body[start:end].strip()
    return sections


def extract_codes(text: str) -> tuple[list[str], list[str]]:
    """Return (dotted_codes, status_words) found in backticks, in order, deduped."""
    dotted: list[str] = []
    statuses: list[str] = []
    seen_d, seen_s = set(), set()
    for raw in BACKTICK_RE.findall(text):
        tok = raw.strip()
        if DOTTED_CODE_RE.match(tok):
            base = tok.rstrip("[]")
            if base not in seen_d:
                seen_d.add(base)
                dotted.append(base)
        elif STATUS_WORD_RE.match(tok) and "_" in tok or tok in {
            "pending", "submitted", "rejected", "approved", "declined",
            "active", "closed", "open",
        }:
            if tok not in seen_s:
                seen_s.add(tok)
                statuses.append(tok)
    return dotted, statuses


def clean_label(cell: str) -> str:
    """Strip backtick codes and the punctuation fragments they leave behind."""
    txt = BACKTICK_RE.sub("", cell)          # drop `code` spans
    txt = txt.replace("→", " ")              # arrows only linked codes
    # tidy stray separators left at the edges of parentheticals
    txt = re.sub(r"\(\s*[,/;]+\s*", "(", txt)
    txt = re.sub(r"\s*[,/;]+\s*\)", ")", txt)
    # drop parentheticals that no longer contain any letters, e.g. "( )", "( / )"
    txt = re.sub(r"\(\s*[^A-Za-z)]*\s*\)", "", txt)
    txt = re.sub(r"\s+([,;])", r"\1", txt)   # space before comma/semicolon
    txt = re.sub(r"([,;])\s*\1", r"\1", txt)  # doubled comma/semicolon
    txt = re.sub(r"\(\s+", "(", txt)         # padding just inside "("
    txt = re.sub(r"\s+\)", ")", txt)         # padding just inside ")"
    txt = re.sub(r"\s{2,}", " ", txt)
    return txt.strip(" ,;/—–-")


def event_cells(line: str) -> list[str]:
    return [cell.strip() for cell in line.strip().removeprefix("|").removesuffix("|").split("|")]


def event_columns(line: str) -> dict[int, str]:
    """Keep authoring and extraction on the same column grammar."""
    header = [h.lower() for h in event_cells(line)]
    role_of: dict[int, str] = {}
    for i, h in enumerate(header):
        if "when" in h or "trigger" in h:
            role_of[i] = "trigger"
        elif "need" in h or "input" in h:
            role_of[i] = "inputs"
        elif "produc" in h or "output" in h or "logged" in h:
            role_of[i] = "outputs"
        elif "within" in h or "deadline" in h or "timing" in h:
            role_of[i] = "within"
    return role_of


def parse_events_table(section: str) -> list[dict]:
    """Parse the markdown EVENTS table into structured rows."""
    rows = [ln for ln in section.splitlines() if ln.strip().startswith("|")]
    if len(rows) < 2:
        return []
    role_of = event_columns(rows[0])

    events: list[dict] = []
    for line in rows[2:]:  # skip header + separator
        cells = event_cells(line)
        if not any(cells):
            continue
        trigger_cell = inputs_cell = outputs_cell = within_cell = ""
        for i, cell in enumerate(cells):
            role = role_of.get(i)
            if role == "trigger":
                trigger_cell = cell
            elif role == "inputs":
                inputs_cell = cell
            elif role == "outputs":
                outputs_cell = cell
            elif role == "within":
                within_cell = cell

        trig_codes, trig_status = extract_codes(trigger_cell)
        in_codes, _ = extract_codes(inputs_cell)
        out_codes, out_status = extract_codes(outputs_cell)
        within_codes, _ = extract_codes(within_cell)

        events.append({
            "trigger": {
                "label": clean_label(trigger_cell),
                "code": trig_codes[0] if trig_codes else None,
                "status": trig_status[0] if trig_status else None,
            },
            "inputs": [{"label": clean_label(inputs_cell), "codes": in_codes}]
            if inputs_cell else [],
            "outputs": [{
                "label": clean_label(outputs_cell),
                "codes": out_codes,
                "status": out_status[0] if out_status else None,
            }] if outputs_cell else [],
            "within": clean_label(within_cell),
            "within_timer_codes": within_codes,
            "all_codes": sorted(set(trig_codes + in_codes + out_codes + within_codes)),
        })
    return events


DEADLINE_ENFORCED_RE = re.compile(r"\(\s*enforced by[^)]*\)", re.IGNORECASE)


def id_collisions(controls):
    """control_ids that name more than one DISTINCT control.

    Distinguished from mere replication: shared controls (SC-01, SC-02) are
    copied verbatim into every policy that references them, which is expected
    and harmless. A COLLISION is one id carrying different titles, which means
    any downstream consumer keying on control_id resolves to whichever copy it
    happened to load last.
    """
    by_id = {}
    for c in controls:
        by_id.setdefault(c["control_id"], {})[c["title"]] = c["policy"]
    return {
        cid: [{"title": t, "policy": p} for t, p in sorted(titles.items())]
        for cid, titles in by_id.items()
        if len(titles) > 1
    }


def normalize_rules(control_id: str, policy: str, events: list[dict],
                    actions: set[str], task_types: set[str]) -> list[dict]:
    """Project parsed EVENTS rows into flat, DB-ready control_rule records.

    One record per EVENTS row: the trigger that opens the obligation, the inputs
    that must be present, the event(s) whose logging satisfies the control, and
    the deadline timer that bounds it. This is the shape `x-control-rules` (and
    the Supabase `control_rule` table) consume — the rule, not just the codes.

    Event codes are also decomposed into the canonical object.property.action
    primitives (against the registered action vocabulary) so the rule carries
    its structure, not just the raw string.
    """
    def cc(code):  # unified canonical form (event OR timer grammar)
        return canonical_code(code, actions, task_types) if code else code

    rules: list[dict] = []
    for ev in events:
        trigger = cc((ev.get("trigger") or {}).get("code"))
        required_inputs: list[str] = []
        for grp in ev.get("inputs", []):
            required_inputs.extend(cc(c) for c in grp.get("codes", []))
        produced_events: list[str] = []
        for grp in ev.get("outputs", []):
            produced_events.extend(cc(c) for c in grp.get("codes", []))
        timers = [cc(c) for c in ev.get("within_timer_codes", [])]
        deadline_text = DEADLINE_ENFORCED_RE.sub("", ev.get("within", "")).strip(" ,;—–-")
        produced = sorted(set(produced_events))
        rules.append({
            "control_id": control_id,
            "policy": policy,
            "trigger_event": trigger,
            "trigger": event_struct(trigger, actions) if trigger else None,
            "required_inputs": sorted(set(required_inputs)),
            "produced_events": produced,
            "produced": [event_struct(p, actions) for p in produced],
            "deadline_timer": timers[0] if timers else None,
            "deadline": timer_struct(timers[0], task_types) if timers else None,
            "deadline_text": deadline_text or None,
        })
    return rules


def _parser_vocabulary(vocab, source=None):
    from policy_api import Contract
    vocab = vocab or {}
    contract = Contract(vocab["policy_api"]) if vocab.get("policy_api") else None
    return contract, set(vocab.get("event_types", [])), set(vocab.get("task_types", [])), source


def _restore(contract, body: str, source) -> str:
    """Translate shared policy fields back to the caller's fields.

    The compiler reads core/core-api.yaml; this reader uses the published
    core-vocabulary.json. Between a spec edit and the next rebuild they can
    disagree, and the policies then name fields this reader has never seen.
    Say so, with the command that fixes it, instead of a bare parse error."""
    try:
        return contract.restore(body)
    except ValueError as err:
        try:
            from policy_api import vocabulary
            behind = source is not None and vocabulary(Path(source).parent)["policy_api"] != contract.api
        except Exception:  # no spec beside it, or no YAML reader: keep the original error
            behind = False
        if not behind:
            raise
        raise ValueError(
            f"{err}. {Path(source).name} is behind core/core-api.yaml: its x-policy-api changed "
            "after the vocabulary was built. Rebuild it with `python3 scripts/parse_core_api.py`, "
            "then run this again.") from err


@lru_cache(maxsize=1)
def _published_vocabulary(path: Path, version: int):
    # Standalone readers (including the coverage oracle) parse one control at
    # a time. Decode the published policies independently of any candidate
    # spec being scored, reloading only when the checkout's vocabulary changes.
    return _parser_vocabulary(json.loads(path.read_text(encoding="utf-8")), path)


def parse_control_body(body: str, *, vocabulary=None) -> dict:
    if vocabulary is None:
        path = Path(__file__).resolve().parents[1] / "core-vocabulary.json"
        vocabulary = _published_vocabulary(path, path.stat().st_mtime_ns)
    contract, actions, task_types, source = vocabulary
    if contract:
        body = _restore(contract, body, source)
    sections = split_sections(body)

    why = sections.get("why", "")
    citations = [
        {"text": m.group("text"), "url": m.group("url")}
        for m in MARKDOWN_LINK_RE.finditer(why)
    ]

    events = parse_events_table(sections.get("events", ""))

    # All dotted codes / statuses across the whole control body.
    all_dotted, all_status = extract_codes(body)

    return {
        "regulatory_citations": citations,
        "why_text": clean_inline(why),
        "system_behavior": clean_inline(sections.get("system_behavior", "")),
        "alerts_metrics": clean_inline(sections.get("alerts_metrics", "")),
        "events": events,
        "_all_dotted": [canonical_code(c, actions, task_types) for c in all_dotted],
        "_all_status": all_status,
    }


def clean_inline(section: str) -> str:
    """Drop the leading '- **LABEL:**' marker and tidy whitespace."""
    txt = re.sub(r"^-?\s*\*\*[^*]+:\*\*\s*", "", section.strip())
    return txt.strip()


# --------------------------------------------------------------------------- #
# API cross-reference
# --------------------------------------------------------------------------- #

def load_api_index(vocab_path: str):
    """Return (event_codes:set, field_paths:set, field_meta:dict) from core-vocabulary.json."""
    if not os.path.exists(vocab_path):
        return set(), set(), {}, None
    with open(vocab_path, encoding="utf-8") as fh:
        v = json.load(fh)
    event_codes = set()
    for e in v.get("events", []):
        if e.get("code"):
            event_codes.add(e["code"])
        if e.get("name"):
            event_codes.add(e["name"])
    field_paths = set()
    for f in v.get("fields", []):
        if f.get("path"):
            field_paths.add(f["path"])
    api_meta = {
        "spec_title": v.get("meta", {}).get("spec_title"),
        "spec_version": v.get("meta", {}).get("spec_version"),
        "events": v.get("stats", {}).get("events"),
        "fields": v.get("stats", {}).get("fields"),
        "entities": v.get("stats", {}).get("entities"),
    }
    return event_codes, field_paths, api_meta, v


def classify_codes(dotted: list[str], event_codes: set, field_paths: set) -> dict:
    """Bucket each dotted code as registered event, registered field, or unregistered."""
    events, fields, unregistered = [], [], []
    for code in dotted:
        if code in event_codes:
            events.append(code)
        elif code in field_paths:
            fields.append(code)
        else:
            unregistered.append(code)
    return {
        "events": sorted(set(events)),
        "fields": sorted(set(fields)),
        "unregistered": sorted(set(unregistered)),
        "all": sorted(set(dotted)),
    }


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #

def build(root: str) -> dict:
    vocab_path = os.path.join(root, "core-vocabulary.json")
    event_codes, field_paths, api_meta, vocab = load_api_index(vocab_path)
    vocabulary = _parser_vocabulary(vocab, vocab_path)
    contract, actions, task_types, _ = vocabulary
    # Canonicalize the registered index (supply) so it matches the canonicalized cited codes
    # (demand) — both sides go through the same event/timer canonicalization, so a fused timer
    # registers as its dotted form rather than spuriously reading as unregistered.
    event_codes = {canonical_code(c, actions, task_types) for c in event_codes}
    field_paths = {canonical_code(c, actions, task_types) for c in field_paths}

    policy_files = find_policy_files(root)
    controls: list[dict] = []
    policies_seen: set[str] = set()

    for path in policy_files:
        with open(path, encoding="utf-8") as fh:
            text = fh.read()
        fm = parse_frontmatter(text)
        slug = slug_from_path(root, path)

        # Locate each control heading and the body up to the next H2.
        headings = list(CONTROL_HEADING_RE.finditer(text))
        if not headings:
            continue
        policies_seen.add(slug)

        # offsets of all H2 headings, to bound bodies
        all_h2 = [m.start() for m in ANY_H2_RE.finditer(text)]

        for hm in headings:
            start = hm.end()
            # next H2 after this heading
            later = [o for o in all_h2 if o > hm.start()]
            end = later[0] if later else len(text)
            body = text[start:end]

            parsed = parse_control_body(body, vocabulary=vocabulary)
            dotted = parsed.pop("_all_dotted")
            api = classify_codes(dotted, event_codes, field_paths)
            statuses = parsed.pop("_all_status")
            rules = normalize_rules(hm.group("id"), slug, parsed["events"], actions, task_types)
            if contract:
                for event, rule in zip(parsed["events"], rules, strict=True):
                    contract.describe(event, rule)

            controls.append({
                # Globally unique key. control_id ALONE IS NOT UNIQUE: the
                # policy documents assign ids per-document, and two documents
                # have independently chosen the same prefix. capitalization.md
                # defines "CP-01 - Capital Adequacy Targets"; cash.md defines
                # "CP-01 - Governance and Delegation". They are unrelated
                # controls that collide.
                #
                # This is a CORPUS naming collision, not an extraction bug --
                # the extractor is reading exactly what is written. So the fix
                # here is not to rename anything (that would make the artifact
                # disagree with the document a human is reading) but to publish
                # a key that is unique regardless of what the documents do.
                # Machines join on `uid`; humans still cite `control_id`.
                "uid": f"{slug}:{hm.group('id')}",
                "control_id": hm.group("id"),
                "title": hm.group("title").strip(),
                "anchor": hm.group("anchor"),
                "policy": slug,
                "policy_title": fm.get("title"),
                "policy_owner": fm.get("owner"),
                "policy_version": fm.get("version"),
                "policy_effective": fm.get("effective"),
                "source_file": os.path.relpath(path, root),
                "regulatory_citations": parsed["regulatory_citations"],
                "why_text": parsed["why_text"],
                "system_behavior": parsed["system_behavior"],
                "alerts_metrics": parsed["alerts_metrics"],
                "events": parsed["events"],
                "control_rules": rules,
                "api_references": {
                    **api,
                    "statuses": statuses,
                },
            })

    # roll-up stats
    n_events = sum(len(c["events"]) for c in controls)
    n_rules = sum(len(c["control_rules"]) for c in controls)
    all_codes = set()
    reg_events = set()
    reg_fields = set()
    unreg = set()
    for c in controls:
        a = c["api_references"]
        all_codes.update(a["all"])
        reg_events.update(a["events"])
        reg_fields.update(a["fields"])
        unreg.update(a["unregistered"])

    return {
        "meta": {
            "generator": "scripts/extract_controls.py",
            "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "repo_root": PROJECT_NAME,
            "api_model": api_meta,
        },
        "id_collisions": id_collisions(controls),
        "stats": {
            "policies": len(policies_seen),
            "controls": len(controls),
            "distinct_uids": len({c["uid"] for c in controls}),
            "colliding_control_ids": len(id_collisions(controls)),
            "event_rows": n_events,
            "control_rules": n_rules,
            "unique_api_codes": len(all_codes),
            "registered_event_codes": len(reg_events),
            "registered_field_codes": len(reg_fields),
            "unregistered_codes": len(unreg),
        },
        "controls": controls,
    }


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Extract all policy controls into a JSON catalogue.")
    ap.add_argument("--root", default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    help="Repo root (default: parent of scripts/).")
    ap.add_argument("-o", "--output", default=None,
                    help="Output path (default: <root>/controls.json).")
    args = ap.parse_args(argv)

    root = os.path.abspath(args.root)
    out = args.output or os.path.join(root, "controls.json")

    doc = build(root)
    write_catalogue(out, doc, "generated_at", ensure_ascii=False)

    s = doc["stats"]
    print(f"Wrote {out}")
    print(f"  policies            : {s['policies']}")
    print(f"  controls            : {s['controls']}")
    print(f"  event rows          : {s['event_rows']}")
    print(f"  control rules       : {s['control_rules']}")
    print(f"  unique API codes    : {s['unique_api_codes']}")
    print(f"  registered events   : {s['registered_event_codes']}")
    print(f"  registered fields   : {s['registered_field_codes']}")
    print(f"  unregistered codes  : {s['unregistered_codes']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
