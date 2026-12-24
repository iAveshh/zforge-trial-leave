# Mark today in the calendar

## Why
It is hard to find today in the month shown on the calendar page.

## What changed
The calendar page now shows the visible word Today and a 2px blue border on the present day, taken in UTC. A weekend day that is today keeps its weekend background. Other months mark nothing. The route reads the clock once per request, so the month shown and the day marked agree at midnight.

## How verified
`npm test && npm run build` exited 0, with 543 tests passed. The tests below are in test/calendar-page.test.ts. The page was not looked at in a browser, so the appearance on narrow and wide screens is not checked by eye. Security was reviewed by hand; no automated security scan ran.

- AC1: test/calendar-page.test.ts "marks only today on %s" (with and without month) - passed
- AC2: test/calendar-page.test.ts "gives today a border that the wide grid does not override" (checks the CSS rule, not the rendering) - passed
- AC3: test/calendar-page.test.ts "marks only today on %s" - passed
- AC4: test/calendar-page.test.ts "marks nothing in %s" - passed
- AC5: test/calendar-page.test.ts "takes today in UTC, whatever the time zone of the server" - passed
- AC6: test/calendar-page.test.ts "marks a weekend day that is today and keeps it a weekend" - passed

## Risk and rollback
Low risk: presentation only, with no data, API or configuration change. A reader far from UTC may for some hours see a marked day that differs from their local date. Roll back by reverting the pull request.

## Out of scope
Week numbers, local time zones, marking today on other pages, and updating an open page at midnight. The new request form still reads the real clock directly, as it did before this change.
