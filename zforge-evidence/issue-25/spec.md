# Give each person a yearly allowance (issue-25, #25)

## Problem

The app does not know how many days of leave a person may take in a year. The `people` table holds only an id, a name and a role.

## Goals

- Each person has an allowance in whole days per year. Everybody starts with 25.
- `GET /api/people` returns it as `allowanceDays`.
- The database itself refuses a negative allowance.

## Non-goals

- Changing the allowance in the app (no page, form or API route for it).
- Checking leave requests against the allowance, or showing used or remaining days.
- Showing the allowance on the HTML pages.
- Allowances that differ by calendar year, pro-rating or carry-over.

## Design

This is a web service with a SQLite database.

**Database.** A new migration `db/migrations/002_allowance.sql` adds one column to `people`. `001_first.sql` is not edited.

```sql
ALTER TABLE people ADD COLUMN allowance_days INTEGER NOT NULL DEFAULT 25
  CHECK (typeof(allowance_days) = 'integer' AND allowance_days >= 0);
```

The default gives 25 to the existing people and to any person added later without a value. `NOT NULL` keeps every person with an allowance. The type condition is needed because SQLite would otherwise store non-numeric text or a fraction in this column, and text compares as greater than any number, so it would pass a plain `>= 0` check. SQLite converts a value for an `INTEGER` column before the check runs, so `'10'` and `25.0` are accepted and stored as the whole numbers 10 and 25.

**Store.** In `src/db/store.ts`, `Person` gains `allowanceDays: number`. Both `listPeople` and `getPerson` select the column and map it.

**API.** `GET /api/people` already sends the store's people as they are, so each entry gains `allowanceDays`. The field is added; nothing is renamed or removed.

**Docs.** The `GET /api/people` row in `README.md` names the new field.

**Tests** (written first):

- Store and migration: all six people have 25; a person inserted without a value gets 25; 0 is accepted; a negative value, `NULL`, `2.5` and `'abc'` are refused on insert and on update.
- Upgrade: a database migrated only with `001_first.sql`, holding a leave request, then migrated with both files, keeps the request and gives every person 25.
- API: `GET /api/people` returns `allowanceDays: 25` for each person, asserted as a literal value.

## Alternatives

- **A table of allowances per person and year.** It fits year-by-year changes, but nothing in this ticket needs it. A later migration can add it.
- **A constant 25 in the code.** It gives no value per person and the database could not refuse a negative one.
- **Only `CHECK (allowance_days >= 0)`.** Shorter, but it accepts text, as described under Design.

## Acceptance criteria

1. After the migrations run on a new database, every person has an allowance of 25 days.
2. After the migrations run on a database that already has the first version's data, every existing person has an allowance of 25 days and the existing leave requests are unchanged.
3. `GET /api/people` answers 200 and each person in the answer has `allowanceDays` as a number, 25 at the start.
4. The database refuses an insert or update that sets a negative allowance.
5. The database accepts an allowance of 0.
6. The database refuses an allowance that is `NULL`, a number with a fraction (such as 2.5) or non-numeric text (such as `'abc'`).

## Risks and rollback

- **Rollback.** The server does not start if an applied migration file is missing. To roll back, revert the code and the README but keep `db/migrations/002_allowance.sql`. The older code reads only the columns it names, so the extra column does no harm.
- **Migration number.** If another change adds a `002_` file and merges first, the server and the tests fail on the duplicate number. Before merge, this file must then take the next free number. A database that already ran this branch under the old name (for example a local `data/leave.db`) then stops at start as missing an applied migration, and has to be recreated or have its `schema_migrations` row renamed. The sandbox deploy uses a temporary database and is not affected.
- **Existing data.** The migration only adds a column, in one transaction. A failure leaves the database as it was.
- **API.** The added field could affect only a client that rejects unknown fields; none is known.
- **Visibility.** Anyone who can reach the server can read the allowances. The sign-in is a demo and the people are made up.

## Assumptions

- The allowance is a whole number of days, as leave days are counted whole. Half days are not supported.
- "25 for everybody at the start" also covers a person added later without a stated allowance.
- There is one allowance per person that applies to every year.
- No upper limit is needed.

## Open questions

None
