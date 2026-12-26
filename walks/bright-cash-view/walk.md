Provisional

# Oak looks at Bright's cash, and Ana can stop it

The job, its quotations and its success criteria are in the independent [sharing walk](../bright-sharing/walk.md).
This page only says which part of it can run today. The builder wrote it, so it adds no acceptance of its own.

**Who.** Ana Cruz, Bright's administrator, lets Kate Hall at Oak Ventures see balance, monthly spend and runway.

| In order | Runs today? | Check |
|---|---|---|
| Ana, Ben and Kate sign in personally. Their roles wait for the bank. Nobody, staff and the partner included, can give, open or remove the cash view. Nothing is saved and no view is counted. | Yes | `scripts/scenarios.sh --bright-cash-view`, the [script](../../core/verifier/scenarios/bright_cash_view.test.ts) |
| Staff ask who may see Bright's cash. The answer is nobody. | Yes | Same script |
| The bank opens the account, which makes Ana an active administrator. | No. It needs independent identity results and no provider is configured. | [Opening walk](../bright-opening/walk.md) |
| Ana gives Kate the view. Kate opens it. Each time is logged. Ana removes it and Kate's next request is refused. | No, for the same reason | Steps 5, 17, 17b and 5b of [scenario 1](../../core/verifier/scenarios/s1_founder_account_opening.test.ts) |
| Ana lists who may see the cash, and finds the permission to end without its number. Nobody else at Bright can list them. | No, for the same reason. The refusals run in the script above | Not scripted yet |
| Staff see the permission and each view on Bright's page. | No, for the same reason | The [console walk](../../core/verifier/scenarios/console_walk.cjs) |

See the [notes](notes.md) for the rules this build chose and what is unproven.
