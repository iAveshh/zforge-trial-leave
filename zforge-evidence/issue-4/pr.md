# Export leave requests as CSV

## Why

The person who does payroll types the leave requests into a spreadsheet by hand.

## What changed

- `GET /export.csv` downloads the requests as leave.csv, with optional `from` and `to` to keep only those that overlap the period. A date that is not real, or a `to` before `from`, is answered with 400.
- The file is UTF-8 with a byte order mark and CRLF lines. Names are quoted, and a name that could run as a formula gets a single quote in front.
- The list page has a Download CSV link, and the README describes the export.
- Found in review and fixed: a failure while reading the requests now answers 500 instead of dropping the connection.
- Main was merged into the branch; the one conflict in this change's files, in the README, was resolved by keeping both paragraphs.

## How verified

After the merge: `npm test` (145 tests passed) and `npm run build` (passed).

- AC1: test/app.test.ts "downloads all requests as leave.csv" - passed
- AC2: test/app.test.ts "downloads all requests as leave.csv" and test/store.test.ts "lists the requests that have a day in the period" - passed
- AC3: test/app.test.ts "holds only the header row when nothing matches" - passed
- AC4: test/store.test.ts "lists the requests that have a day in the period" and test/app.test.ts "applies the period" - passed
- AC5: test/store.test.ts "lists the requests that have a day in the period" and test/app.test.ts "applies the period" - passed
- AC6: test/rules.test.ts "refuses from to" and test/app.test.ts "refuses" - passed
- AC7: test/rules.test.ts "accepts from to" and "refuses from to" - passed
- AC8: test/csv.test.ts "keeps the name in one field" - passed
- AC9: test/csv.test.ts "puts a quote in front of" - passed
- AC10: test/app.test.ts "links to the export, with and without requests" - passed

Not verified: opening the file in a spreadsheet, a browser download, and type-checking of the test files.

## Risk and rollback

The change only reads data and has no migration; revert to roll back. Days counts the whole request even when the period cuts it, so totals for neighbouring periods can count it twice. A spreadsheet set to semicolons may need the file imported with comma as the separator. Both behaviours were kept by the answers on this pull request. Anyone who can reach the server can download all names and dates, which the list page already shows.

## Out of scope

Excel files, choosing the columns, half days, date fields on the list page and access control.
