# Add a report of days per type

## Why

The owner adds up the days of each leave type per person by hand.

## What changed

- A new page at `GET /report?year=YYYY` shows, for every person, the days of holiday, sick and other leave and the total for that year. Without `year` it shows the current year in UTC; a value that is not four digits gets a 400 page.
- Pending and approved requests are counted; declined and cancelled ones are not. A request across New Year is split between the years, and a half day counts 0.5.
- A "Report" link in the header of every page and a row in the README.
- The counting is a plain function in `src/leave/report.ts`. No new SQL, migration or dependency.

## How verified

`npm test` (868 tests passed) and `npm run build` passed. A code review and a manual security review found no defect; the security review skill could not run and no scanner or dependency audit was run. Not verified: the page was not looked at in a browser.

- AC1: test/report-page.test.ts "shows the days of each type and the total for everyone, by id" - passed
- AC2: test/report-page.test.ts "shows the days of each type and the total for everyone, by id" and test/report.test.ts "lists every person in the given order, with zeros" - passed
- AC3: test/report.test.ts "counts a %s request as %d" and test/report-page.test.ts "shows the days of each type and the total for everyone, by id" - passed
- AC4: test/report.test.ts "leaves out weekends and listed holidays" - passed
- AC5: test/report.test.ts "splits a request across New Year" - passed
- AC6: test/report.test.ts "counts half a day as 0.5 in the year of its date only" - passed
- AC7: test/report-page.test.ts "shows the current year in UTC without year" - passed
- AC8: test/report-page.test.ts "refuses year %j" and test/report.test.ts "refuses %j" - passed
- AC9: test/report-page.test.ts "is linked from the header of every page" - passed
- AC10: test/app.test.ts "wrong method" table, entry /report - passed
- AC11: test/docs.test.ts "describes the report page in the README" - passed
- AC12: test/report-page.test.ts "shows the days of each type and the total for everyone, by id" and "escapes names" - passed
- AC13: test/report-page.test.ts "refuses year %j" and "does not repeat the refused value" - passed

## Risk and rollback

- Sick days per person are now summed up for anyone who can reach the server; the sign-in is a demo. The single requests with their types were already visible.
- Public holidays are listed for 2027 only, so totals for other years count holiday weekdays as leave days.
- The rule for counting a half day now appears both in the report and in the store.
- If the default branch changes the same files before the merge, merging can conflict.
- No stored data changes; reverting the pull request removes the page.

## Out of scope

Charts, downloads, a JSON route, filters and a year picker.
