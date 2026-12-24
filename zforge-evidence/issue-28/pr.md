# Filter requests by team

## Why

A team lead wants to see the leave requests of their own team only.

## What changed

Planned: `GET /api/requests` accepts a `team` query field that keeps the requests of that team, alone or together with `personId`. An unknown team gives an empty list. The API documentation and the README describe it.

## How verified

Not built yet. The plan is to add tests for the filter, its combination with `personId`, unknown and empty team names and the unchanged answers without `team`, then run `npm test` and `npm run build`.

## Risk and rollback

A read-only filter with no schema or data change. It narrows the answer and is not access control. Roll back by reverting the pull request.

## Out of scope

The list page, the person page, the calendar, the CSV export and access control.
