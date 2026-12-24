Provisional

# Trace Cedar Health’s chart to its documents

Lorenzo asked on 2026-12-24, “Start with Cedar Health and keep iterating until everything passes end to end.” The case and step numbers below come from scenario 2 of Nichol and Steff’s “Built-out scenarios 3_11.29.2026_Nichol and Steff.docx” in Lorenzo’s Downloads folder.

**Who.** “A TFE analyst writes a recommendation.” (Step 7.) Assume the analyst checks the documents first and the bank reviewer reopens them independently. Maria Stone is the CEO and the assumed control person. Assume the partner submits Maria’s certification on her behalf.

**Job.** “Show shares that add to 100%. Link each line in the chart to a document. Record Maria's certification.” (Step 6.)

**Result.** “Maria uploads the trust certification, which names John as trustee.” (Step 3.) The end state includes “three entities and one trust are on record with their documents”. Assume each reviewer can open the original text of each submission, see which interest it supports and identify who certified the full chart and when.

| What lands on the analyst’s desk | How to tell it is right |
|---|---|
| Maria applies for Cedar Health Inc. and supplies its list of holders. Compare the list to the chart. | The four positions match the case introduction and total 100%. Maria Stone holds 30%, Hill Holdings LLC 45%, Lake Fund LP 15% and Sam Reed 10%. Open the supporting text for each holding. |
| Read Hill’s operating agreement and the trust certification. | “the trust owns 60%, and Ridge owns 40%.” (Step 2.) Check both interests against Hill. The trust certification must identify John Park as trustee of Park Family Trust (step 3). The trust’s 60% of Hill amounts to 27% of Cedar. |
| Follow Ridge Capital LLC to its owner. | “Maria uploads Ridge's operating agreement: Sam owns 100%.” (Step 4.) This is a separate document from Sam’s direct 10% of Cedar. Together his positions give him 28% of Cedar. |
| Compare the complete chart to Maria’s certification. | “Maria sees the full chart.” (Step 6.) Check all seven direct positions across Cedar, Hill and Ridge. Read Maria’s attestation and check the recorded name and time. The scenario’s general note asks for a “date and time stamp”. |
| Leave the file for the bank reviewer. Reopen Cedar as that reviewer. | Both reviewers can retrieve each document from this case and read Maria’s certification with the same timestamp. If any evidence is missing or unreadable, flag it for follow-up before relying on it. This handoff is assumed. |

[API checks](../../core/verifier/scenarios/s2_layered_ownership.test.ts) and [staff checks](../../core/verifier/scenarios/console_walk.cjs) cover scenario 2, step 6, G7. See [walk limits](notes.md).
