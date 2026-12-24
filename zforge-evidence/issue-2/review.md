# Review: issue-2

Diff reviewed: `origin/main...HEAD` after `main` was merged into the branch (README, `docs/api.md`, `src/leave/days.ts`, `src/leave/holidays.ts`, `src/web/app.ts`, `src/web/html.ts`, `src/web/views.ts` and five test files).

Method: a reading of the diff and of `docs/api.md` by the verify agent. `/code-review` (medium) ran in the earlier verify run on the same code and found nothing; it was not run again, as the merge and this stage changed no code. `/simplify` was not run; simplification was judged by reading.

## Findings

1. Fixed: `docs/api.md`, which arrived with the merge from `main`, said that `days` does not consider holidays, and gave the cause of "The period has no working day" as a period with no Monday to Friday. Both were wrong with this change. Both lines were corrected in commit 9b374ca and pushed.

No findings are open.

## Spec compliance

- AC1: `HOLIDAYS` in `src/leave/holidays.ts` holds the four dated, named entries. Met.
- AC2: `countLeaveDays` skips listed dates; 2027-01-25 to 2027-01-29 gives 4. Met.
- AC3: a weekend date is already excluded, so a listed weekend date changes nothing. Met.
- AC4: `checkRequest` refuses a count of 0 before anything is stored; form and API are tested. Met.
- AC5: `newRequestPage` lists `holidaysFrom(today)` on both the new page and the error page, with the empty message. Met.
- AC6: the list page and both API responses take `days` from the store, which calls `countLeaveDays`. Met.

## Test results

Run by the verify agent after the fix: `npm test` 121 of 121 passed, `npm run build` passed.

## Limits (accepted in the spec, not findings)

- The list covers 2027 only.
- "Today" is the UTC date.
- A saved request made only of holidays and weekend days is listed with 0 days.
