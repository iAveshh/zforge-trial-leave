# Review: issue-27

Scope: `git diff origin/main...HEAD` over README.md, db/migrations/002_add_team.sql, src/db/store.ts, src/web/html.ts, src/web/views.ts and three test files. This is the second verify run, after the AI review fix (65fd5cb, one line of README.md).

Test run in this verify run, on the current head: `npm test` 112 of 112 tests passed, `npm run build` succeeded.

First verify run: `/code-review` (medium) found no correctness bugs and one nit; `/simplify` was not run, the diff was read for duplication and dead code. This run: the diff was read again, including the README fix; `/code-review` was not repeated, since only that documentation line changed.

## Spec compliance

All six acceptance criteria are met by the code and each has a test.

## Findings

### Resolved

- AI review f-2 (low, README.md): the migration example used number 002, which this change takes. Fixed in 65fd5cb; it now reads 003_add_reason.sql.

### Open

- AI review f-1 (decision, db/migrations/002_add_team.sql): whether it is acceptable to show each named person's team to anyone who can reach the server. A person has to answer on the pull request; no code was changed.
- Nit, not fixed: `test/app.test.ts`, "makes the table smaller on a narrow screen so five columns fit 375 px" only checks that the media rule is in the served page. It would not notice a page that scrolls sideways. The plan states this limit.

## Other notes

- The team lookup fallback in `requestListPage` (`?? ''`) is not expected to be reached: each request joins to a person, and the view receives all people.
- A person inserted without a team gets Maple (accepted in the spec). A team of only spaces is accepted; nothing in the app writes people.
