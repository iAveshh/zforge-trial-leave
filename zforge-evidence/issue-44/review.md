# Review (issue-44)

Scope: diff of `origin/main...HEAD` in `src/leave/calendar.ts`, `test/calendar.test.ts`, `test/calendar-page.test.ts` and `README.md`.

## Test and build

Workflow record: `npm test && npm run build`, exit 0; 542 tests passed in 12 files.

## Code review (`/code-review medium`)

No findings.

## Cleanup review (`/simplify`: reuse, simplification, efficiency, altitude)

No findings; no code changed.

## Spec compliance

1 and 2: met (`says which half`, page test `marks a half day`).
3: met (`both halves, in either order`).
4: met (`a whole day covers a half day`).
5: met (`says which half`, two requests).
6: met (`orders people by name`, page test `marks a half day`).
7: met (no list page file changed; existing list page tests pass).
8: met (`leaves out declined requests`, page test `leaves a declined request off the calendar`, `does not let a declined request change how the others show`).

## Open findings

None. Note: the configured build does not type-check the test files.
