# Let people request half a day of leave

## Why

A leave request covers whole days only, so someone who needs a morning or an afternoon off has to take a whole day.

## What changed

Planned, not built yet:

- A request can carry an optional part of the day, morning or afternoon, through the form and the API, and then counts 0.5 days.
- A half day is refused when the first and last day differ.
- A new database migration adds the column. Stored requests stay whole days.
- The list page shows the part next to the date, and the README describes it.

## How verified

Not built yet. The plan is to add tests for the rules, the store, the API, the pages and the upgrade of a database created before the change, then run the tests and the build.

## Risk and rollback

The migration only adds a nullable column. After it has run, a plain revert stops the server from starting: keep the migration file when reverting, or restore an earlier copy of the database. Old code counts a stored half day as a whole day. Another change adding a migration with the same number must be renumbered before merge.

## Out of scope

Half days at the start or end of a longer period, hours, public holidays, and checks for overlapping requests.
