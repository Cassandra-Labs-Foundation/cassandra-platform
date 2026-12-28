"""Use the last published API rules to detect dropped obligations before saving."""
from collections import Counter
from pathlib import Path

import policy_api
import spec_io


def published(root: Path, slug: str | None) -> list:
    rules = spec_io.load_spec(root / "core/core-api.yaml")["x-control-rules"]
    return [rule for rule in rules if slug is None or rule["policy"] == slug]


def check(root: Path, slug: str | None, rows: list, *, replacement: bool) -> None:
    """Keep distinct inputs and outputs even for repeated or unnamed triggers."""
    def key(rule):
        identity = (*policy_api.signature(rule), tuple(sorted(rule["produced_events"])))
        # A model or staged draft must never move a published clock. A deliberate
        # revision of the authored deadline can be recompiled for host review.
        if replacement:
            return (*identity, rule["deadline_text"], rule["deadline_timer"])
        return identity

    missing = Counter(map(key, published(root, slug))) - Counter(map(key, rows))
    if missing:
        raise ValueError(f"Draft changes or drops {missing.total()} published event rows. "
                         f"First missing obligation: {next(iter(missing))}")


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
    for r in rules:
        fields = contract.project_cell(codes(r["required_inputs"]))
        deadline = (r["deadline_text"] or "") + (f" `{r['deadline_timer']}`" if r["deadline_timer"] else "")
        lines.append(f"| {r['control_id']} | {codes([r['trigger_event']])} | {fields} | "
                     f"{codes(r['produced_events'])} | {deadline.strip()} |")
    return "\n\n" + "\n".join(lines)
