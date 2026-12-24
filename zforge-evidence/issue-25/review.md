# Review of issue-25 (origin/main...HEAD)

Methods: the earlier verify run used /code-review (medium), /simplify and a check against spec.md and plan.md. This run, after `main` was merged into the branch, read the product diff against spec.md again and checked it against what the merge brought in. /code-review and /simplify were not run again: the code is as it was, and the only new edit is documentation.

## Spec compliance

All six acceptance criteria are met and each has a test. `npm test` (114 tests) and `npm run build` passed on the final code.

## Resolved

- docs/api.md, which came from `main` with the merge, did not list `allowanceDays` for `GET /api/people`. Added the field and updated the example in commit e701ba4.
- README.md "Add a migration" gave `002_add_reason.sql` as an example of the next free number, which this change takes. Changed to `003_add_reason.sql` in commit d88e544.

## Decided by the owner

- AI review d-1 (allowances readable by anyone who can reach the server): accepted, as this is a demo with made-up people.

## Open (not fixed)

- Minor, db/migrations/002_allowance.sql: there is no upper limit. A direct database write above 2^53 - 1 would be accepted, and node:sqlite would then throw when people are listed. The app has no way to write the column. The approved spec states that no upper limit is needed, so it is left for the approver.
- Cosmetic, test/store.test.ts: the fresh in-memory database setup is written three times.
- Cosmetic, test/migrate.test.ts: the leave request INSERT string appears twice.
- Cosmetic, tests: the "everybody has 25" check is repeated at database, upgrade and API level. Kept on purpose, each covers its own criterion.
