# Review of issue-18

Diff reviewed: origin/main...HEAD, evidence folder excluded, after the merge of main into the branch.

## Spec compliance

All nine acceptance criteria are met. Criteria 1 to 7 and 9 are covered by tests in test/rules.test.ts, test/store.test.ts and test/app.test.ts. Criterion 8 was checked by reading README.md.

## Findings

1. /code-review (medium), first verify run: no bugs and no rule violations.
2. /simplify, reuse and simplification, first verify run: src/leave/rules.ts defined MS_PER_DAY, a copy of DAY_MS in src/leave/days.ts. Fixed in commit d7b9798 (DAY_MS exported and imported). This adds src/leave/days.ts to the change, one word only (`export`), which the plan did not list.
3. /simplify, efficiency and altitude, first verify run: no findings.
4. This run: the merge of main brought in docs/api.md, which lists the API errors and did not have the new start date limit. Fixed in commit 0626ab0 (one error row and the startDate field description). `npm test` (111 passed) and `npm run build` passed before the commit. The plan did not list this file, which was not on main when the plan was written.

/code-review and /simplify were not run again in this run: the source and test diff was read again and is the one they reviewed.

## Open

None.
