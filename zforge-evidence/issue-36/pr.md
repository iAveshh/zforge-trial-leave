# Add the type to the CSV export

## Why

Payroll needs to know which leave is sick leave, and the CSV export did not say.

## What changed

`leave.csv` has a new column `Type` after `Days`, holding the stored type of each request: `holiday`, `sick` or `other`. The other columns keep their order. The README description of the export names the column and its values.

## How verified

`npm test` passed (838 of 838 tests) and `npm run build` passed, run on files equal to the merge commit. The pull request was already merged when this verification ran. No manual download in a browser or spreadsheet was done in this run, and payroll's own import was not tried.

- AC1: test/csv.test.ts "writes only the header row when there are no requests" and test/app.test.ts "downloads all requests as leave.csv" - passed
- AC2: test/csv.test.ts "writes the type %s after the days" (holiday, sick, other) - passed
- AC3: test/app.test.ts "downloads all requests as leave.csv" (full rows) - passed
- AC4: test/csv.test.ts "writes only the header row when there are no requests" and test/app.test.ts "holds only the header row when nothing matches" - passed
- AC5: manual check of the README paragraph against the header in src/web/csv.ts - passed

## Risk and rollback

`Status` moves from the fifth to the sixth column, so anything reading the file by column position has to be adjusted. The downloaded file shows who was on sick leave, which is health information; this was accepted for the demo app. Rollback is a revert, with no data to undo.

## Out of scope

Filters, other new columns, and changes to the pages, the API, the database or access to the export.
