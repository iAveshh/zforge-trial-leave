# Sort the list page by name, start date or days

## Why

The list of leave requests has one fixed order, so a reader cannot order it by person or by length of leave.

## What changed

Planned, not built yet: the list page accepts a sort parameter for name, start date or days, with start date as the default. Those column titles become links, the column in use is marked for screen readers, and an unknown value is refused with status 400.

## How verified

Not built yet. Plan: tests for each order and its ties, the default, the links, the screen reader mark and the refused values, then the existing test suite and the build.

## Risk and rollback

Low risk: one read-only page changes, with no schema, data or API change. Roll back by reverting the pull request.

## Out of scope

Descending order, sorting by status, sorting in the JSON API and remembering the chosen order.
