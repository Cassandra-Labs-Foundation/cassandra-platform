Provisional

# Summit Bio's existing signers obtain limited online access

## Why the work starts

"Summit Bio Inc., a client with $6,000,000 in its operating account after its Series A. CFO: Dan Wu. Controller: Lily Shah." Source is Nichol and Steff's Built-out scenarios 3, 2026-11-29, scenario 3. Dan turns on a sweep. Lily's later job is approval of a wire. The source does not describe how they obtain online access.

**Every acceptance condition below is an assumption for this demo.** Neither the named people nor the company are real. Use the existing-customer path only for an open bank-approved legacy business, outside any pending or held opening. This job establishes authority for the first four sweep steps alone. It confers no payment, general account, onboarding or delegated rights. It proves no original identity verification.

1. Before they sign in, the bank has an approved business checking account and a prior board resolution naming each signer and the scope of each mandate. Preserve a dated copy tied to this account and customer. No authority follows simply from an ownership percentage. For a test use a labeled E2E resolution, never a real person's signature. Refuse an unapproved or held account, an unrelated person, the same person twice, a missing signed copy and any attempt by TFE to create authority.
2. Dan and Lily each use their own password and second factor. Each claims only the authority on file. The bank sees two distinct pending claims, the supporting resolution, people, roles and account. A password alone, a partner assertion, a changed role or another person's proof cannot activate either one.
3. The bank reviewer checks the saved mandate against each claim, then records an individual reason and decision. TFE can neither approve nor expand a claim. A customer cannot activate themself or the other signer. The bank can retrieve the same decision, reviewer, timestamp, reason and mandate on reload. A duplicate cannot create new authority.
4. Dan opens the Summit sweep as administrator and Lily as approver, each under a separate authenticated session limited to this account and purpose. Neither gets general account or payment rights. A second company remains private. Confirm that terminating a session denies further access and leaves the bank's evidence intact. Provisional: a freeze on this account stops both existing sessions and refuses new ones while the bank's mandate, claims and decisions stay readable and unchanged. Once every freeze is released, a signer can sign in again and use the same limited access without a new bank decision.

A bank officer would retain the resolution, decision and authority history for a later review. The underlying authority of a board and any independent identity or legal review still require real evidence. This exercise cannot prove those matters.

## Provisional interfaces for the checks

Use a distinct existing-customer access job. Proposed route names, shape and labels can change while preserving the above outcomes.

- Bank POST /accounts/{account}/sweep-mandates with {signed_at, content_text, signers:[{person_entity_id, role, auth_user_id}]} records the bank's pre-existing mandate including pre-bound identity. One administrator and one approver. No direct new activation. Response 201 with id.
- Partner POST /sweep-mandates/{id}/claims with {person_entity_id,role} plus X-Client-Authorization Bearer proof returns 201 with id and status pending. Authenticate against the bank's pre-bound identity.
- GET /accounts/{account}/sweep-access as bank reads {account_id,entity_id,mandate:{id,content_text,signed_at,signers},claims:[{id,person_entity_id,role,status,approved_by,approved_at,reason,mandate_id}]}. The API must never disclose raw authentication identifiers, tokens or passwords here.
- Bank POST /sweep-access/{claimId}/approve with {reason} returns 200. Client uses existing /client-sessions exchange or equivalent and /client-sessions/current. Require active role with account_id and scope "sweep" only. No expansion of general client sessions.
- Signed-in bank reviewer in /members/{summit}?charter=bank, region "Sweep access", sees the copied resolution and an article per named signer, "Review reason" and "Approve sweep access". The TFE analyst cannot approve. After reload each article shows an active grant and the same reviewer, reason and time.

Use the labeled real demo project, explicit post-pilot opt-in, isolated loopback console and no production credentials. The access-only job stops before any receipt or sweep. Keep it independent of the scored scenario.
