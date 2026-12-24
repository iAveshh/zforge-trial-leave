# Add an index on the start date (issue-52, #52)

## Problem

The list of leave requests is read ordered by start date, then id (`ORDER BY r.start_date, r.id` in `src/db/store.ts`), and no index covers that order. SQLite therefore has to sort the rows every time the list is read.

## Goals

- A migration adds an index on the start date and the id of leave requests.
- A test shows with `EXPLAIN QUERY PLAN` that the list uses the index.

## Non-goals

- Other indexes, for example on the person or the end date.
- Changes to the list's results, order, filters, API or pages.
- Query tuning beyond what is needed for the list to use this index.

## Design

- New file `db/migrations/005_index_start_date.sql` with one statement: `CREATE INDEX leave_requests_start_date_id ON leave_requests (start_date, id);`. It has no `BEGIN` or `COMMIT`, because the runner wraps each file in a transaction. If 005 is taken on the default branch when this is built, use the next free number.
- "The list" is `LeaveStore.listRequests()` with no filter, which `GET /api/requests` returns when no person is asked for.
- The test opens a migrated in-memory database, records the SQL that `listRequests()` actually prepares, and runs `EXPLAIN QUERY PLAN` on that text, so it cannot drift from a hand-written copy. It asserts that the plan names `leave_requests_start_date_id` and has no `TEMP B-TREE` step of any kind, so a partial sort fails it too.
- No change to `src/` is planned. The query joins `people`, so SQLite's planner chooses the join order. If the test shows that it does not use the index, the smallest change to the query that makes it do so is allowed (for example fixing `leave_requests` as the outer table with `CROSS JOIN`), with the same results.
- `id` is the table's integer primary key, so SQLite already stores it in every index entry. It is still named in the index, as the ticket asks.

## Alternatives

- Index on `start_date` only: it would give the same order in SQLite, but the ticket asks for the start date and the id.
- Sorting in application code: this does not meet the ticket and still reads and sorts every row.
- A covering index over all selected columns: larger and costlier to write, and outside the ticket.

## Acceptance criteria

1. After all migrations run, `leave_requests` has an index named `leave_requests_start_date_id` on the columns `start_date`, `id`, in that order.
2. A test runs `EXPLAIN QUERY PLAN` on the SQL that `listRequests()` prepares with no filter, and finds that the plan uses that index and has no temporary B-tree step.
3. Opening a database that already holds requests and has migrations 001 to 004 applied adds the index and keeps the requests unchanged.
4. `npm test` and `npm run build` pass.

## Risks and rollback

- Database: the migration only adds an index and changes no data. Building it takes a short write lock at server start, negligible at this size. Each insert gets slightly more work.
- Migration number: another open change may also add a migration numbered 005. Two files with one number stop the server from starting, so whichever merges second has to take the next number before merge.
- Query plan: the plan depends on the SQLite version bundled with Node. The test would fail visibly if a later version chose differently.
- Rollback: an applied migration file must not be removed, or the server refuses to start. To undo after a deploy, add a new migration with `DROP INDEX leave_requests_start_date_id;`. Reverting the pull request is safe only for databases that never applied the file.

## Assumptions

- "The list" means the unfiltered list of all requests. Filtered lists and the calendar query keep working, but the ticket does not ask for proof that they use the index.
- The index name `leave_requests_start_date_id` is acceptable.
- Medium tier applies, as `zforge.yaml` leaves `db/migrations` at medium on purpose.

## Open questions

None
