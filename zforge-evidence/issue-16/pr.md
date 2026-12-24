# Sort the list page by name, start date or days

## Why

The list of leave requests has one fixed order, so a reader cannot order it by person or by length of leave.

## What changed

The list page accepts a sort parameter with the values name, start and days, all ascending, with start date as the default. The titles Name, Dates and Days are links to these orders, and the header of the column in use is marked for screen readers. Any other value, including an empty or repeated one, gets status 400. The README route table describes the parameter. The store, the schema and the JSON API are unchanged.

## How verified

npm test (124 tests passed) and npm run build passed on the branch with main merged in. Not verified: no check with a screen reader, and none by a person in a browser; the mark is tested in the HTML. The security review was a manual reading of the diff.

- AC1: test/sort.test.ts "orders by name without regard to letter case, equal names by start date"; test/app.test.ts "orders by name rather than by start date" - passed
- AC2: test/app.test.ts "lists the requests in order on /?sort=start" - passed
- AC3: test/sort.test.ts "orders by days as numbers, equal counts by start date"; test/app.test.ts "lists the requests in order on /?sort=days" - passed
- AC4: test/app.test.ts "lists the requests in order on /" - passed
- AC5: test/app.test.ts "links the column titles and marks the order in use on /" and the three sort paths - passed
- AC6: test/app.test.ts "links the column titles and marks the order in use on /" and the three sort paths - passed
- AC7: test/app.test.ts "refuses ..., with or without requests" for unknown, empty, differently cased and repeated values - passed

## Risk and rollback

Low risk: one read-only page changes, with no schema, data or API change. Roll back by reverting the pull request.

## Out of scope

Descending order, sorting by status, sorting in the JSON API and remembering the chosen order.
