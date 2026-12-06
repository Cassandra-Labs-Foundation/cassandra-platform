# Regulation text and the obligations extracted from it

Started 2026-12-02. Owner: Lorenzo. Status: **parked the same day, to explore later.** One trial on
three sections, uncommitted, not run in CI, in no gate. Do not extend it until Lorenzo reopens it;
the open items are in `TODO.md` section 14.

This folder is the top of the compliance chain: the text of a regulation, and
a generated list of what that text requires. It exists so that "is the policy
missing something the law requires?" is a check a machine can run, instead of
something a model answers from memory.

    regulation text -> obligations -> (a person decides) -> prompt.md
        -> policy and requirements -> gate rules -> handler

Nothing in this folder changes a prompt, a policy or a rule. A person reads
the coverage report and decides what goes into a `prompt.md`.

## Each section's folder

| File | Written by | What it is |
|---|---|---|
| `text.md` | copied from the source, unchanged | the regulation text, pinned |
| `obligations.json` | `scripts/extract_obligations.py extract` | each obligation, with the sentence that states it quoted word for word |
| `coverage.<slug>.json` / `.md` | `scripts/extract_obligations.py cover` | for one policy: does the policy document state it, does the prompt, could the gate decide it, and do the rules already do so |

`python3 scripts/extract_obligations.py validate` checks, with no model, that
every quote is really in `text.md` and that no coverage file is older than the
prompt, policy or obligations it was checked against.

## To add a regulation

    python3 scripts/extract_obligations.py extract FILE --citation "31 CFR 1010.311" \
        --url <where it came from> --as-of <date the text was current> --via cli
    python3 scripts/extract_obligations.py cover 31-cfr-1010.311 bsa --via cli

`--via cli` uses the signed-in `claude` tool; without it the Anthropic API key
is used. Each call takes about a minute.

## What is here (text as of 2026-11-01, from the eCFR public API)

| Section | Obligations | Stated in `bsa.md` | Stated in the BSA prompt |
|---|---|---|---|
| `31-cfr-1010.311` currency transaction reports | 3 | 1 | 1 |
| `31-cfr-1010.313` aggregation | 4 | 1 | 1 |
| `31-cfr-501.604` reports of rejected transactions | 14 | 3 | 0 |

## What this does not establish

- **Completeness.** A quote proves the text says something. It does not prove
  the list has everything, and two runs can split the text differently.
- **Applicability.** Whether a section applies to Pynthia is a legal judgment
  for counsel or the Chief Compliance Officer. The reports count exceptions
  for casinos and the Postal Service as "missing" from the policy, which is
  noise: there is no way yet to mark an obligation "does not apply, because".
- **The right level of detail.** Eleven of the fourteen `501.604` items are
  the contents of the report form. A policy may properly leave those to a
  procedure. The report cannot tell a real gap from that choice.
- **Gate obligations.** None of these three sections constrains a single
  money movement, so the step that proves an obligation against the gate
  rules has only been exercised by hand, not on extracted text.
- **Freshness.** Nothing refetches the text or shows what changed.
