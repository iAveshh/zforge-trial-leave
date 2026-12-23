# Export leave requests as CSV

## Why

The person who does payroll types the leave requests into a spreadsheet by hand.

## What changed

Planned, not built yet:

- A route that downloads the requests as leave.csv, optionally only those overlapping a period.
- Names are quoted, and a name that could run as a formula gets a single quote in front.
- A download link on the list page, and a README entry.

## How verified

Not built yet. The plan is tests for the route, the period filter, refused dates, awkward names and the link, then the test and build commands.

## Risk and rollback

The change only reads data and has no migration; revert to roll back. Days counts the whole request even when the period cuts it, so totals for neighbouring periods can count it twice.

## Out of scope

Excel files, choosing the columns, half days, date fields on the list page and access control.
