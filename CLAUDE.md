# Working in this repo

## API changes start with the OpenAPI spec — always

`core/core-api.yaml` is the canonical reference for the whole system. The
router, the compliance vocabulary, the verifier's targets, and the UI's
contract are all **derived from it**, and CI gates fail when any of them
drift. Whether you are working on the core or the UI, do not add or change
an endpoint, field, or event by editing the implementation first — declare
it in the spec, regenerate, then implement.

### The workflow per change type

**New/changed endpoint** → add the operation under `paths:` with
`x-handler: "module.function"`, `x-tier`, `x-audience`
(`partner | internal | public`), and `x-actors` if route-gated. Then:

```bash
python3 scripts/gen_routes.py        # -> api/routes.gen.ts (the route table)
```

Write the handler with the standard signature
`(req, [pathParams...], db, requestId, ctx)`. Handlers needing bespoke wiring
(Blnk config, non-standard args) get `x-route: hand` and a hand-written entry
in `api/index.ts`. Every non-partner route must either declare `x-actors` or
self-gate with `requireInternalActor` (404 semantics) —
`route_gating.test.ts` enforces this, and pins the unauthenticated set.

Every operation describes its shapes: a `requestBody` for a write, and a
success response, each with a schema that names its fields or points at a
component that does (a bare `type: object` does not count). `python3 scripts/check_spec_architecture.py --check`
fails on any new operation without them, and on a required endpoint that
moves from `paths:` to `x-proposed-paths` (ratchet vs
`architecture-baseline.json`; bank fixes with `--update`, never grow it by
hand).

**New/changed architecture decision** → edit the decision in
`core/architecture-decisions.md` and the `requires`
block under it (one exact line per thing the spec must have; `none: <reason>`
when it asks nothing), and add a row to its revision history. Then
`python3 scripts/gen_architecture_checklist.py` rebuilds
`core/core-api-loop/prepare/architecture-spec.json` by code. Never edit that
generated checklist. A decision with no `requires` block fails the build.

**New/changed field** → add it to the schema in `components/schemas` (use
`x-column` if the wire name differs from the storage column). The
schema-parity gate stays red until a migration exists:
`python3 scripts/check_schema_parity.py` (ratchet vs
`schema-parity-baseline.json` — shrink it, never grow it by hand).

**Which endpoint emits which event** → never written by hand. `python3 scripts/gen_endpoint_events.py`
reads each operation's handler and stamps the events it emits as `x-emits`; that is what ties an
endpoint to the controls citing those events.

**What a write endpoint takes** → never written by hand. `python3 scripts/gen_request_shapes.py`
reads the body fields each handler takes and stamps the operation's `requestBody`;
`python3 scripts/check_request_shapes.py --check` fails when a live flow sends a field the shape
lacks. A field a flow sends on purpose that the handler ignores goes in
`request-shape-ignored.json` with its reason.

**What an endpoint returns** → never written by hand either. `python3 scripts/gen_response_shapes.py`
reads each handler's success responses and stamps them; `python3 scripts/check_response_shapes.py --check`
fails when a live flow reads a field the shape lacks (exceptions, with reasons, in
`response-shape-ignored.json`).

**New event code** → register it in `x-events` (subject + canonical verb
from `x-event-types`) *before* the core emits it —
`scripts/check_emitted_coverage.py` fails otherwise. Emit codes in canonical
dotted spelling (`scripts/code_format.py` is the grammar).

**New/changed gate decision** (a limit, a condition, the order of checks,
refuse versus alert) → edit `x-gates`, never the handler's numbers. A rule
names its `when`, its `effect` and the evidence ids it `records`; a property
names what must hold for every movement. Which control a rule serves is never
written by hand: each policy's `<slug>.requirements.json` (compiled from its
policy document `<slug>.md` by `scripts/compile_requirements.py`) states what
the policy requires of the gate, the solver proves the rules meet it, and the
links fall out of that proof. The order is one-way: a person edits `prompt.md`
(an agent never does; it proposes wording), CI regenerates the policy from it
and recompiles the requirements into the same pull request, and the rules must
then meet them. `scripts/compile.sh <slug>` (add `--via cli` with no API key)
runs the compile and the proof locally; doc-gate fails a policy whose
requirements file is out of date.
`scripts/gen_gate_rules.py` compiles the rules into `api/gate_rules.gen.ts`,
which the handler calls; `scripts/check_gates.py` proves the properties with a
solver; `core/verifier/gates/gate_diff.ts` fails when the handler does anything
the rules don't say. Route access gets the same treatment from `x-audience` /
`x-actors`: `scripts/check_access.py` and `core/verifier/access/access_diff.ts`.
Both need `z3-solver` (the repo-root `.venv` has it).

**UI-reachable surface** → mark the GET operation `x-ui-surface: true`
(+ its query parameters), then `python3 scripts/gen_ui_contract.py`
regenerates the proxy allowlist and TS types. Never widen
`ui/src/lib/coreApi.allowlist.json` by hand — it is generated.

**Unimplemented design ideas** → `x-proposed-paths`, never `paths:`.
`scripts/check_route_parity.py` fails on any operation with no route and any
route with no operation.

### After any spec change, regenerate the cascade

```bash
./scripts/rebuild_artifacts.sh
```

The dependency order lives in that one script;
`.github/workflows/extract-artifacts.yml` runs the same file in CI
(auto-commits on main; PRs rebuild + gate without committing).

The cascade ends with the documentation pair: `gen_state.py` regenerates
`STATE.md` (the one page of live numbers — link to it instead of embedding
counts in prose), and `check_doc_claims.py` **fails the build** when a
hand-written doc references a path that doesn't exist or a number that
disagrees with the artifacts. If it goes red after your change, fix the doc
it names — never by loosening the checker.

The same pair is enforced **before every push**: enable the hook once per
clone with `git config core.hooksPath .githooks` (the pre-push hook runs
`gen_state.py --check` + `check_doc_claims.py` in ~1s), and
`.github/workflows/doc-gate.yml` runs the identical checks on every push
and PR with no path filter — so documentation cannot land stale even when
the artifact cascade's triggers don't fire.

### Why this rule exists

In July 2026 the spec's paths described 119 endpoints that didn't exist while
345 running routes were invisible to it, a floor-control file pointed at
renamed control ids for a month, and the core emitted 41 event codes the
vocabulary had never heard of — because each artifact drifted wherever it had
no consumer that failed. The gates encode the lesson: **an artifact is only
canonical if something goes red when it lies.** Don't bypass a red gate by
editing a generated file or growing a baseline; fix the spec or the
implementation until they agree.

### One standing exception

Pynthia is a narrow bank: **lending is deliberately unrouted**
(`lending.ts`, `lending_underwriting.ts`, `collections.ts`, the
`/fair-lending` application handlers). Their handlers and drill coverage
stay, but do not route them or add their operations to `paths:` without an
explicit product decision — the exclusion is documented in `api/index.ts` and
the emitted-events inventory.
