# Add the type to the CSV export

## Why

Payroll needs to know which leave is sick leave, and the CSV export does not say.

## What changed

Planned: the export gets a column Type after Days, holding holiday, sick or other. The other columns keep their order. The README description of the export is updated.

## How verified

Not built yet. Plan: tests written first for the header row, each of the three types and the empty export, then the full test run and the build.

## Risk and rollback

Status moves one column to the right, so anything reading the file by column position has to be adjusted. The downloaded file shows who was on sick leave. Rollback is a revert, with no data to undo.

## Out of scope

Filters, other new columns, and changes to the pages, the API or access to the export.
