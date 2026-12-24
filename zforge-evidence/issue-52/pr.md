# Add an index on the start date

## Why

The list of leave requests is read in order of start date, then id, and no index supports that order.

## What changed

Planned: a new migration adds an index on the start date and the id of leave requests, and a test checks the query plan of the list. No change to application code is planned unless the test shows the query does not use the index.

## How verified

Not built yet. Plan: a test runs EXPLAIN QUERY PLAN on the SQL the list actually prepares, a test upgrades a filled database, then the full test run and the build.

## Risk and rollback

Low risk: the migration adds an index and changes no data. An applied migration cannot be removed, so undoing it after a deploy needs a new migration that drops the index. A migration number clash with another open change must be resolved before merge.

## Out of scope

Other indexes, and any change to what the list returns.
