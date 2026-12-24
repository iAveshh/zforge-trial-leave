# Review of issue-37

## Scope

`origin/main...HEAD`: three new files (`test/count-statements.ts`, `test/count-statements.test.ts`, `test/start-page.test.ts`) and evidence. No file under `src/` or `db/`, and no existing test, is changed.

## Spec compliance

- AC1, AC2: `test/start-page.test.ts` checks the statement count at 0, 1 and 5,000 requests and exactly one statement naming `leave_requests` at each. Met.
- AC3: the second test checks 5,000 day counts and 5,000 table rows. Met.
- AC4: `test/count-statements.test.ts` covers repeated `run`, `get`, `all`, `iterate` and `exec`. Met.
- AC5: `src/leave/days.ts` is not in the diff. Met.
- AC6: only new test files; the recorded `npm test` (127 passed) and `npm run build` exit 0. Met.

## Checks

- `/code-review low`: returned no findings.
- The guard can fail: with `listRequests` temporarily changed to read each person and convert each row twice, both start page tests failed (statement counts 3, 4, 5003; 10,000 day counts). The source was put back and `git status` was clean.

## Simplify pass (four reviewers)

Nothing was changed. Open, all minor and optional:

- `test/start-page.test.ts` repeats the server start and stop code of `test/app.test.ts`; sharing it would mean editing an existing test (AC6).
- Requests are seeded with raw SQL, which is deliberate (the spec asks for direct insertion).
- The 5,000-request page is visited once in each of the two tests; the whole file took under half a second.
- Seeding happens after the counter is installed, and its statements are then discarded.
- `[...executed]` is an unneeded copy, and the three-element `toEqual` could be a set size check.
- The `createTagStore` guard has no test of its own; it is kept so that such executions fail loudly.
- The counter test calls `get`, `all` and `iterate` twice on purpose (AC4).

## Limits

- The reported slowness is not addressed and nothing was timed against a target.
