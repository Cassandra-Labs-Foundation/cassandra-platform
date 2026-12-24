Provisional

# Review Cedar Health's trustee and control person

Lorenzo's request on 2026-12-24 was “Go ahead and set up that goal for all four scenarios. Start with Cedar Health and keep iterating until everything passes end to end.”

This walk uses scenario 2 of “Built-out scenarios 3_11.29.2026_Nichol and Steff.docx” in Lorenzo's Downloads folder, checked on 2026-12-24. The [checklist](../../core/verifier/scenarios/CHECKLIST.md) and [decisions](../../core/verifier/scenarios/DECISIONS.md) map the case to the existing evaluation. No recording of a staff review was available.

**Who and why.** “A TFE analyst writes a recommendation” (step 7). “The bank's BSA officer, a different person, approves” (step 8). The walk assumes the TFE analyst and the bank reviewer can both see who acts for the trust and who controls Cedar. The bank reviewer's read access is separate from the BSA officer's authority to approve.

**Assumptions.** The case identifies “Maria Stone (CEO, 30%)” and does not name Cedar's control person. Use Maria as the control person for this test and record the appointment separately from her ownership. Q3 about where to keep roles and Q4 about treating the trustee as a beneficial owner remain open.

| What happens | What the reviewer should find |
|---|---|
| Cedar's file arrives with Hill Holdings at 45%. Hill lists Park Family Trust at 60%. | The trust's indirect interest is 27%. The case identifies John Park as trustee. The existing ownership walk checks the calculation separately. |
| Read the trust certification and check John's identity. | “Record John as a beneficial owner in his role as trustee. Verify his identity and screen him.” (step 3). His appointment belongs to Park Family Trust. The bank reviewer must see him as trustee on the trust's 27% line beside the other qualifying positions, Maria at 30% and Sam at 28%. |
| Before the enhanced review, verify Maria and record her appointment for Cedar Health Inc. | “three beneficial owners and one control person are verified” (end state). Maria is the assumed control person. Her name on an ownership line alone is insufficient. |
| The analyst and bank reviewer independently reopen the two files. | Each sees John Park with “Trustee” on Park Family Trust and Maria Stone with “Control person” on Cedar Health Inc. Each pairing survives a fresh read of that specific record. These are assumed ways of recognizing the two appointments. |
| Leave the assignments on file for the bank's decision and subsequent review. | Reopening Cedar still identifies the same control person. If evidence is missing, flag the file for follow-up. This follow-up is assumed. The broader scenario separately checks enhanced review and account opening. |

The scripted checks are in [the core scenario](../../core/verifier/scenarios/s2_layered_ownership.test.ts) and [the staff walk](../../core/verifier/scenarios/console_walk.cjs). See [notes](notes.md) for what they establish.
