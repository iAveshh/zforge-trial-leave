# Link to the new request form when there are no requests yet

## Why
A new user who finds no requests may think the list page is broken. It already says there are none, but does not point to the form at that place.

## What changed
Planned: the empty state of the list page gets a link to the new request form next to the existing sentence, with tests for the empty and non-empty page.

## How verified
Not built yet. Plan: tests for both states of the list page, then npm test and npm run build.

## Risk and rollback
Very small: static text on one page, no data or API change. Revert the commit to roll back.

## Out of scope
Other pages, the header navigation, the API, the database and styles.
