# Coverage and limitations

Independent Codex walk author, 2026-12-25 UTC, baseline cccbdaa. This walk maps the existing Deno flows in core/verifier/flows. Run the entire dashboard.test.ts and records_admin.test.ts against the populated demo. Keep the raw step results, including the first failed request. A missing mismatch after a failed reconcile is inconclusive until the request succeeds. A timeout is a failure even if a later read succeeds.

The dashboard flow checks the deployed API consumed by the console. It uses a partner for account setup and the demo’s public dashboard for review. It does not inspect rendered charts. The heartbeat checks sample activity and recency. They do not independently count every control in every bucket. The weekly check estimates the settlement bucket from the time just before the rejected attempt. If a run crosses a bucket boundary, compare the actual settlement time with the reported buckets.

The records flow uses a staff token. It sets the destroyed timestamp of the third test box directly because there is no physical destruction route. It checks a numeric response count and reads each finding by box ID. It does not establish an exact global count, a list of IDs in the response or physical destruction. Shared demo data can include unrelated discrepancies.

The windows, test amounts, box arrangements, handoff and review criteria are provisional assumptions from the release brief and existing scenario setup. No staff interview or real filing establishes them independently. The walk author has not exercised either service. The builder owns live verification.
