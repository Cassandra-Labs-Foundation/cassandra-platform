#!/usr/bin/env python3
"""Rename-only pass over the generated policies: swap an old spelling of a code for the
spelling the spec registers. No model, no judgement, nothing but the name changes.

Why: a policy cites `record.retention_expires_at`; the spec registers the same field as
`record.retention.expires_at` (scripts/code_format.py is the grammar, and the parser applies it
to every field and event). The citation then counts as unregistered although the data exists.
On 2026-12-05 that was 317 of 345 unregistered codes.

A cited code is renamed only when all three hold:
  * it is not registered as written,
  * scripts/code_format.py gives it a different canonical spelling,
  * that canonical spelling IS registered in the spec.
So a code that is truly missing from the spec is left alone and stays visible as a gap.

Only text inside backticks changes, only whole codes, and only in the policy markdown the
control extractor reads (scripts/extract_controls.py find_policy_files). prompt.md and meta-prompt.md are never opened
for writing: a prompt is edited by a person.

A regenerated policy can bring an old spelling back, so this is safe to run again: a second run
changes nothing.

  python3 scripts/rename_policy_codes.py           # rewrite the policies
  python3 scripts/rename_policy_codes.py --check   # exit 1 if any policy still has a renamable code
  python3 scripts/rename_policy_codes.py --report  # list what would change, write nothing
"""
import argparse
import collections
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import code_format  # noqa: E402
import extract_controls  # noqa: E402
import parse_core_api  # noqa: E402
import spec_io  # noqa: E402

SPEC = ROOT / "core" / "core-api.yaml"
MIGRATION = ROOT / "vocab-migration.json"
POLICIES = ROOT / "compliance" / "policies"
NEVER = {"prompt.md", "meta-prompt.md"}
TOKEN = re.compile(r"(?<![\w.\[\]])[a-z][a-z0-9_]*(?:\.[a-z0-9_\[\]]+)+(?![\w\[\]]|\.[a-z0-9_])")


def registry():
    vocab, _ = parse_core_api.build(spec_io.load_spec(SPEC), json.loads(MIGRATION.read_text()))
    registered = {f["path"] for f in vocab["fields"] if f.get("path")}
    for e in vocab["events"]:
        registered |= {e.get("code"), e.get("name")} - {None}
    names = lambda xs: {x if isinstance(x, str) else x.get("name") for x in xs}  # noqa: E731
    return registered, names(vocab["event_types"]), names(vocab["task_types"])


def policy_documents(include_shared: bool = False):
    """Every policy markdown the control extractor reads, minus the files a person owns.
    compliance/policies/shared-controls/ is hand-written source text that policies embed, so it
    is skipped unless asked for."""
    for path in sorted(extract_controls.find_policy_files(str(ROOT))):
        doc = pathlib.Path(path).resolve()
        if doc.name in NEVER or "references" in doc.parts:
            continue
        if "shared-controls" in doc.parts and not include_shared:
            continue
        yield doc


def rename(text: str, registered: set, actions: set, task_types: set):
    """-> (new text, {old: new} applied)."""
    applied = {}

    def swap_code(m):
        old = m.group(0)
        if old in registered or not extract_controls.DOTTED_CODE_RE.match(old):
            return old
        new = code_format.canonical_code(old, actions, task_types)
        if new == old or new not in registered:
            return old
        applied[old] = new
        return new

    def swap_span(m):
        return "`" + TOKEN.sub(swap_code, m.group(1)) + "`"

    # Line by line: an inline code span never crosses a line, and one stray backtick or a
    # code fence would otherwise flip which stretches count as "inside" for the rest of the file.
    lines = [ln if ln.lstrip().startswith("```") else extract_controls.BACKTICK_RE.sub(swap_span, ln)
             for ln in text.split("\n")]
    return "\n".join(lines), applied


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--report", action="store_true")
    ap.add_argument("--include-shared", action="store_true",
                    help="also rename in compliance/policies/shared-controls/ (hand-written)")
    args = ap.parse_args()

    registered, actions, task_types = registry()
    total = {}
    changed = []
    for doc in policy_documents(args.include_shared):
        text = doc.read_text()
        new_text, applied = rename(text, registered, actions, task_types)
        if new_text == text:
            continue
        changed.append(doc)
        total.update(applied)
        print(f"  {doc.relative_to(ROOT)}: {len(applied)} codes")
        if args.report:
            for old, new in sorted(applied.items()):
                print(f"      {old} -> {new}")
        if not (args.check or args.report):
            doc.write_text(new_text)
    verb = "would rename" if (args.check or args.report) else "renamed"
    print(f"policy codes: {verb} {len(total)} distinct codes in {len(changed)} policies")
    if args.check and changed:
        print("run scripts/rename_policy_codes.py")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
