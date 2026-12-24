# Show the schema number in the health answer

## Why

After a deploy nobody can see whether the database migrations ran. The health answer said that the server answers and which code runs, but nothing about the database.

## What changed

`GET /health` now answers `ok`, `version` and `schema`. `schema` is a number: the highest migration number recorded in the database, or 0 when none is. It is read once when the app is created, so the health check still does not query the database on each request. The lookup lives with the migration code and the store exposes it. The API document and the README describe the field. No migration and no new dependency.

## How verified

`npm test` (538 tests) and `npm run build` passed after the last commit.

- AC1: test/app.test.ts "answers the health check" and test/server.test.ts "shows the version of its own package.json from any working directory" - passed
- AC2: test/app.test.ts "answers the health check" (exact body comparison) - passed
- AC3: test/store.test.ts "is the highest recorded number, also when a lower one was applied later" - passed
- AC4: test/app.test.ts "is created on a database with no migration and answers schema 0" and test/store.test.ts "is 0 without a schema_migrations table" - passed
- AC5: test/app.test.ts "keeps the schema number it read when the app was created" - passed
- AC6: manual check of the diff of docs/api.md and README.md - passed

The security review was done by hand, because the security review skill was not permitted in this run. Not verified: a run against a real hosted deployment.

## Risk and rollback

One added response field. A client that compares the whole health answer to the old two fields would see the difference. Anyone who can reach the server can read the schema number. If another process migrates the database while the server runs, the old number is shown until a restart. No schema or data change: revert to roll back.

## Out of scope

A list of all migrations, their names or times, and showing the number anywhere else.
