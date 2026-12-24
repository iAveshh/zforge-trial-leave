# Review of issue-25 (origin/main...HEAD)

Methods: /code-review (medium), /simplify (four cleanup agents), check of the diff against spec.md and plan.md.

## Spec compliance

All six acceptance criteria are met and each has a test. `npm test` (114 tests) and `npm run build` passed on the final code.

## Resolved

- README.md "Add a migration" gave `002_add_reason.sql` as an example of the next free number, which this change takes. Changed to `003_add_reason.sql` in commit d88e544.

## Open (not fixed)

- Minor, db/migrations/002_allowance.sql: there is no upper limit. A direct database write above 2^53 - 1 would be accepted, and node:sqlite would then throw when people are listed. The app has no way to write the column. The approved spec states that no upper limit is needed, so it was left for the approver.
- Cosmetic, test/store.test.ts: the fresh in-memory database setup is written three times.
- Cosmetic, test/migrate.test.ts: the leave request INSERT string appears twice.
- Cosmetic, tests: the "everybody has 25" check is repeated at database, upgrade and API level. Kept on purpose, each covers its own criterion.

Efficiency: nothing found.
