# Put people in teams

## Why

All people are in one list, and nothing says which team a person belongs to.

## What changed

Planned, not built yet:

- A new migration adds a team to each person and splits the six existing people over the made-up teams Maple and Cedar.
- The people API returns the team name.
- The request list shows the team next to the name.

## How verified

Not built yet. The plan is tests written first for the migration on a new and on an existing database, the people API and the request list, followed by the full test run and the build.

## Risk and rollback

The migration changes the schema. The server does not start if an applied migration file is missing, so roll back by reverting the code and keeping the migration file. Another migration with the same number would have to be renumbered before merge.

## Out of scope

Editing teams, team pages, and filtering or grouping by team.
