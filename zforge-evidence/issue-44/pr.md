# Show half days in the calendar

## Why

The calendar shows a person with half a day off as away for the whole day.

## What changed

Planned: the calendar shows a half day as the name with "morning" or "afternoon". A person with both halves on one day, or a whole day, shows once with the name alone. The README notes this.

## How verified

Not built yet. The plan is to add tests of the calendar rules for each case and of the calendar page, then run the test suite and the build.

## Risk and rollback

Low: display only, no stored data changes. A declined half still counts, as every status does today. Revert the pull request to roll back.

## Out of scope

The list page, booking rules, the API, the CSV export and which statuses the calendar counts.
