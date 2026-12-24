# Show public holidays in the calendar (issue-43)

## Why

The calendar shows people as away on a public holiday.

## What changed

Planned: a holiday on the calendar shows its name and no people, with a thick double border that sets it apart from weekend and ordinary days without relying on colour.

## How verified

Not built yet. Plan: tests first for the holiday lookup, the people shown, the page and the CSS rules; then the project tests and build, and a rendered check of both layouts where a browser is available.

## Risk and rollback

Small change to the calendar page only, with no data change. Existing tests that use 1 January 2027 must be updated. Roll back by reverting the pull request.

## Out of scope

Holidays per country, the holiday list, how leave days are counted, the API and the CSV export.
