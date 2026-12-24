# Give each person a yearly allowance

## Why

The app does not know how many days of leave a person may take.

## What changed

Planned, not built yet:

- A new database migration adds an allowance in days per year to each person, 25 by default. The database refuses a negative, missing or non-whole value.
- The people API returns it as `allowanceDays`.
- The README names the new field.

## How verified

Not built yet. The plan is to write tests first for the default, the refused values, the upgrade of an existing database and the API answer, then run the tests and the build.

## Risk and rollback

The migration only adds a column. To roll back, revert the code but keep the migration file, because the server does not start when an applied migration is missing. If another change takes the same migration number first, this one must be renumbered before merge.

## Out of scope

Changing the allowance in the app, checking requests against it and showing it on the pages.
