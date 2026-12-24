# Filter the list page by person

## Why
The list page always shows everybody, so a reader cannot look at one person's leave requests.

## What changed
Planned: the list page accepts a `personId` query parameter and gets a form to choose one person or everybody. An unknown person gets a 404 page and a value that is not a positive whole number a 400 page. The README route table is updated.

## How verified
Not built yet. Plan: tests first for each acceptance criterion in the app tests, then `npm test` and `npm run build`.

## Risk and rollback
Low impact: page rendering and one route, with no data or schema change. Revert the pull request to roll back.

## Out of scope
Filters by date, changes to the JSON API, and remembering the filter.
