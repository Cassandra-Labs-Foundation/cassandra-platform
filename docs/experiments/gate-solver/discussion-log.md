# Gate solver experiment: discussion log

## 2026-12-02: experiment designed, run and saved (Claude Code, with Lorenzo)

- Context: a brainstorm on restructuring the architecture explorer
  (`docs/architecture/`) led to the question of how its claims are verified,
  then to solver-backed rules (Bedrock Automated Reasoning, Cedar, Open Policy
  Agent were reviewed from their public documentation). Lorenzo's goal, in his
  words: "a fully reproducible compliance system that basically compiles into
  code we can verify".
- Reviewed the existing pipeline first. It already compiles policies to
  machine-readable rules (`x-control-rules` in `core/core-api.yaml`, from each
  control's EVENTS table) and generates a test per control. Those rules capture
  event shape (trigger, inputs, produced events, deadline), not decisions
  (threshold, comparison, order, refuse or alert). Decisions live in policy
  prose and in the hand-written `CG-*` checks in `transfers.ts`. That gap is
  what this experiment probes.
- Lorenzo asked for a minimal test on one unit that cannot break anything. Chose
  the payment gate: one function, eight checks, shared by every rail.
- Steps 1 to 3 (rules as data, Z3 questions) ran in a scratch directory; step 4
  (boundary cases against the real `runGate` on the drill's in-memory database)
  followed at Lorenzo's request. Results are in `README.md`.
- Correction made during the work: the gate has eight checks, not seven. The
  freeze check (RS-04/RS-05) sits between the sanctions hold and the daily
  limit.
- Finding: the dropped second structuring alert (see `README.md` and
  `core/discussion-log.md`, same date). Found by comparing model and code, not
  by the solver alone. Status: confirmed on the in-memory database, not on the
  real one; not fixed.
- Decision: Lorenzo asked to save the experiment here and log the finding. No
  core code, spec, policy or CI file was changed. Nothing committed.
- Not decided: whether to extend the rule format with decisions and generate
  the gate from it; whether to fix the alert id; the two policy questions for
  Patrick listed in `README.md`.

## 2026-12-02 (later): defect fixed (Claude Code, at Lorenzo's request)

- Wrote a live flow test first; it failed against the deployed core (2 alerts
  expected, 1 found), confirming the defect on the real database.
- Fix in `core/supabase/functions/api/bsa.ts` (optional `key` in the alert id)
  and `api/transfers.ts` (the two structuring checks pass their control id).
- After the fix: `gate_diff.ts` 28 of 28; drill `--check` green; `api`
  deployed to the live core; structuring flows pass live. Details in
  `core/discussion-log.md`. Uncommitted.

## 2026-12-02 (later) — adopted into the pipeline

Lorenzo asked for the proof step to be generalized and made part of the
pipeline. The experiment's code was removed from this folder. The rules now
live in `x-gates` in `core/core-api.yaml`; the solver check is
`scripts/check_gates.py`; the comparison is `core/verifier/gates/gate_diff.ts`.
Route access got the same pattern in `core/verifier/access/`. Details and
verification are in `core/discussion-log.md` under the same date. Source: this
session's work in the repo.
