# Put people in teams (issue-27, #27)

## Problem

All people are in one list. Nothing says which team a person belongs to, neither in the database, the API nor the pages.

## Goals

- Every person belongs to exactly one team, stored in the database.
- The six people that exist now are split over two made-up teams.
- `GET /api/people` returns each person's team name.
- The list page shows the team next to the name.

## Non-goals

- Editing teams, or moving a person between teams.
- A page or route for teams, and filtering or grouping requests by team.
- Showing the team in the "acting as" picker or on the new request page.
- Adding `team` to the output of `/api/requests`.

## Design

### Database

A new migration in `db/migrations/`, numbered with the next free three-digit number at build time (`002_add_team.sql` today). `001_first.sql` is not edited.

It adds one column to `people`: `team TEXT NOT NULL DEFAULT 'Maple' CHECK (team <> '')`, then sets the team of the existing people:

| Team | People (id) |
|---|---|
| Maple | Asha Verma (1), Ben Okafor (2), Carla Mendes (3) |
| Cedar | Dmitri Sokolov (4), Elin Haugen (5), Farid Haddad (6) |

SQLite needs a non-null default to add a `NOT NULL` column to a table, so the default is part of the change. The file has no `BEGIN` or `COMMIT`; the migration runner wraps it in a transaction.

### Code

- `src/db/store.ts`: `Person` gains `team: string`; `listPeople` and `getPerson` select it. `GET /api/people` returns the store's people, so the field `team` appears there without a route change.
- `src/web/views.ts`: the list page gets a "Team" column directly after "Name". The view already receives the people and finds each row's team by the request's `personId`. The team is escaped like every other value.
- With the fifth column the list page must still not scroll sideways at 375 px width; the table CSS in `src/web/html.ts` is adjusted if needed.

### Tests and docs

Tests are written first: the store (every person has a team, split three and three), the API (`team` in `GET /api/people`), the list page (team beside the name, escaped), and an upgrade of a database that holds only `001` and already has a leave request. `README.md` says that each person belongs to a team, and its API table says `GET /api/people` includes it.

## Alternatives

- **A `teams` table with `people.team_id`.** Better if teams get their own data or can be edited. Not chosen: editing teams is out of scope. SQLite also cannot add a `NOT NULL` foreign key column with a default while foreign keys are on, so this needs either a nullable column or a rebuild of `people`, which `leave_requests` references.
- **Rebuild `people` to have `team` without a default.** Rejected: rebuilding a referenced table is riskier than the gain for a demo with no way to add people.
- **Put the team in `LeaveRequest` through the SQL join.** Rejected: it would also change `/api/requests`, which the ticket does not ask for.

## Acceptance criteria

1. After the migrations run on a new database, each of the six people has exactly one non-empty team, stored in the `people` table: ids 1 to 3 are in Maple and ids 4 to 6 are in Cedar.
2. A database that was created with only `001_first.sql` and holds a leave request gets the same teams when opened with the new code, and keeps its people and the request.
3. The database refuses a person whose team is `NULL` or an empty string.
4. `GET /api/people` returns for every person a `team` field with the team name, next to the unchanged `id`, `name` and `role`.
5. The list page `GET /` has a "Team" column directly after "Name", and every request row shows the team of the person who made it.
6. A team name containing HTML is shown on the list page as text.

## Risks and rollback

- **Migration number.** Another change may also add a migration. The server does not start if two files share a number, so before merge the file must be renumbered if `002` is taken on the default branch.
- **Silent default.** A person added later without a team lands in Maple instead of being refused. Nothing in the app adds people today.
- **API.** `GET /api/people` gains a field. This only breaks a client that rejects unknown fields.
- **Rollback.** Reverting the code alone is not enough: the server does not start when an applied migration file is missing. Keep the migration file and revert only the code (the old code ignores the column), or restore the database from before the upgrade. Removing the column takes a further migration.

## Assumptions

- The team names Maple and Cedar and the split above are fine; both are made up.
- "The list page" is `GET /`, the list of requests. People with no request do not appear on it.
- A team has only a name.

## Open questions

None
