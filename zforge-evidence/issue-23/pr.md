# Show the status as a coloured label

## Why

All statuses look the same on the list page, so they cannot be told apart at a glance.

## What changed

Planned: the list page shows each status as a label with its word, in amber for pending, green for approved, red for declined and grey for any other value.

## How verified

Not built yet. The plan is to test the markup for each status, including an unknown one, and to compute the contrast of each label's colours in a test.

## Risk and rollback

Low risk: markup and CSS of the list page only, with no stored data changed. Revert the pull request to roll back.

## Out of scope

Icons, other pages, the JSON API, the CSV export and a dark theme.
