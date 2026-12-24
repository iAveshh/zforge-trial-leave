# Review: issue-2

Diff reviewed: `origin/main...HEAD` (README, `src/leave/days.ts`, `src/leave/holidays.ts`, `src/web/app.ts`, `src/web/html.ts`, `src/web/views.ts` and five test files).

Method: `/code-review` (medium) plus a reading of the diff and the touched files by the verify agent. `/simplify` was not run; simplification was judged by reading, and nothing was changed.

## Findings

None. No code was changed in this stage.

## Spec compliance

- AC1: `HOLIDAYS` in `src/leave/holidays.ts` holds the four dated, named entries. Met.
- AC2: `countLeaveDays` skips listed dates; 2027-01-25 to 2027-01-29 gives 4. Met.
- AC3: a weekend date is already excluded, so a listed weekend date changes nothing. Met.
- AC4: `checkRequest` refuses a count of 0 before anything is stored; form and API are tested. Met.
- AC5: `newRequestPage` lists `holidaysFrom(today)` on both the new page and the error page, with the empty message. Met.
- AC6: the list page and both API responses take `days` from the store, which calls `countLeaveDays`. Met.

## Test results

Recorded by the workflow: `npm test` 121 of 121 passed, `npm run build` exit 0.

## Limits (accepted in the spec, not findings)

- The list covers 2027 only.
- "Today" is the UTC date.
- A saved request made only of holidays and weekend days is listed with 0 days.
