# Review: issue-17

Diff reviewed: `origin/main...HEAD`. Outside the evidence folder it changes only `README.md` and `docs/api.md`.

## Methods

- `/code-review` at low effort: no findings reported.
- Manual comparison of `docs/api.md` with `src/web/app.ts`, `src/leave/rules.ts`, `src/leave/days.ts`, `src/db/store.ts`, `src/server.ts` and `db/migrations/001_first.sql`: routes, fields, ordering, statuses, message texts, order of the checks, the 16384-byte and 366-day limits, and the seeded people agree. `curl` examples were not run.
- Independent reviewer subagent: APPROVE, with one non-blocking finding. It could not run git, so it did not itself confirm the list of changed files.
- `/simplify` not run: no code changed.

## Findings

1. Resolved. The error wording in `docs/api.md` read as covering every error of the application, but the form routes (`POST /requests`, `POST /act-as`) answer 400 without JSON. The two sentences are now limited to the routes on the page (commit 46c3259). Tests (104 passed) and build succeeded before the commit.

None open.

## Acceptance criteria

All eight are met.
