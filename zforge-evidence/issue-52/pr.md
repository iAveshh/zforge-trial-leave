# Add an index on the start date

## Why

The list of leave requests is read in order of start date, then id, and no index supported that order, so the database sorted the rows on every read.

## What changed

A new migration, 005, adds an index on the start date and the id of leave requests. Two tests were added: one for the query plan of the unfiltered list and one for upgrading a filled database. No application code changed.

## How verified

The full test run (535 tests passed) and the build both passed. The diff was reviewed for correctness and security with no findings. Not verified: a run against a copy of real production data, and the query plans of filtered lists, which the ticket does not ask for.

- AC1: test/migrate.test.ts "adds the start date index to a filled database and keeps its requests" - passed
- AC2: test/store.test.ts "reads the unfiltered list in the order of the start date index" - passed
- AC3: test/migrate.test.ts "adds the start date index to a filled database and keeps its requests" - passed
- AC4: npm test and npm run build, recorded by the workflow - passed

## Risk and rollback

Low risk: the migration adds an index and changes no data; building it takes a short write lock at server start, and each insert does slightly more work. An applied migration file cannot be removed, or the server refuses to start, so undoing this after a deploy needs a new migration that drops the index. If another open change also adds a migration numbered 005, whichever merges second must take the next number before merge.

## Out of scope

Other indexes, and any change to what the list returns.
