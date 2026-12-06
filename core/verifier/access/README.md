# Route access: who can reach what, proven and run

Every operation in [core/core-api.yaml](../../core-api.yaml) declares
`x-audience` (partner, internal or public) and optionally `x-actors`. This
folder turns those declarations into a proof and then checks the running code
against it.

## Current state (2026-12-02)

- **All five access properties are proven** for every route in the spec, and
  every generated route's real handler agrees. Passing as of 2026-12-02.
- **Not committed** as of this entry.
- **Owner:** Lorenzo.

## How it fits together

| Step | File | What it does |
|---|---|---|
| Prove | `scripts/check_access.py` | for every caller there could be (any actor class, any token scope, or no token), proves which routes it can reach and fails when that contradicts the declared audience; writes `access.json` |
| Run | `access_diff.ts` | runs each actor class through the real `authenticate()` for every generated route, and calls every handler-gated internal route as a partner with network access denied; anything but a 404 fails |

Both run in `scripts/rebuild_artifacts.sh`.

## What this does and does not establish

- **Proven from the spec:** no request without a token reaches a non-public
  route; no partner token, however widely scoped, reaches an internal route; a
  token's scope never overrides a class restriction; every partner route is
  reachable by a partner; the public set is exactly the pinned list in
  `check_access.py`.
- **Run against the code:** an internal route with no `x-actors` relies on its
  handler refusing partners. That promise is not visible in the spec, so each
  such handler is actually called as a partner.
- **Limits:** the handler run covers the generated route table. The hand-wired
  routes in `index.ts` cannot be imported (the file serves on import), so
  `route_gating.test.ts` still covers those by reading source text. The run is
  hermetic: the drill's in-memory database, no network.
- **Not covered:** duty roles inside a class (for example which BSA role may
  decide a case), and row ownership between partners. The flows in
  `core/verifier/flows/` cover ownership.

## Files

- `access.json`: generated. Each route's audience, actors and how a partner is kept out.
- `access_diff.ts`: the run against the code.
- Log: [core/discussion-log.md](../../discussion-log.md), entries dated 2026-12-02.
