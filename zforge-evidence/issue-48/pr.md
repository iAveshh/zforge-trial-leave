# Show the schema version in the health answer

## Why

After a deploy nobody can see whether the database migrations ran.

## What changed

Planned: `GET /health` also returns `schema`, the highest migration number recorded in the database, read once at start. The other fields stay. The API document and the README describe the new field.

## How verified

Not built yet. Plan: tests for the health answer, for a lower-numbered migration applied late and for a database with no applied migration, then `npm test` and `npm run build`.

## Risk and rollback

One added response field and no schema or data change. Revert the change to roll back.

## Out of scope

A list of all migrations.
