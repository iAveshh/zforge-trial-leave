# Show when a request was made on the list page

## Why
The list of leave requests does not say when somebody asked.

## What changed
Planned, not built yet: a last column `Asked on` on the list page with the UTC creation date as `YYYY-MM-DD`, and smaller table text on narrow screens so that the table still fits.

## How verified
Not built yet. Plan: tests for the heading, the date-only cell and the narrow-screen style, then `npm test` and `npm run build`. The layout at 375 pixels should also be looked at by a person.

## Risk and rollback
Display only, with no data or schema changes. Revert the pull request to roll back.

## Out of scope
Times and time zones.
