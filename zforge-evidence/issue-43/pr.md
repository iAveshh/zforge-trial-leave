# Show public holidays in the calendar

## Why

The calendar showed people as away on a public holiday, although holidays are not counted as leave days.

## What changed

- A public holiday on the calendar shows its name and nobody as away, whatever the status of the requests that cover it.
- A holiday day has a double border on all sides, in the stacked and the 7-column layout, so it differs from weekend and ordinary days without relying on colour.
- A holiday that falls on a weekend keeps the weekend shading and also has the holiday name and border.
- The holidays are the ones already listed in the code. No database, API or dependency change.

## How verified

`npm test` passed (543 tests) and `npm run build` passed. Existing expectations that relied on 1 January 2027 being an ordinary day were changed on purpose.

- AC1: test/calendar-page.test.ts "names and marks the holidays of $month, and no other day" - passed
- AC2: test/calendar-page.test.ts "shows nobody on a holiday, whatever the status of the request" - passed
- AC3: test/calendar.test.ts "shows nobody on a holiday and keeps the days around it" - passed
- AC4: test/calendar-page.test.ts "gives only a holiday a double border, in both layouts" - passed
- AC5: test/calendar-page.test.ts "keeps both markings on a weekend holiday and escapes its name" - passed
- AC6: test/calendar-page.test.ts "names and marks the holidays of $month, and no other day" - passed

Not verified: the page was not rendered in a browser, so the look of the border and the wrapped name is checked only through the CSS text. The test files were not type-checked in this run; that is left to CI. The security review was manual; no scanner ran.

## Risk and rollback

Small change to the calendar page only, with no data change. The calendar no longer shows who asked for leave across a holiday on that day; the request list still shows the whole period. Roll back by reverting the pull request.

## Out of scope

Holidays per country, the holiday list, how leave days are counted, the API and the CSV export. The README route table still describes the calendar only as who is away.
