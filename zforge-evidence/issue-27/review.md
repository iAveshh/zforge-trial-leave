# Review: issue-27

Scope: `git diff origin/main...HEAD` over README.md, docs/api.md, db/migrations/002_add_team.sql, src/db/store.ts, src/web/html.ts, src/web/views.ts and three test files. This is the third verify run, after `main` was merged into the branch.

Test run in this verify run, after the docs/api.md fix (e8d2fc3): `npm test` 112 of 112 tests passed, `npm run build` succeeded.

First verify run: `/code-review` (medium) found no correctness bugs and one nit; `/simplify` was not run, the diff was read for duplication and dead code. This run: the diff was read again; `/code-review` was not repeated, since the code files are as reviewed and only documentation changed here.

## Spec compliance

All six acceptance criteria are met by the code and each has a test.

## Findings

### Resolved

- AI review f-2 (low, README.md): the migration example used number 002, which this change takes. Fixed in 65fd5cb; it now reads 003_add_reason.sql.
- docs/api.md came in with the merge from `main` and did not list the `team` field of `GET /api/people`. Fixed in e8d2fc3: the field table and the example now include it.
- AI review f-1 (decision): showing each named person's team to anyone who can reach the server. The recorded answer from iAveshh on the pull request is option a, accept it, as this is a demo with made-up people. No code change.

### Open

- Nit, not fixed: `test/app.test.ts`, "makes the table smaller on a narrow screen so five columns fit 375 px" only checks that the media rule is in the served page. It would not notice a page that scrolls sideways. The plan states this limit.

## Other notes

- The team lookup fallback in `requestListPage` (`?? ''`) is not expected to be reached: each request joins to a person, and the view receives all people.
- A person inserted without a team gets Maple (accepted in the spec). A team of only spaces is accepted; nothing in the app writes people.
