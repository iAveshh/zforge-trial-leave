# Filter the list page by person

## Why
The list page always shows everybody, so a reader cannot look at one person's leave requests.

## What changed
The list page accepts a personId query parameter, for example /?personId=2, and has a form to choose one person or everybody. An unknown person gets a 404 page, and a value that is not a positive whole number gets a 400 page. Both keep the form. A filtered person with no requests is named on the page. The filter does not change who the reader acts as. The README route table is updated.

## How verified
In the verify run npm test (122 tests passed) and npm run build both passed. Tests are in test/app.test.ts, in "the list filtered by person". The earlier AI review ran 10 end-to-end checks, all passed, with screenshots. Not verified: the layout at 375 pixels width. The security review was manual, with no automated scanner.

- AC1: test/app.test.ts "lists the requests of that person only" - passed
- AC2: test/app.test.ts "lists everybody on %s" - passed
- AC3: test/app.test.ts "has a form to choose one person or everybody" - passed
- AC4: test/app.test.ts "selects the person being filtered on" and "has a form to choose one person or everybody" - passed
- AC5: test/app.test.ts "answers 404 for the unknown person %s" - passed
- AC6: test/app.test.ts "answers 400 for personId %s" - passed
- AC7: test/app.test.ts "says by name that the person has no requests" - passed
- AC8: test/app.test.ts "does not change who the reader acts as" - passed
- AC9: test/app.test.ts "takes the first of a repeated personId and ignores other parameters" - passed
- AC10: test/app.test.ts "answers 404 for the unknown person %s", "answers 400 for personId %s" and "does not echo the rejected value" - passed

## Risk and rollback
Low: one route and page rendering, with no data, schema or dependency change. A bad personId on the list page now answers 400 or 404, where it was ignored before. Revert the pull request to roll back.

## Out of scope
Filters by date, changes to the JSON API, and remembering the filter.
