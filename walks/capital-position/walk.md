Provisional

# Record a capital position and decide which actions can proceed

Lorenzo asked to “keep iterating until everything passes end to end” in the 2026-12-24 release request. The [project’s capitalization policy](../../compliance/policies/capitalization/capitalization.md) says “The CFO computes the net worth ratio each quarter” (CP-02), “The contingency action record is write-restricted to the CFO” (CP-08) and “execution is blocked until all approvals are recorded” (CP-09). CP-09 also requires a review “for compliance with the distribution restriction” and records “Board approval logged” and “Execution logged”.

**Assumptions.** The CFO is reviewing a $50,000 subordinated debt proposal alongside other possible actions. These figures, the sequence and the filing of the evidence are a demo exercise. The approval references are test inputs. No CFO interview or finished Board record was supplied.

1. Start with $10 million net worth on $100 million in assets. As the CFO, record the dated position, then read it back. The 10% ratio is above the project’s CP-04 buffer target, so the position should permit distributions. An unknown position, a partner submission or an unsupported action must be refused. These refusal cases use the assumed workflow and the [internal API contract](../../core/core-api.yaml).
2. The Board reference is available but preapproval for the $50,000 debt is pending. Try to execute it. Check the specific refusal and confirm there is no action on file. Repeat with a $5,000 distribution marked restricted and an asset sale missing the Board resolution. Each must fail without creating its action record under the CP-09 approval and distribution checks.
3. Record a separate $20,000 secondary capital proposal awaiting approval. Confirm the saved pending status and proposal event. There must be no execution time or execution event. This uses CP-09’s distinction between proposal and execution.
4. Return to the $50,000 debt with both test approval references. Record execution and reconcile the saved Board and preapproval references, execution time, Board decision, execution and memo events. Check the contingency event for subordinated debt and the exact amount under CP-08 and CP-09.
5. A second dated position shows $5 million net worth on the same assets. Check its saved restriction. Request a $5,000 distribution without declaring the restriction. The recorded 5% position must prevent execution under CP-04 and CP-09. Keep the two outcomes with the run evidence for review before removing the demo action and position records.

See [script and limitations](notes.md).
