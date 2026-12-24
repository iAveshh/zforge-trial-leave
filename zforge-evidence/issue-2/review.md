# Review: issue-2

Diff reviewed: `origin/main...HEAD` (README, `docs/api.md`, `src/leave/days.ts`, `src/leave/holidays.ts`, `src/web/app.ts`, `src/web/html.ts`, `src/web/views.ts` and five test files), including commit d628b00, which made the holidays heading smaller.

Method: a reading of the diff by the verify agent. `/code-review` (medium) ran in an earlier verify run, before commit d628b00, and found nothing; it was not run again for that commit (one CSS rule and one test). `/simplify` was not run; simplification was judged by reading.

## Findings

1. Fixed: `docs/api.md`, which arrived with the merge from `main`, said that `days` does not consider holidays, and gave the cause of "The period has no working day" as a period with no Monday to Friday. Corrected in commit 9b374ca.
2. Fixed: AI review finding f-holiday-heading-size (low): the holidays heading rendered larger than the page title. Commit d628b00 adds an `h2` size of 1.15rem, below the `h1` size of 1.4rem, with a test. The rule applies to all pages; the only `h2` seen in the diff is the holidays heading.

No findings are open from this review.

## Spec compliance

- AC1: `HOLIDAYS` in `src/leave/holidays.ts` holds the four dated, named entries. Met.
- AC2: `countLeaveDays` skips listed dates; 2027-01-25 to 2027-01-29 gives 4. Met.
- AC3: a weekend date is already excluded, so a listed weekend date changes nothing. Met.
- AC4: `checkRequest` refuses a count of 0 before anything is stored; form and API are tested. Met.
- AC5: `newRequestPage` lists `holidaysFrom(today)` on both the new page and the error page, with the empty message. Met.
- AC6: the list page and both API responses take `days` from the store, which calls `countLeaveDays`. Met.

## Test results

Run by the verify agent on the current head: `npm test` 122 of 122 passed, `npm run build` passed.

## Limits (accepted in the spec, not findings)

- The list covers 2027 only.
- "Today" is the UTC date.
- A saved request made only of holidays and weekend days is listed with 0 days.
