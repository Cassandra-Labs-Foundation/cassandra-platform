# Experiment: read endpoint shapes from the handler code (2026-12-05)

Status: TRIAL. One local run, not part of the build, not committed at the time of writing.

## Question

Can an endpoint's request and response field names be read from its handler source by a script,
with no model, so the spec loop does not have to invent shapes?

## What was run

`shape_reader.py` (pattern matching on the handler text, reusing the function splitting of
`scripts/gen_endpoint_events.py`) against today's `core/core-api.yaml`, compared by
`shape_truth.py` with the shapes the spec already writes down. Run from the repo root:

    python3 docs/experiments/shape-reader/shape_reader.py

## Result

- The reader returned request field names for 321 of 346 write endpoints and response field
  names for 358 of 370 endpoints.
- Only 11 endpoints in the spec have a request shape and 25 a response shape to compare with.
- Agreement with those was poor (2 of 11 requests and 7 of 25 responses exact). Three
  disagreements were checked by reading the handler, and in all three the code was right and the
  spec wrong:
  - the transition endpoints read `to`; the spec says `to_state` and `reason`;
  - `POST /payments/wire/prepare` requires `source_account_id`, `amount_cents`, `beneficiary`;
    the spec says `account_number_id`, `amount`;
  - `POST /disputes` returns `{ data: { id } }`; the spec says a whole dispute object.
  Several spec request shapes are simply the whole resource (`POST /complaints`, `/disputes`,
  `/entities`, `/incidents`), which lists fields a caller cannot send.
- So the spec's existing shapes cannot serve as the answer key, and the reader's real accuracy
  is NOT measured. Known reader misses in this sample: it read no response for `POST /accounts`,
  `POST /entities`, `POST /transfers`, `POST /payments/wire/prepare`, and the single-item ACH and
  wire reads; it picks up `body` and `id` from validation messages as if they were fields.

## What it means

- Reading names from code is feasible and already more accurate than the hand-written shapes in
  the three cases checked.
- It is not yet trustworthy. It needs an answer key that is not the spec: the requests and
  responses the live flow tests in `core/verifier/flows/` actually exchange are the candidate.
- Types and required-ness are not attempted for responses; required is read for requests from
  "missing field" errors only.

## Second check: the live flow tests as the answer key (same day)

`flow_key.py` reads `core/verifier/flows/*.test.ts` and collects, per endpoint, the body fields
the flows send and the response fields they read. 1,415 calls matched 331 of 373 endpoints (33
calls did not match a spec path; 42 endpoints are called by no flow). Run from the repo root:

    python3 docs/experiments/shape-reader/flow_key.py

The key is a lower bound. It shows what the reader misses, not what it invents.

- Requests: 282 endpoints where a flow sends a body, 852 fields sent. The reader also found 838
  (98%). Nothing missed on 269 of 282 endpoints. The 13 misses are single fields the handler
  reads in a way the patterns do not catch.
- Responses: with the names that belong to error replies removed (`errors`, `title`, `detail`,
  `request_id`), 227 endpoints and 544 fields read; the reader found 417 (77%), nothing missed on
  138. `type` is ambiguous (an error reply has one, and so do some objects); leaving it out gives
  89% on 203 endpoints. The reader read nothing useful on about 10 endpoints. Most-missed:
  `status`, `id`, `warning`, `control_results`: responses built by a helper or by spreading a
  database row, which the reader handles poorly.
- Not measured by this key: fields the reader reports that are not real (it does take `body`
  from validation messages), field types, and the 42 endpoints no flow calls.

Reading: request names from code are reliable enough to generate. Response names need the
reader to follow helper functions and row spreads properly before they are.

## What became of this (2026-12-05)

The request half is now in the build: `scripts/gen_request_shapes.py` and
`scripts/check_request_shapes.py`. The response half followed the same day: `scripts/gen_response_shapes.py` and
`scripts/check_response_shapes.py`.
