# Do not count public holidays as leave days

## Why

A public holiday inside a leave request is charged as a leave day.

## What changed

Planned, not built yet:

- A fixed list of public holidays in code, starting with four 2027 dates.
- The one shared day count skips listed holidays, so the list page, the API and the check on a new request agree.
- The new request page shows the coming holidays.
- The README describes the new counting rule.

## How verified

Not built yet. Planned: unit tests for the count and the holiday list, store and HTTP tests for the refusal, the page section and matching counts, then the test and build commands.

## Risk and rollback

Saved requests that include a listed holiday will show fewer days. The list covers 2027 only. There are no schema or data changes, so reverting restores the old behaviour.

## Out of scope

Holidays per country or office, editing the list in the app, and half days.
