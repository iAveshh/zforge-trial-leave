# Answer unknown API routes with JSON

## Why

Unknown paths under `/api/` answered with plain text, which breaks API clients.

## What changed

An unmatched request under `/api/` now gets 404 with the JSON body `{"error":"Not found"}`. This includes an unsupported method on a known API path, such as `DELETE /api/requests`. Other unmatched requests keep the plain-text answer. Tests and a README sentence come with it.

## How verified

`npm test` (119 of 119 tests passed) and `npm run build` (passed), as recorded by the workflow. The diff was reviewed against the spec with no findings, and the security review was done by hand because the security-review skill was not permitted in this run. No separate manual run of the app and no deploy was done in this stage.

- AC1: test/app.test.ts, "answers a JSON 404 to GET ..." (four paths) - passed
- AC2: test/app.test.ts, "answers a JSON 404 to POST, PUT and DELETE /api/nothing" and "answers a JSON 404 without a body to HEAD under /api/" - passed
- AC3: test/app.test.ts, "answers a JSON 404 to DELETE /api/requests" - passed
- AC4: test/app.test.ts, "answers a plain-text 404 to ..." - passed
- AC5: the existing tests, unchanged, in `npm test` - passed

## Risk and rollback

Low risk: only 404 answers under `/api/` change. A client that matched the plain text there would now see JSON. Roll back by reverting the pull request.

## Out of scope

Error codes, the plain-text 413 and 500 answers, and 405 answers.
