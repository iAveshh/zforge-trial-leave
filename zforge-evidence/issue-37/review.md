# Review of issue-37

## Scope

`origin/main...HEAD` after main (with paging, ticket 33) was merged in: three new files (`test/count-statements.ts`, `test/count-statements.test.ts`, `test/start-page.test.ts`) and evidence. No file under `src/` or `db/`, and no existing test, is changed.

## Spec compliance

- AC1, AC2: `test/start-page.test.ts` checks the statement count at 0, 1 and 5,000 requests and exactly one statement naming `leave_requests` at each. Met.
- AC3 (revised for paging): the second test checks 5,000 day counts and `PAGE_SIZE` (50) table rows. Met.
- AC4: `test/count-statements.test.ts` covers repeated `run`, `get`, `all`, `iterate` and `exec`. Met.
- AC5: `src/leave/days.ts` is not in the diff. Met.
- AC6: only new test files. In this run `npm test` (536 of 536) and `npm run build` passed. Met.

## Checks

- `/code-review low`: returned no findings.
- The guard can fail on the current code: with `listRequests` temporarily changed to read each person and convert each row twice, both start page tests failed (statement counts 2, 3, 5002; 10,000 day counts). The source was put back, `git status` listed no source file, and `npm test` passed again.
- Simplify pass: the four-reviewer pass of the earlier verify run was not repeated. The change since then (the row assertion, its import and the test name) was read by hand; nothing to simplify.

## The recorded failure

`test-output.txt` and `test-result.json`, as read in this run, show exit 1: the old test "gives it one row" expected 5,000 rows and got 50. That is the test from before commit 8858209, which changed the test and AC3. On the current HEAD both commands pass. The workflow records the tests again after this run.

## Open, for the human reviewer

- AC3 was changed after the spec and plan approvals (commit 8858209, from 5,000 rows to 50). Please confirm the new wording.
- `plan.md` still shows the test with 5,000 rows.
- Parts of `spec.md` predate paging: it lists paging as a non-goal and says `GET /` runs three statements (it now runs two).
- With paging, `GET /` still reads all stored requests and counts the days of each, then keeps 50 (`src/web/app.ts:170-172`).
- Minor and optional, from the earlier simplify pass: server start and stop code repeats `test/app.test.ts`; `[...executed]` is an unneeded copy; the `createTagStore` guard has no test of its own.

## Limits

- The reported slowness is not addressed and nothing was timed against a target.
