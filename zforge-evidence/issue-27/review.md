# Review: issue-27

Scope: `git diff origin/main...HEAD` over the files in `zforge-work/changed-files.txt` (README.md, db/migrations/002_add_team.sql, src/db/store.ts, src/web/html.ts, src/web/views.ts and three test files).

Recorded test run (`test-output.txt`, `test-result.json`): `npm test && npm run build` exit 0, 112 of 112 tests passed.

`/code-review` (medium): no correctness bugs, one nit. `/simplify` was not run; the diff was read for duplication and dead code and nothing needed changing.

## Spec compliance

All six acceptance criteria are met by the code and each has a test.

## Findings

### Open (nit, not fixed)

`test/app.test.ts`, "makes the table smaller on a narrow screen so five columns fit 375 px": the test only checks that the media rule is in the served page. It would not notice a page that scrolls sideways. The plan states this limit, and the fit at 375 px was judged from the CSS, not seen in a browser.

## Other notes

- The team lookup fallback in `requestListPage` (`?? ''`) is not expected to be reached: each request joins to a person, and the view receives all people.
- A person inserted without a team gets Maple (accepted in the spec). A team of only spaces is accepted; nothing in the app writes people.
