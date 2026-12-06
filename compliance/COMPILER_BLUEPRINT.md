# Compliance compiler: blueprint

Written 2026-12-02 for Lorenzo; revised the same night after two experiments, his direction on
people in the loop, and a second pass of the algorithm. A proposal, not a decision. Status words: BUILT (runs in the repo today),
TRIAL (ran once, by hand, uncommitted), PROPOSED (not built). Evidence:
`docs/experiments/bsa-list-first/README.md`, `core/discussion-log.md`, `TODO.md` section 14.

## The aim

A compliance system that is reproducible and compiles into code we can verify.

- **A person writes the prompt. The machine does the rest.** (Lorenzo, 2026-12-02: "the human
  should just be doing the initial prompt, not evaluating the output as much.") An agent never
  edits a prompt.
- **One direction, top down.** Nothing downstream flows back into the prompt.
- **One sign-off at the end.** The NCUA rule (12 CFR 748.2) requires the board to approve the BSA
  programme, so one human approval exists whatever is built. The target is that it is the only one.

## What people supply

| Input | What it holds |
|---|---|
| `prompt.md` | what the policy must say; the institution's own choices; **which regulations apply**; what does not apply to this institution |
| `references/` | other institutions' policies: how a real programme is run |
| `meta-prompt.md` | shared writing instructions |

Still hand-written today, against the aim: the gate rules (`x-gates` in `core/core-api.yaml`) and
the crosswalk table (`crosswalk-mappings.json`).

## The shape: one list in the middle

    law the prompt names + the prompt's own choices
                      |
              ONE LIST per policy            each line: what must happen, the quoted
                      |                      sentence it comes from (law or prompt), and,
          +-----------+-----------+          where a gate can decide it, the formal version
          |                       |
    the policy must          the code must
    state every line         do every line

The policy and the code both answer to the list. Neither is derived from the other, so a slip in
the policy's wording cannot become a slip in the code, and the reverse.

The list replaces four things kept in step by hand or by model today: extracted obligations, the
control catalogue pulled from generated policies, the compiled requirements file, and the
crosswalk rows for compliance checks.

## Where the API spec sits

Added 2026-12-02 after Lorenzo's point that the spec "exists independently from the compliance
system because we need data objects that can support actual functionality." His analogy: the spec
is the basis of the space; core function and compliance are what it has to span.

The spec (`core/core-api.yaml`) is not downstream of compliance. Two independent things make
demands on it:

| Demand | Comes from | Example |
|---|---|---|
| Function | what the bank must do to work at all (`core/architecture-decisions.md`) | accounts, ledger entries, payment rails |
| Compliance | the list | a record that a sanctions report was filed, and when |

Three flows, each in one direction:

| What flows | Direction | Rule |
|---|---|---|
| What must happen | down: law and prompt -> list -> policy and code | the spec never decides an obligation |
| The words to say it in | from the spec to the list and the policy | a line or a policy sentence names spec objects, fields and events, so it can be tied to real data |
| Gaps | up, as requests | a line that cannot be written in the spec's terms is reported ("the gate lacks a fact: is this movement cash?"). Closing it is a deliberate change to the spec. It never changes the prompt or the obligation |

The existing loop keeps the basis small. `core/core-api-loop/` edits the spec one move at a time
and keeps a move only if a fixed scorer improves: everything the policies cite and everything the
architecture needs must stay covered, and size is penalised. It last ran 2026-06-16 to 06-20 and
is not part of the build. On today's spec its scorer fails, because in August the spec also became
the route table: 348 running endpoints have no request or response shape written down, and the
loop's checklist still describes the June design (`core/discussion-log.md`, 2026-12-02). Getting
it running is separate work and is not in this blueprint's build order.

How the loop would fit, once it runs:

- Its coverage target becomes the list, which is fixed, in place of codes cited by generated
  policy text, which move when a policy is regenerated.
- Its outer half, which regenerates policies so they use the spec's names, is the "words" flow.
  To watch: handing the model the vocabulary must change only how things are named. The
  experiment showed a model adds commitments when given material, so the additions-only,
  by-section check of step 4 applies here too.
- The gap reports are its input for growing the basis; unused fields are its input for
  shrinking it. Today 265 of the 279 schemas are referenced by no endpoint and most fields are
  untyped strings, so there is a lot to shrink.

## The steps

Second pass of the algorithm, 2026-12-02: eleven steps became seven. What was cut and why is in
"What the second pass cut" below.

| # | Step | Done by | What stops a wrong result | Status |
|---|---|---|---|---|
| 1 | Fetch the law the prompt names, pinned to a date | script, eCFR public API | it is a copy | TRIAL |
| 2 | Split the law and the prompt into paragraphs | code | same result every run | TRIAL (law only) |
| 3 | Mark each paragraph: a requirement, or not. Done once per paragraph, then frozen; a paragraph is marked again only when its text changes | model, two runs; if either says requirement, it is one | fingerprints; erring towards "requirement" costs a longer list, never a missed duty | TRIAL (five labels, not frozen) |
| 4 | Change the policy one section at a time. For each line, the editor hands back the policy sentence that states it | model | code checks the sentence is in the policy, its amounts and deadlines equal the source's, nothing outside the section changed, no line was lost, no control id moved | TRIAL (additions only, separate grader) |
| 5 | Prove the gate rules do every line a gate can decide | solver | mathematics | BUILT |
| 6 | Generate the gate code from the rules and compare the running handler to the proof | script and test | never hand-edited; fails on any difference | BUILT |
| 7 | Board approves the finished policy | people | required by regulation | exists outside the repo |

Every line must be accounted for in one of three ways: a policy sentence states it, a proven gate
rule does it, or a prompt sentence says it does not apply to this institution. A line with none of
the three goes to the exceptions log.

Two rules are built in, not left to each prompt's author:

- A date or amount stated in the prompt overrides the regulation text. The difference is logged.
- When the two marking runs disagree, the paragraph is a requirement.

Not removable yet: hand-written gate rules. The solver holds them to account.

## What the second pass cut

| Cut | Why it was there | Why it can go |
|---|---|---|
| Five labels (duty, prohibition, exception, detail, neither) | finer picture of the law | only "is it a requirement" was ever used downstream |
| Three-run majority vote for labels | make labelling repeatable | freezing makes it repeatable. Two runs, either one wins, is enough for accuracy and needs no tie-break rule |
| A separate step turning the prompt's choices into lines | the prompt was treated as a different kind of source | it is a source like the law: split it and mark it in steps 2 and 3 |
| A separate grading pass over the policy, by model vote | check the policy states every line | the section editor already knows which sentence states each line. Code checks the quote and the numbers. The grader was the same model, and flipped about 5% of verdicts on unchanged text |
| "The policy must state every line" | my rule, not a regulator's | a narrow bank does not do everything the law covers. "Accounted for" lets the prompt say so in one sentence, and stops the policy growing to restate the law |
| Precedence rules written in each prompt | one out-of-date deadline in the fetched text | one fixed rule covers it |
| The spec loop in this build order | keep the spec small | it does not serve reproducible compliance, and it cannot run until its own checklist is fixed (see below). The three flows stay as the rule; the loop is separate work |
| `scripts/extract_obligations.py` and `compliance/regulations/` (first trial, uncommitted) | first attempt at reading the law | it lets a model split the text; the experiment's split-by-code replaces it. PROPOSED deletion, not yet done |

Earlier removals stand: pulling controls out of the generated policy; compiling requirements as a
separate model pass over the policy; the crosswalk for compliance checks; regenerating a whole
policy at once. The two product controls (daily sending limit, funds check) leave compliance
reporting; they become lines sourced to the prompt if the prompt states them.

Considered and kept: fetching and pinning the law (it is what makes the list reproducible);
freezing; the by-section check; the solver steps; the exceptions log (the only thing a person
reads besides the prompt).

## No person in the loop: what replaces human checking

| In place of a person | Mechanism | Example |
|---|---|---|
| reading amounts and deadlines | code pulls them from the source sentence and the policy sentence and compares | "10 business days" on both sides, or the build fails |
| judging a model's answer | two runs; a disagreement takes the safe side, fixed in advance | unsure whether a paragraph is a requirement: it is one |
| settling a conflict between sources | one built-in rule | the prompt's date or amount overrides the regulation text; the difference is logged |
| reading the output to accept it | every line accounted for, every gate line proven | pass or fail, no reader |
| noticing drift | fingerprints, by-section checks, fixed control ids | a section nobody asked to change cannot change |

What remains for people: the prompt (including which regulations apply and what does not apply to
this institution), and an exceptions log of what the machine could not settle. The log is the
measure: it should shrink towards empty, and its size is reported.

What this cannot promise: that the result is legally right with nobody looking. A model can
misread a paragraph twice running. What it does promise: the same prompt gives the same files,
every statement traces to a quoted source, and every disagreement is logged.

## What the experiments showed (one local sample each)

- Against 74 duties from the law, the current BSA policy states about half. A fresh run without
  the list misses nearly the same ones, so the gaps come from the inputs, not from luck.
- Rewriting the whole policy against the list closed the gaps but moved subjects between control
  ids and broke one deadline.
- Changing by section closed the same gaps with no existing line altered and every control id
  fixed, both checked by code. It made the policy about 1,600 words longer.
- Labelling paragraphs was steady: two runs disagreed on about 5% of paragraphs, almost never
  about what is a duty.
- A single model grader flipped about 5% of its verdicts on unchanged text. Hence the vote.
- The list can be wrong: the fetched regulation text gives an out-of-date deadline that the
  prompt has right. Hence the precedence rules.
- Nothing changed at the gate: one of its eight checks has a policy sentence behind it.

## Open decisions (all for the prompt's author)

Six became three. The second pass settled the precedence rule and the split-vote rule by building
them in, and by-section editing answers the vocabulary question (a section is given only the names
it needs).

1. Whole parts ("31 CFR Part 501", "Part 594"), statutes and agency guidance are not single
   eCFR sections. The prompt needs to name the sections, or state a rule for choosing them.
2. Are the reference policies a source of lines, or only a guide to style? Today they can put a
   commitment in the policy that traces to neither the law nor the prompt.
3. Do the three alert checks get a sentence in the BSA prompt?

Separate from the design, still waiting: restore the six reviewed crosswalk rows until the list
replaces them.

## Not built, in order

1. Split and mark the prompt the same way as the law; two-run marking; the frozen list.
2. The section editor hands back its sentence per line, and may correct a line, not only add;
   code compares amounts and deadlines.
3. "Does not apply" lines from the prompt, and the exceptions log.
4. A section that governs a single money movement (Part 594), so the solver step runs on list lines.
5. Only then: CI.
