"""Use the last published API rules to detect dropped obligations before saving.

A fresh draft is also refused when a control heading has no {#anchor}, when a
shared-control block the policy's prompt.md names was reworded, or when a control stops
citing a code its published text cites (unless policy-retired-codes.json lists it).

  python3 scripts/policy_inventory.py <slug> <draft.md>   # row-by-row report on a draft
  python3 scripts/policy_inventory.py --self-test
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

import policy_api
import spec_io


def published(root: Path, slug: str | None) -> list:
    rules = spec_io.load_spec(root / "core/core-api.yaml")["x-control-rules"]
    return [rule for rule in rules if slug is None or rule["policy"] == slug]


def clock(text: str | None) -> str | None:
    """Spacing is not part of a deadline. A timer cited mid-sentence leaves
    'minimum ; on' in the published text, which no draft can type back."""
    return re.sub(r"\s+([,;:.])", r"\1", " ".join((text or "").split())) or None


def key(rule: dict, replacement: bool):
    """Keep distinct inputs and outputs even for repeated or unnamed triggers."""
    identity = (*policy_api.signature(rule), tuple(sorted(rule["produced_events"])))
    # A model or staged draft must never move a published clock. A deliberate
    # revision of the authored deadline can be recompiled for host review.
    if replacement:
        return (*identity, clock(rule["deadline_text"]), rule["deadline_timer"])
    return identity


def check(root: Path, slug: str | None, rows: list, *, replacement: bool) -> None:
    missing = (Counter(key(r, replacement) for r in published(root, slug))
               - Counter(key(r, replacement) for r in rows))
    if missing:
        raise ValueError(f"Draft changes or drops {missing.total()} published event rows. "
                         f"First missing obligation: {next(iter(missing))}")


def explain(before: list, rows: list, *, replacement: bool = True) -> list[str]:
    """Every published row the draft lost and what changed in it, in plain words.

    `check` stops at the first one. A draft costs a model call, so the report
    names them all. It reads the same key as `check` and decides nothing.
    """
    lost = (Counter(key(r, replacement) for r in before)
            - Counter(key(r, replacement) for r in rows))
    extra = (Counter(key(r, replacement) for r in rows)
             - Counter(key(r, replacement) for r in before))
    spare = []  # draft rows that match no published row
    for r in rows:
        if extra[key(r, replacement)] > 0:
            extra[key(r, replacement)] -= 1
            spare.append(r)
    controls = {r["control_id"] for r in rows}

    def codes(values):
        return ", ".join(f"`{v}`" for v in sorted(values))

    def changes(old, new):
        found = []
        for label, field in (("inputs", "required_inputs"), ("produced codes", "produced_events")):
            added, dropped = set(new[field]) - set(old[field]), set(old[field]) - set(new[field])
            if added:
                found.append(f"{label} added: {codes(added)}")
            if dropped:
                found.append(f"{label} dropped: {codes(dropped)}")
        if replacement and clock(old["deadline_text"]) != clock(new["deadline_text"]):
            found.append(f'deadline reworded from "{old["deadline_text"]}" to "{new["deadline_text"]}"')
        if replacement and old["deadline_timer"] != new["deadline_timer"]:
            found.append(f"timer changed from `{old['deadline_timer']}` to `{new['deadline_timer']}`")
        return found

    lines = []
    for old in before:
        if lost[key(old, replacement)] <= 0:
            continue
        lost[key(old, replacement)] -= 1
        name = f"{old['control_id']} {('`' + old['trigger_event'] + '`') if old['trigger_event'] else '(uncoded trigger)'}"
        same = [r for r in spare if policy_api.identity(r) == policy_api.identity(old)]
        if old["control_id"] not in controls:
            lines.append(f"{name}: the control is not in the draft")
        elif not same:
            lines.append(f"{name}: no row for this trigger in the draft")
        else:
            closest = min(same, key=lambda r: len(changes(old, r)))
            spare.remove(closest)
            lines.append(f"{name}: " + "; ".join(changes(old, closest)))
    summary = (f"{len(before) - len(lines)} of {len(before)} published rows kept, "
               f"{len(lines)} changed or dropped, {len(spare)} new")
    return [summary, *lines]


SHARED = "compliance/policies/shared-controls"
SHARED_REF = re.compile(r"shared-controls/([a-z0-9-]+\.md)")
RULE = re.compile(r"^(?:---|```)[ \t]*$", re.M)
SECTION = re.compile(r"^## ", re.M)
RETIRED = "policy-retired-codes.json"


def squash(text: str) -> str:
    """A control compared without its action checks, rules, fences or line breaks."""
    return " ".join(RULE.sub("", policy_api.GUIDANCE.sub("\n", text)).split())


def control_blocks(markdown: str) -> dict:
    """Control id -> (anchor, text up to the next second-level heading)."""
    import extract_controls
    out = {}
    for head in extract_controls.CONTROL_HEADING_RE.finditer(markdown):
        after = SECTION.search(markdown, head.end())
        out.setdefault(head["id"], (head["anchor"], markdown[head.start(): after.start() if after else len(markdown)]))
    return out


def shown(block: str) -> str:
    """The block an author copies: no action checks (the compiler adds them), no trailing rule."""
    return policy_api.GUIDANCE.sub("\n", RULE.split(block, maxsplit=1)[0]).strip()


def shared_blocks(root: Path, slug: str) -> dict:
    """Control id -> (file, canonical block, this policy's published copy or None), for each
    shared-control file the policy's prompt.md names. The prompt says to copy the block word for
    word, so the file has to reach the author. A published copy that already differs from the file
    stays as published: its rows are locked by check(), and changing it is a policy revision."""
    prompt = root / "compliance/policies" / slug / "prompt.md"
    document = root / "compliance/policies" / slug / f"{slug}.md"
    out = {}
    if not prompt.exists():
        return out
    mine = control_blocks(document.read_text()) if document.exists() else {}
    for name in sorted(set(SHARED_REF.findall(prompt.read_text()))):
        path = root / SHARED / name
        if not path.exists():
            raise ValueError(f"{slug}/prompt.md names {SHARED}/{name}, which does not exist")
        parts = path.read_text().split("\n## Embeddable block", 1)
        found = control_blocks(parts[1]) if len(parts) == 2 else {}
        if not found:
            raise ValueError(f"{SHARED}/{name} has no control under an 'Embeddable block' heading")
        for control, (_, block) in found.items():
            out[control] = (f"{SHARED}/{name}", shown(block), shown(mine[control][1]) if control in mine else None)
    return out


def cited(root: Path, markdown: str) -> dict:
    """Control id -> every code its text cites, read the way the catalogue reads it. The action
    checks the compiler adds are left out, so a raw draft and a compiled document compare alike."""
    import extract_controls
    path = str(root / "core-vocabulary.json")
    vocabulary = extract_controls._parser_vocabulary(extract_controls.load_api_index(path)[3], path)
    out = {}
    for control, (_, block) in control_blocks(policy_api.GUIDANCE.sub("\n", markdown)).items():
        body = block.partition("\n")[2]
        out[control] = set(extract_controls.parse_control_body(body, vocabulary=vocabulary)["_all_dotted"])
    return out


def retired_codes(root: Path, slug: str) -> set:
    """(control, code) pairs a person has decided the policy may stop citing, each with its reason."""
    path = root / RETIRED
    if not path.exists():
        return set()
    out = set()
    for entry in json.loads(path.read_text())["retired"]:
        if not str(entry.get("reason") or "").strip():
            raise ValueError(f"{RETIRED}: {entry.get('policy')} {entry.get('control')} {entry.get('code')} has no reason")
        if entry["policy"] == slug:
            out.add((entry["control"], entry["code"]))
    return out


def lost_citations(root: Path, slug: str, markdown: str, *, published_text: str | None = None,
                   retired: set | None = None) -> dict:
    """Control id -> codes its published text cites and the draft's same control does not.
    A cited code is something the policy asks the API to provide, in a row or in prose."""
    if published_text is None:
        document = root / "compliance/policies" / slug / f"{slug}.md"
        if not document.exists():
            return {}
        published_text = document.read_text()
    allowed = retired_codes(root, slug) if retired is None else retired
    now = cited(root, markdown)
    out = {}
    for control, codes in cited(root, published_text).items():
        gone = sorted(code for code in codes - now.get(control, set()) if (control, code) not in allowed)
        if gone:
            out[control] = gone
    return out


def outside_rows(root: Path, slug: str, published_text: str, rules: list, skip=()) -> dict:
    """Control id -> codes its published text cites that none of its rows carries. The rows are
    shown to the author already; these are the requirements stated only in the surrounding text."""
    in_rows = {}
    for r in rules:
        in_rows.setdefault(r["control_id"], set()).update(
            [r["trigger_event"], r["deadline_timer"], *r["required_inputs"], *r["produced_events"]])
    allowed = retired_codes(root, slug)
    out = {}
    for control, codes in cited(root, published_text).items():
        left = sorted(code for code in codes - in_rows.get(control, set()) if (control, code) not in allowed)
        if left and control not in skip:
            out[control] = left
    return out


def draft_faults(root: Path, slug: str, markdown: str, *, published_text: str | None = None,
                 retired: set | None = None) -> list[str]:
    """What a draft gets wrong outside its rows. Empty when it can be saved."""
    found = control_blocks(markdown)
    faults = [f"{control}: the heading has no {{#anchor}}, so the timing matrix and the dashboard cannot link to it"
              for control, (anchor, _) in found.items() if not anchor]
    for control, (source, canonical, published_copy) in shared_blocks(root, slug).items():
        if control not in found:
            faults.append(f"{control}: missing. The prompt says to copy it from {source}")
            continue
        got, allowed = squash(found[control][1]), [squash(b) for b in (published_copy, canonical) if b]
        if got not in allowed:
            want = allowed[0]
            at = next((i for i, (a, b) in enumerate(zip(got, want)) if a != b), min(len(got), len(want)))
            faults.append(f"{control}: reworded. The prompt says to copy it word for word from {source}. "
                          f"First difference after \"{want[max(0, at - 50):at]}\": expected "
                          f"\"{want[at:at + 50]}\", found \"{got[at:at + 50]}\"")
    for control, gone in lost_citations(root, slug, markdown, published_text=published_text, retired=retired).items():
        codes = ", ".join(f"`{code}`" for code in gone)
        faults.append(f"{control}: no longer cites {codes}. The published policy cites "
                      f"{'it' if len(gone) == 1 else 'them'} in this control, so a requirement would go away. "
                      f"Keep it, or have a person list the code in {RETIRED} with the reason")
    return faults


def statuses(root: Path, slug: str) -> dict:
    """(control, trigger, produced codes) -> the status the published row's trigger carries.
    The published rules keep the code only; the status is in the extracted document."""
    path = root / "controls.json"
    if not path.exists():
        return {}
    doc = json.loads(path.read_text())
    out = {}
    for control in (doc["controls"] if isinstance(doc, dict) else doc):
        if control.get("policy") != slug:
            continue
        for event in control.get("events") or []:
            status = event["trigger"].get("status")
            if status:
                made = frozenset(code for o in event.get("outputs") or [] for code in o.get("codes") or [])
                out[(control["control_id"], event["trigger"].get("code"), made)] = status
    return out


def design_notes(root: Path, slug: str) -> str:
    """Give the author the exact obligations the save check will enforce."""
    rules = published(root, slug)
    if not rules:
        return ""
    contract = policy_api.Contract(policy_api.vocabulary(root)["policy_api"])

    def codes(values):
        return ", ".join(f"`{code}`" for code in values if code) or "(uncoded)"

    lines = [
        "## Existing EVENTS rows for this policy",
        "Preserve each control ID and row, including uncoded triggers and repeated rows. "
        "Keep existing approvals, statuses, exact deadline text and timer codes. "
        "A changed deadline requires its own policy revision. Add new controls when required.",
        "| Control | Trigger | Required inputs | Produced | Deadline |",
        "|---|---|---|---|---|",
    ]
    status = statuses(root, slug)
    for r in rules:
        fields = contract.project_cell(codes(r["required_inputs"]))
        deadline = (r["deadline_text"] or "") + (f" `{r['deadline_timer']}`" if r["deadline_timer"] else "")
        trigger = codes([r["trigger_event"]])
        held = status.get((r["control_id"], r["trigger_event"], frozenset(r["produced_events"])))
        if held:
            trigger += f" with status `{held}`"
        lines.append(f"| {r['control_id']} | {trigger} | {fields} | "
                     f"{codes(r['produced_events'])} | {deadline.strip()} |")
    shared = shared_blocks(root, slug)
    document = root / "compliance/policies" / slug / f"{slug}.md"
    if document.exists():
        also = outside_rows(root, slug, document.read_text(), rules, skip=shared)
        if also:
            lines += ["", "## Codes each control cites today, outside its EVENTS rows",
                      "The published policy cites each code below in the text of that control: in WHY, SYSTEM "
                      "BEHAVIOR, ALERTS/METRICS or a table cell. Each one is something the policy asks the system "
                      "to provide. Every listed code must still be cited, in backticks and spelled as shown, "
                      "somewhere in the same control of your document. Reword the sentence around a code freely; "
                      "do not drop the code or move it to another control. \"Default to deletion\" does not apply "
                      "to these. A draft that stops citing one is not saved."]
            lines += [f"- {control}: " + ", ".join(f"`{code}`" for code in codes) for control, codes in also.items()]
    if shared:
        lines += ["", "## Shared-control blocks for this policy",
                  "The policy's prompt tells you to read each file below and copy its block. The block is given "
                  "here in full, so nothing else needs to be read. Copy every line between the two marker lines "
                  "exactly as written, heading included, at the place the prompt names. Change no word, code or "
                  "number. Leave the marker lines out. A draft whose copy differs in anything but line breaks is "
                  "not saved."]
        for control, (source, canonical, published_copy) in shared.items():
            lines += ["", f"### {control}, from `{source}`", "", "----- copy from the next line -----",
                      published_copy or canonical, "----- stop before this line -----"]
    return "\n\n" + "\n".join(lines)


def report(root: Path, slug: str, markdown: str) -> tuple[list[str], bool]:
    """The row report for one draft, and whether it would be saved."""
    rows, problem = [], None
    try:
        policy_api.compile_policy(markdown, root, slug, inventory=rows)
    except ValueError as exc:
        # Rows after the faulty control were never read, so the list below is partial.
        problem = f"The draft does not compile: {exc}. Rows after that point were not read."
    lines = explain(published(root, slug), rows)
    faults = draft_faults(root, slug, markdown)
    return ([problem] if problem else []) + lines + faults, not problem and len(lines) == 1 and not faults


def self_test(root: Path) -> None:
    """Change one published row five ways and require the report to name each."""
    import copy
    before = published(root, None)[:3]
    row = before[1]
    name = f"{row['control_id']} "

    def lines(edit):
        rows = copy.deepcopy(before)
        edit(rows)
        return explain(before, rows)

    assert lines(lambda rows: None) == ["3 of 3 published rows kept, 0 changed or dropped, 0 new"]
    cases = {
        "inputs added: `zz.added`": lambda rows: rows[1]["required_inputs"].append("zz.added"),
        "deadline reworded": lambda rows: rows[1].update(deadline_text="Some other day"),
        "timer changed": lambda rows: rows[1].update(deadline_timer="zz.other.due_at"),
        "no row for this trigger": lambda rows: rows.pop(1),
        "produced codes dropped": lambda rows: rows[1].update(produced_events=[]),
    }
    for expected, edit in cases.items():
        got = lines(edit)
        assert len(got) == 2 and got[1].startswith(name) and expected in got[1], (expected, got)
    spaced = lines(lambda rows: rows[1].update(deadline_text="  " + (row["deadline_text"] or "x").replace(" ", "  ")))
    assert len(spaced) == 1 or not row["deadline_text"], spaced
    assert clock("Annual minimum ; on role change") == clock("Annual minimum; on role change")
    assert clock("Within 30 days") != clock("Within 31 days")
    print("policy_inventory self-test: five kinds of changed row named, spacing alone ignored")


def self_test_draft(root: Path) -> None:
    """A reworded shared block and a heading without its anchor are each named; a re-wrapped copy
    and a published copy pass; the one status-qualified trigger is shown with its status."""
    slug = "audit"
    document = (root / "compliance/policies" / slug / f"{slug}.md").read_text()
    control, (source, canonical, published_copy) = next(iter(shared_blocks(root, slug).items()))
    assert published_copy and squash(published_copy) == squash(canonical), "audit no longer carries the canonical block"
    assert draft_faults(root, slug, document) == []
    block = control_blocks(document)[control][1]
    assert draft_faults(root, slug, document.replace(block, block.replace(". ", ".\n", 3))) == []
    word = next(w for w in canonical.split() if w.isalpha() and len(w) > 6 and block.count(f" {w} ") == 1)
    faults = draft_faults(root, slug, document.replace(block, block.replace(f" {word} ", " reworded ")))
    assert len(faults) == 1 and faults[0].startswith(f"{control}: reworded") and source in faults[0], faults
    assert draft_faults(root, slug, document.replace(block, ""))[0].startswith(f"{control}: missing")
    local, (anchor, _) = next(item for item in control_blocks(document).items() if item[0] != control)
    faults = draft_faults(root, slug, document.replace(" {#" + anchor + "}", ""))
    assert faults == [f"{local}: the heading has no {{#anchor}}, so the timing matrix and the dashboard cannot link to it"], faults
    notes = design_notes(root, slug)
    assert "----- copy from the next line -----\n" + published_copy in notes
    assert "policy-api:start" not in notes.split("## Shared-control blocks")[1]
    assert "`verification.completed` with status `approved`" in design_notes(root, "member")
    # A code the published text cites only in prose, in one control: dropping it is named, moving it
    # to another control is named, a retirement a person recorded lets it go, a new citation is
    # welcome, and the drafting inputs list the code for its control.
    home, other = [c for c in control_blocks(document) if c != control][:2]
    code, block = "zz.only_in_prose", control_blocks(document)[home][1]
    before = document.replace(block, block.rstrip() + f"\n\nThe reviewer keeps `{code}` on file.\n\n")
    assert draft_faults(root, slug, before, published_text=before) == []
    faults = draft_faults(root, slug, document, published_text=before)
    assert len(faults) == 1 and faults[0].startswith(f"{home}: no longer cites `{code}`"), faults
    assert draft_faults(root, slug, document, published_text=before, retired={(home, code)}) == []
    elsewhere = control_blocks(document)[other][1]
    moved = document.replace(elsewhere, elsewhere.rstrip() + f"\n\nSee `{code}`.\n\n")
    assert [f.split(":")[0] for f in draft_faults(root, slug, moved, published_text=before)] == [home]
    assert draft_faults(root, slug, before + "\nA new mention of `zz.new_code`.\n", published_text=before) == []
    assert code in outside_rows(root, slug, before, published(root, slug))[home]
    print("policy_inventory self-test: a reworded or missing shared block and a heading without its anchor "
          "are each named, line breaks alone ignored, trigger status shown, a dropped or moved "
          "citation named unless retired")


if __name__ == "__main__":
    here = Path.cwd().resolve()
    if sys.argv[1:] == ["--self-test"]:
        self_test(here)
        self_test_draft(here)
        sys.exit(0)
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    output, saved = report(here, sys.argv[1], Path(sys.argv[2]).read_text())
    print("\n".join(output))
    sys.exit(0 if saved else 1)
