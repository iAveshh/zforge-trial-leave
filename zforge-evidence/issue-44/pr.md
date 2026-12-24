# Show half days in the calendar

## Why

The calendar showed a person with half a day off as away for the whole day, and showed people as away for declined requests.

## What changed

The calendar now shows a half day as the name with ", morning" or ", afternoon". A person with both halves on one day, or a whole day, shows once with the name alone. Declined requests are left off the calendar, while pending and approved ones stay. The README notes this.

## How verified

The test command and the build passed: 542 tests in 12 files. The code review and the cleanup review found nothing. The security review was done by reading the code; the security-review skill was not permitted in this run. Not verified: the page was not viewed in a browser, so wrapping of longer entries was not checked; the build does not type-check the test files.

- AC1: test/calendar.test.ts "says which half for a morning request" and test/calendar-page.test.ts "marks a half day, with a name holding HTML still shown as text" - passed
- AC2: test/calendar.test.ts "says which half for a afternoon request" and test/calendar-page.test.ts "marks a half day, with a name holding HTML still shown as text" - passed
- AC3: test/calendar.test.ts "shows the name alone for both halves, in either order" - passed
- AC4: test/calendar.test.ts "shows the name alone when a whole day covers a half day, in either order" - passed
- AC5: test/calendar.test.ts "says which half for a morning request" and "says which half for a afternoon request" - passed
- AC6: test/calendar.test.ts "orders people by name, not by the name with its half" and test/calendar-page.test.ts "marks a half day, with a name holding HTML still shown as text" - passed
- AC7: manual check of the changed file list (no list page file changed) and the existing list page tests - passed
- AC8: test/calendar.test.ts "leaves out declined requests and keeps pending and approved ones" and "does not let a declined request change how the others show", test/calendar-page.test.ts "leaves a declined request off the calendar and keeps it on the list" - passed

## Risk and rollback

Display only; no stored data, migration, setting or dependency changes. The calendar shows fewer people than before, because past and future declined requests are left off; they stay on the list page and in the export. Two half-day requests of one person on one day cannot be booked through the app today, so that case is tested on the calendar rules only. Revert the pull request to roll back.

## Out of scope

The list page, booking rules (including booking the other half of a day), the API, the CSV export and marking whether a request is pending or approved.
