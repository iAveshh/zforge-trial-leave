# Show half days in the calendar

## Why

The calendar shows a person with half a day off as away for the whole day, and shows people as away for declined requests.

## What changed

Planned: the calendar shows a half day as the name with "morning" or "afternoon". A person with both halves on one day, or a whole day, shows once with the name alone. Declined requests are left off the calendar, while pending and approved ones stay. The README notes this.

## How verified

Not built yet. The plan is to add tests of the calendar rules for each case, declined requests included, and of the calendar page, then run the test suite and the build.

## Risk and rollback

Low: display only, no stored data changes. Declined requests disappear from the calendar but stay on the list page and in the export. Revert the pull request to roll back.

## Out of scope

The list page, booking rules (including booking the other half of a day), the API and the CSV export.
