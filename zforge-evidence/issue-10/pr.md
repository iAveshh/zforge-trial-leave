# Let managers approve or decline a request

## Why

Leave requests stay pending for ever because nobody can answer them.

## What changed

Planned: Approve and Decline buttons for managers on the list page, a decision route in the JSON API, and the rules that refuse non-managers, own requests and requests already answered. README update. No database migration.

## How verified

Not built yet. The plan is to write tests first for the store rules, the page and the API, then run the test suite and the build.

## Risk and rollback

The sign-in is a demo, so anyone who can reach the server can act as a manager. Decisions cannot be undone in the app. Roll back by reverting the change; statuses already set stay in the database.

## Out of scope

Notifications, comments on a decision, changing a decision and recording who answered.
