# Add a team calendar page

## Why

The list of requests does not show at a glance who is away on which day.

## What changed

- A new page at `GET /calendar` shows one month with the names of the people away on each day, with links to the previous and next month. Without `month` it shows the current month in UTC.
- Every leave request counts, whatever its status. Weekends are shaded and show no names.
- A month that is not real is refused with status 400 and a clear message.
- The header of every page has a "Calendar" link.
- Screens from 40rem wide show a seven-column grid starting on Monday; narrower screens show one row per day.
- The store has a query for the requests that overlap a period. The leave-day count, the calendar names and the shading now share one weekend rule.
- The README lists the new route. No schema change, no new dependency, no new setting.

## How verified

`npm test` (145 of 145 passed) and `npm run build` passed after main was merged into the branch. Code review found no bugs. The security review was a manual read of the diff with no findings; no scanner or dependency audit was run.

Not verified: the page was not viewed in a window 375 pixels wide, so please look at `/calendar` on a phone or a narrow window.

- AC1: test/calendar-page.test.ts "shows the current month in UTC" - passed
- AC2: test/calendar-page.test.ts "lists every day of the asked month in order" - passed
- AC3: test/calendar-page.test.ts "names who is away on weekdays and nobody at weekends"; test/calendar.test.ts "covers both ends and skips the weekend" - passed
- AC4: test/calendar.test.ts "shows the covered days of requests that cross the month"; test/store.test.ts "lists the requests that overlap a period" - passed
- AC5: test/calendar.test.ts "names a person once per day, in alphabetical order" - passed
- AC6: test/calendar-page.test.ts "names who is away on weekdays and nobody at weekends" and "stacks the days on a phone and uses a Monday-first grid from 40rem" - passed
- AC7: test/calendar-page.test.ts "links to the previous and next month across a year end" - passed
- AC8: test/calendar-page.test.ts "refuses month" (six values) - passed
- AC9: test/calendar-page.test.ts "is linked from the header of every page, in a header that can wrap" - passed
- AC10: manual check at 375 pixels; only the CSS and markup are tested - not verified
- AC11: test/calendar-page.test.ts "shows a name holding HTML as text" - passed
- AC12: test/calendar-page.test.ts "has no link past the ends of the range" - passed
- AC13: test/calendar-page.test.ts "lets the first month decide" - passed
- AC14: test/calendar-page.test.ts "refuses month" and "does not repeat the refused value" - passed

## Risk and rollback

Low to moderate: a read-only page. The main risk is date handling at month and year ends, which has tests. The page shows names and leave dates to anyone who can reach the server, as the request list already does. To roll back, revert the pull request.

## Out of scope

Changing leave from the calendar, a week view, public holidays and half days. Leaving out declined and cancelled requests is left to a later ticket.
