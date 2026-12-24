# Review: issue-16

Diff reviewed: origin/main...HEAD against spec.md and plan.md.

## Spec compliance
All 7 acceptance criteria are met and each has a test (test/sort.test.ts, test/app.test.ts). The README route table has the sort parameter.

## Code review
/code-review (medium): no bugs or rule violations found.

## Cleanup (/simplify)
Fixed and committed (7978560; npm test 124 passed, npm run build passed):
- The sort keys were listed twice: the type and the check now derive from the comparators in src/leave/sort.ts.
- The single-value check of the sort parameter in src/web/app.ts is now a destructuring, without a non-null assertion.

Left open, minor, no change in behaviour:
- The start order and the ties rely on the store's ORDER BY start date, id. This is the approved design and is stated in a comment on sortRequests.
- The query string is parsed with the same expression in two routes of app.ts.
- In test/app.test.ts the name and start orders coincide in the shared data; a separate test tells them apart.

No reuse or efficiency findings.
