# Experiment: a BSA policy written against a list taken from the law

Run 2026-12-02 for Lorenzo. Self-contained: nothing outside this folder was changed, no prompt was
edited, nothing is committed. Everything ran once, on one machine, through the signed-in `claude`
tool with claude-opus-5-5. It did not use the API job CI uses. Treat every number as one sample.

## The question

If the policy is written against a fixed list of what the law requires, how does it compare with
the BSA policy we have (`compliance/policies/bsa/bsa.md`)?

## What was done

1. `fetch.py` fetched the sixteen regulation sections the BSA prompt names from the eCFR public API,
   text as of 2026-11-01 (about 113 KB, in `law/`). The prompt names Parts 501 and 594 whole; the
   agent took three sections of Part 501 and left Part 594 out. That choice belongs to a person.
2. Code split the sections into 355 numbered paragraphs. A model labelled each one (`build_list.py`),
   twice. The draft list is run one's duties, prohibitions and exceptions (`out/list.json`). No
   person has read or approved it.
3. `generate.py` wrote two policies from the same prompt, references and meta-prompt: **A**, with
   nothing added (the control), and **B**, also given the list and told to state every line.
4. `grade.py` checked the current policy, A and B against the 74 duties and prohibitions on the
   list. A "stated" verdict counts only if code finds its quote in the policy. `gates.py` compiled
   what each policy requires of the money gate and proved it with the solver.

## Results

| | Current policy | A (control) | B (list-first) |
|---|---|---|---|
| Words | 9,160 | 8,393 | 10,524 |
| Duties stated, of 74 | 38 | 40 | 70 |
| Missing | 31 | 31 | 0 |
| Contradicted | 3 | 1 | 2 |
| Marked not applicable | 2 | 2 | 2 |
| Regulation citations the prompt does not name | 6 | 11 | 17 |
| Gate requirements found and proven | 1 | 1 | 1 |
| Gate checks with a policy sentence behind them, of 8 | 1 | 1 | 1 |

**The list was fairly stable.** The two labelling runs disagreed on 17 of 355 paragraphs. Thirteen
were "exception or neither"; only 2 were about whether something is a duty.

**The current policy leaves out about four in ten duties**, and so does a fresh run without the
list: 27 of the 31 missing duties are missing from both. So this is what the prompt and references
produce, not bad luck in one run. They cluster in record-keeping (31 CFR 1010.410, 1010.430),
customer identification detail (1020.220), reports of blocked property (501.603), and the limits
on using and disclosing shared information (1010.520, 1010.540).

**B covered the list but changed other things.**
- It is about 15% longer than the current policy.
- It kept the same control ids but gave them different subjects: BSA-05 is OFAC in the current
  policy and PEP screening in B. Anything keyed on a control id would silently point at the wrong
  control. A kept the order.
- It introduced an error the current policy does not have: it starts the 30-day suspicious
  activity report clock at the filing decision, where the regulation says detection.
- It cites the most regulations nobody chose.

**The list is not automatically right.** All three policies "contradict" it on the foreign account
report deadline: the fetched text of 31 CFR 1010.306 says June 30, the prompt says April 15 with an
automatic extension. The prompt's date is the one FinCEN uses now; the regulation text appears not
to have been updated. One other "contradiction" (the cross-border currency report deadline) looks
like the list or grader confusing the traveller's duty with the recipient's. One looks real and
worth a person's look: the current policy says a FinCEN information request gets only a match or
no-match answer, where 31 CFR 1010.520 requires specified details to be reported.

**Nothing changed on the code side.** None of these sections constrains a single money movement,
and Part 594, which does, was left out.

## Second trial: change one section at a time (policy C)

Run the same night at Lorenzo's request. `section.py` starts from the current policy, assigns each
of its 31 missing duties to one control section, and asks a model to revise only those sections,
by adding lines. Code rejects a revision that changes or removes any existing line. Sections with
nothing missing are never sent to a model.

| | Current | B (whole policy rewritten) | C (by section) |
|---|---|---|---|
| Sections sent to a model, of 22 | n/a | all | 8 |
| Existing lines changed or removed | n/a | whole document new | 0 (checked by code) |
| Lines added | n/a | n/a | 58 |
| Control headings identical to current | n/a | no, subjects moved between ids | yes (checked by code) |
| Words | 9,160 | 10,524 | 10,784 |
| The 31 missing duties now stated | n/a | 31 | 31 |
| Duties stated, of 74, as graded | 38 | 70 | 65 |
| Suspicious activity report clock | right | wrong | right (text untouched) |

All eight revisions passed the additions-only check on the first attempt.

**The grader is itself noisy.** It marked four duties "missing" in C that it had marked "stated" in
the current policy, although all 38 of the current policy's supporting quotes are still in C word
for word (checked by code). So about 5% of grader verdicts flip between runs on unchanged text.
Counting by evidence, C states 69 of the 74.

**C left the three contradictions alone**, on purpose: the list is unapproved, and at least one of
the three is the list being stale. A person decides those.

**C is longer than B.** Adding without rewriting costs words: about 1,600 more than the current
policy. Nobody checked the added sentences for quality or for duplication of what a section
already said in general terms.

## What this does and does not show

- Shows: the list finds specific, quotable gaps; the current policy's gaps are repeatable; feeding
  the list closes them; the labelling step is steadier than free extraction was.
- Shows: regenerating a whole policy is not safe to do blind. It reshuffled control ids and broke
  one deadline. This supports regenerating by section and reviewing differences.
- Shows (second trial): changing by section keeps control ids and existing text fixed and closes
  the same gaps, and that a model grader needs the ask-twice treatment too.
- Does not show: that the list is complete or legally right (it has at least one stale deadline),
  that the "missing" verdicts are all correct (only "stated" verdicts are checked by code), or how
  the CI route behaves. One run each; B's coverage is expected, since it was shown the list.

## Files

`fetch.py`, `build_list.py`, `make_list.py`, `generate.py`, `section.py`, `grade.py`, `gates.py`, `common.py`;
`law/` (downloaded text and its paragraph split); `out/` (`list.json`, `stability.json`,
`policy.A.md`, `policy.B.md`, `policy.C.md`, `section.json`, `grade.*.json`, `gates.*.json`, logs).
