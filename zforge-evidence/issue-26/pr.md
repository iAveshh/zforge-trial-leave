# Show the days left on the person page

## Why

A person cannot see how many days of holiday they have left this year.

## What changed

The person page now shows three figures for the current year (UTC): the allowance, the holiday days asked for and the days left. A line under them says that only holiday counts against the allowance, sick and other leave do not, and pending and approved requests count, only with their days in that year. Days left below zero are marked in words ("over the allowance") and in style.

The count is the one the report page already uses; the counting code itself is unchanged. The current-year expression shared by the report page and the person page now has one name. The README row for the person page is updated. There is no schema, API or configuration change.

## How verified

The test run passed (20 files, 904 tests) and the build passed, both again after the last commit. Code review found nothing; the cleanup pass led to one small refactor. A manual security review of the diff had no findings. The page was checked through automated page tests only; it was not looked at in a browser.

- AC1: test/person-page.test.ts "shows the whole allowance as left without requests, between the role and the list" and "counts pending and approved holiday" - passed
- AC2: test/person-page.test.ts "says what counts" - passed
- AC3: test/person-page.test.ts "counts pending and approved holiday" - passed
- AC4: test/person-page.test.ts "counts neither sick nor other leave" - passed
- AC5: test/person-page.test.ts "counts neither declined nor cancelled requests" - passed
- AC6: test/person-page.test.ts "counts only the days of this year of a request that starts in the previous one" and "counts only the days of this year of a request that ends in the next one" - passed
- AC7: test/person-page.test.ts "leaves out a request with no day in this year" - passed
- AC8: test/person-page.test.ts "counts half a day as 0.5" - passed
- AC9: test/person-page.test.ts "shows the whole allowance as left without requests, between the role and the list" - passed
- AC10: test/person-page.test.ts "marks days left below zero in words and in style", "marks half a day over" and "does not mark exactly zero" - passed
- AC11: test/person-page.test.ts "takes the year of the app's clock in UTC" - passed
- AC12: manual check of the diff (the page calls the shared count, which is unchanged) and test/report.test.ts and test/report-page.test.ts - passed
- AC13: test/docs.test.ts "describes the figures of the person page in the README" - passed

## Risk and rollback

The person page and the report page share one count, so a later change to it affects both. The figures are visible to anyone who can open the app, as the requests already are. The public holiday list starts in 2027, so for 2026 no day is left out as a holiday. The list of requests still shows every type and the full length of each request, so its days column does not add up to the figure asked for. Rollback is a revert of the pull request; no data needs restoring.

## Out of scope

Moving days to the next year, refusing or warning about requests over the allowance, editing the allowance, showing other years, showing the figures elsewhere, and changing what the report page shows.
