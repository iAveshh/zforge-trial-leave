# Show the list in pages of 50

## Why

With many leave requests the list page gets very long.

## What changed

- The list page shows at most 50 requests, ordered by start date and then id, with links to the previous and next page using the page query parameter.
- A page that is below 1 or not a whole number in digits is answered with 400. A page after the last one is empty and links back to the last page.
- The store can count requests and read one slice, so a page view no longer reads every request.
- The API keeps returning all requests. The routes table in the README mentions the page parameter.

## How verified

The tests (126 passed) and the build passed. An earlier end-to-end run of the AI review against the running app, on the same source code, passed all seven criteria with screenshots. A narrow 375 pixel screen was not tried.

- AC1: test/app.test.ts "shows 50 requests on one page, without links" and "puts the 51st request on page 2" - passed
- AC2: test/app.test.ts "links both ways from a middle page and shows every request once" and "keeps id order for one start date across a page boundary" - passed
- AC3: test/app.test.ts "puts the 51st request on page 2" and "links both ways from a middle page and shows every request once" - passed
- AC4: test/app.test.ts "puts the 51st request on page 2" and "links both ways from a middle page and shows every request once" - passed
- AC5: test/app.test.ts "answers 400 to page %j" and "takes the first page value and ignores other parameters" - passed
- AC6: test/app.test.ts "with %i requests, shows page %s as empty with a link back" - passed
- AC7: test/app.test.ts "lists more than 50 requests, all or for one person" - passed

## Risk and rollback

The list is ordered oldest first and saving a request still returns to page 1, so with more than 50 requests a new one may not be visible there and someone may think it was not saved. Page 1 also fills with old leave over time. This behaviour was accepted for this change in the decision on the pull request. No data or schema change; reverting the pull request rolls it back.

## Out of scope

Choosing the page size, paging the API, changing the sort order and filtering.
