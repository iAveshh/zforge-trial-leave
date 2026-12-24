# Review of issue-18

Diff reviewed: origin/main...HEAD, evidence folder excluded.

## Spec compliance

All nine acceptance criteria are met. Criteria 1 to 7 and 9 are covered by tests in test/rules.test.ts, test/store.test.ts and test/app.test.ts. Criterion 8 was checked by reading README.md.

## Findings

1. /code-review (medium): no bugs and no rule violations.
2. /simplify, reuse and simplification: src/leave/rules.ts defined MS_PER_DAY, a copy of DAY_MS in src/leave/days.ts. Fixed in commit d7b9798 (DAY_MS exported and imported). `npm test` (111 passed) and `npm run build` passed before the commit. This adds src/leave/days.ts to the change, one word only (`export`), which the plan did not list.
3. /simplify, efficiency and altitude: no findings.

## Open

None.
