# Gate solver experiment (adopted 2026-12-02)

A test of one idea: write the payment gate's checks as data, let a solver
reason about every possible movement, then check the solver's boundary cases
against the real gate. It worked, and Lorenzo asked for it to become part of
the pipeline the same day. This folder is now only the record of the
experiment.

## Current state (2026-12-02)

- **Status:** adopted. The experiment's code was removed from this folder and
  rebuilt as part of the pipeline:
  [core/verifier/gates/](../../../core/verifier/gates/README.md) (gate rules)
  and [core/verifier/access/](../../../core/verifier/access/README.md) (route
  access). Start there.
- **Owner:** Lorenzo.

## What the experiment showed

- The eight checks in `runGate` could be written as ordered rules with a
  condition and an effect, and a solver could answer questions about all of
  them at once: no rule is dead, seven of the stated properties hold for every
  movement, three do not.
- Comparing the solver's 28 boundary cases with the real gate found a real
  defect: when one book transfer tripped both structuring checks, the second
  alert was silently dropped. Fixed and verified on the live core on
  2026-12-02; see `core/discussion-log.md`.
- **Two questions for Patrick, still open:** a movement over $10,000 that the
  daily limit refuses opens no alert, and a movement refused for insufficient
  funds can already have opened one. Both are now recorded as known gaps in
  `x-gates` in `core/core-api.yaml`, so the build fails if either changes
  without the record being updated.

## What changed when it was adopted

- The rules moved from a hand-written JSON file, read off the code, into
  `x-gates` in the spec. The handler now calls predicates generated from them.
- The solver run and the comparison run in `scripts/rebuild_artifacts.sh`.
- The Python environment moved to `.venv` at the repo root.

## Files

- `discussion-log.md`: dated log of the experiment.
