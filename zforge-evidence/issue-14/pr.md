# Return one request by its id

## Why

The API could only list leave requests, so a client had to fetch them all to read one.

## What changed

Planned, not built yet:

- A new route, `GET /api/requests/<id>`, that returns one request in the same form as the list.
- An unknown id answers 404 and a malformed id 400, both as JSON with a message.
- A store method that reads one request, tests, and a row in the README route table.

## How verified

Not built yet. The plan is to add tests for the found, unknown and malformed ids and the neighbouring routes, then run `npm test` and `npm run build`.

## Risk and rollback

A small, read-only addition with no migration. It shows nothing that the list does not already show. Revert the pull request to roll back.

## Out of scope

Changing or deleting a request, an HTML page for one request, and access control.
