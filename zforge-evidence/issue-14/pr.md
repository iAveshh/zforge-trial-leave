# Return one request by its id

## Why

The API could only list leave requests, so a client had to fetch them all to read one.

## What changed

- A new route, `GET /api/requests/<id>`, returns one request in the same form as an item of the list.
- An unknown id answers 404 and an id that is not a positive whole number answers 400, both as JSON with a message. The 404 message repeats the id as sent.
- The store has a new method that reads one request; adding a request now uses it to read the new row back.
- The README route table lists the route, and docs/api.md describes it with its errors and an example.

## How verified

`npm test` (116 tests passed) and `npm run build` (passed) were run after the merge of the main branch. The new tests call the running app over HTTP and the store directly. The security review was done by hand, because the security-review skill was not permitted in the earlier verify run; it found nothing. The example in docs/api.md was written from the code and the existing examples, not run. No manual run against a deployed server was made.

- AC1: test/app.test.ts "returns one request as it is in the list" - passed
- AC2: test/app.test.ts "answers 404 naming the unknown id %s" - passed
- AC3: test/app.test.ts "answers 400 to the request id %j" - passed
- AC4: test/app.test.ts, the existing tests of the list and add routes - passed
- AC5: test/app.test.ts "answers Not found as text to %s %s" - passed
- AC6: manual check, the README route table has the new row in the diff - passed
- AC7: test/app.test.ts, the query-string cases in the 200, 404 and 400 tests - passed

## Risk and rollback

A small, read-only addition with no migration. It shows nothing that the list does not already show, and like the list it has no access control. Revert the pull request to roll back.

## Out of scope

Changing or deleting a request, an HTML page for one request, and access control.
