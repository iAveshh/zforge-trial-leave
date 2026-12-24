# Review of issue-37

## Scope

`origin/main...HEAD` after main was merged in again: three new files (`test/count-statements.ts`, `test/count-statements.test.ts`, `test/start-page.test.ts`) and evidence. No file under `src/` or `db/`, and no existing test, is changed.

## Spec compliance

- AC1, AC2: `test/start-page.test.ts` checks the statement count at 0, 1 and 5,000 requests and exactly one statement naming `leave_requests` at each. Met.
- AC3: the second test checks 5,000 day counts and `PAGE_SIZE` (50) table rows. Met.
- AC4: `test/count-statements.test.ts` covers repeated `run`, `get`, `all`, `iterate` and `exec`. Met.
- AC5: `src/leave/days.ts` is not in the diff. Met.
- AC6: only new test files. In this run `npm test` (831 of 831, 17 files) and `npm run build` passed. Met.

## Checks

- `/code-review low origin/main...HEAD`: returned no findings.
- Read by hand against the merged code: `GET /` now takes a person filter (`src/web/app.ts:229-253`) and still reads the people once and the requests once. The start page tests cover the unfiltered page.
- From an earlier verify run, not repeated in this one: with `listRequests` temporarily changed to read each person and convert each row twice, both start page tests failed, and the source was then put back.

## Open, for the human reviewer

- AC3 was changed after the original spec and plan approvals (from 5,000 rows to 50, because the list has pages). Please confirm the wording.
- `plan.md` still shows the test with 5,000 rows.
- `GET /` still reads all stored requests and counts the days of each, then keeps 50 (`src/web/app.ts:248-250`).
- Minor and optional, from an earlier simplify pass: server start and stop code repeats `test/app.test.ts`; `[...executed]` is an unneeded copy; the `createTagStore` guard has no test of its own.

## Limits

- The reported slowness is not addressed and nothing was timed against a target.
