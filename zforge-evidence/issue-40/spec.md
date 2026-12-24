# Delete old requests when the server starts (issue-40, #40)

## Problem

The database keeps growing: every leave request is kept for ever and nothing removes one.

## Goals

- At each start the server deletes the requests that ended more than a year ago.

## Non-goals

- A backup, export or archive of the deleted requests (the ticket puts a backup out of scope).
- Deleting while the server is running, for example on a timer.
- Shrinking the database file (`VACUUM`).
- A setting for the period or to switch the deletion off.
- A schema change, a migration, or any change to the people.

## Design

**What is old.** A request is old when its `end_date` is earlier than the cutoff: the same calendar day one year before today, in UTC like all dates in the app. A request that ended exactly on the cutoff is kept. When today is 29 February, the day one year before does not exist and the cutoff is 1 March of the year before. The start date, the status and the creation time do not matter.

**Where.**

- `src/leave/`: a plain function that gives the cutoff (`YYYY-MM-DD`) for a given time, so the rule is tested without the system clock.
- `src/db/store.ts`: a `LeaveStore` method that deletes the requests with `end_date` before a given date, in one `DELETE` statement with a bound parameter, and returns how many it deleted.
- `src/server.ts`: after the database is opened and migrated, and before the server listens, call both once. When at least one request was deleted, log one line with the number and the cutoff. No names or other request data are logged.

**Failure.** If the deletion fails, the error is not caught and the server does not start, as with a failed migration.

**Tests.** The existing test in `test/server.test.ts` adds a request for January 2027 and expects it after a restart; from 2028 the new deletion would remove it. Its dates, and the "kept" and "old" dates of the new server tests, are computed from today or lie far from the cutoff, so that no test starts failing as time passes. The cutoff function and the store method are tested with fixed days: the day before the cutoff, the cutoff itself and a start on 29 February.

**Docs.** `README.md` says that each start permanently deletes requests that ended more than a year ago, and that there is no backup.

The pages and the API keep their routes and shapes; deleted requests are simply no longer listed.

## Alternatives

- A SQL migration: it runs only once, and the ticket asks for every start.
- Computing the cutoff in SQL with `date('now', '-1 year')`: shorter, but the boundary could not be tested with a fixed day.
- Deleting inside `openDatabase`: it would mix removing data into opening and migrating.
- A timer or a scheduled job: more than the ticket asks.

## Acceptance criteria

1. After a start, no request whose end date is before the cutoff (today in UTC minus one year) is in the database.
2. A request that ended on the cutoff or later, including a current or future one and one that started before the cutoff, is still there, unchanged, after a start.
3. The deletion happens at every start, not only the first: an old request added while the server runs is gone after the next start.
4. The deletion is finished before the server accepts its first connection.
5. A start on a new or empty database, or with no old request, succeeds and logs no deletion line.
6. A start that deletes requests logs one line with the number deleted and the cutoff.
7. When the day of the start is 29 February, the cutoff is 1 March of the year before.
8. `README.md` states that each start permanently deletes requests that ended more than a year ago.

## Risks and rollback

- **The deletion cannot be undone.** The first start after the deploy removes every old request already stored, and there is no backup (out of scope). Reverting the change stops further deletion but restores nothing. An operator who wants the old data has to copy the database file, with the server stopped, before that start.
- **A wrong system clock.** A single start with the clock set years ahead permanently deletes recent, current and even future requests. No guard against this is planned.
- **A start that then fails has already deleted.** The deletion runs before the server listens, so it has happened even when the start stops afterwards, for example because the port is taken by another copy using the same database file.
- **Development runs delete too.** `npm run dev` restarts the server, by default on `data/leave.db`, and each restart deletes.
- **Ids can be used again.** The table has no `AUTOINCREMENT`, so when the request with the highest id is deleted, a later request can get that id. Nothing in the app refers to a request id across time; an outside client that stored one could be misled.
- **The file does not get smaller.** SQLite reuses the freed space, so growth slows, but the file keeps its size.
- **Past requests can still be added.** One that ended more than a year ago is accepted and then deleted at the next start.
- **Tier.** The run's tier is medium. Because the change permanently deletes data, the person approving may want to raise it to high with the label `risk:high`.

## Assumptions

- "Ended" means the request's end date, and "a year" means a calendar year, not 365 days.
- All old requests are deleted, whatever their status.
- Deleting is permanent; nothing is marked or moved elsewhere.
- "The database keeps growing" is answered by removing old rows; a smaller file is not required.

## Open questions

None
