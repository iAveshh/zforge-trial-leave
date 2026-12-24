# Show the schema version in the health answer (issue-48, #48)

## Problem

After a deploy nobody can see whether the database migrations ran. `GET /health` answers `ok` and `version`, which say that the server answers and which code runs, but nothing about the database it runs on.

## Goals

- `GET /health` returns `schema`, the number of the newest migration that ran on the app's database.
- The fields `ok` and `version` stay as they are.

## Non-goals

- A list of all migrations, their names or the times they were applied.
- A new migration or any change to the database schema.
- A change to how migrations are applied, or to what the sandbox deploy checks.
- Showing the schema number anywhere else, such as the page footer or the log.

## Design

- `schema` is a JSON number: the three-digit prefix of the migration file name read as an integer. With `004_add_team.sql` as the newest, the answer is `{ "ok": true, "version": "0.1.0", "schema": 4 }`.
- The number comes from the `schema_migrations` table of the database, which records what ran, not from the files in `db/migrations`. The table holds file names, so the value is the integer prefix of the highest-numbered name.
- "Newest" means the highest number, not the latest `applied_at`: a migration with a lower number added later does not lower the value.
- A database with no applied migration gives `0`. The table is created only when the first migration runs, so a missing table also gives `0` and is not an error.
- The number is read once, when the app is created, which is after the migrations have run at start. This matches how `version` is read, and `GET /health` still does not query the database on each request.
- The store gets a method that returns the number; the app calls it once and puts the value in the health answer. The signature of `createApp` does not change.
- `docs/api.md` (the `GET /health` section) and the health row in `README.md` describe the new field.
- Tests: the existing health assertions in `test/app.test.ts` and `test/server.test.ts` include `schema`. Tests derive the expected number from the migration files, or use their own migration folder, so that another change adding a migration does not break them.
- No new dependency.

## Alternatives

- Query the database on every health request. It would follow a change made to the database while the server runs, but it makes the health check depend on the database at request time (a lock or a read error would turn it into a 500), which it does not today. Not chosen.
- Take the number from the migration files in the folder. It is simpler but says what was shipped, not what ran. Not chosen.
- Return the number as the string `"004"` or the full file name. The ticket asks for the number. Not chosen.

## Acceptance criteria

- On a database brought up to date with the repository's migrations, `GET /health` answers 200 with `schema` equal to the number of the highest-numbered migration, as a JSON number.
- The answer still has `ok` equal to `true` and `version` equal to the `version` field of `package.json`, and has no fields other than `ok`, `version` and `schema`.
- `schema` is the highest number recorded in the database even when a lower-numbered migration was applied after it.
- On a database with no applied migration and no `schema_migrations` table, the app is created and `schema` is `0`.
- A migration recorded in the database after the app was created does not change the `schema` that the running app answers.
- `docs/api.md` and `README.md` describe the `schema` field.

## Risks and rollback

- A client that compares the whole health answer to the old two fields would see the extra field. In this repository the sandbox deploy checks only the status.
- The value is read at start. If another process migrated the same database while the server runs, the answer would show the old number until a restart.
- The health answer is not protected, so anyone who can reach the server can read the schema number. It is a small number with no personal data.
- The number shows the newest migration only, not that every lower number ran. The app does not start when a pending migration fails, so a running server has applied all the migrations it shipped with.
- Rollback: revert the change. No data or schema is changed.

## Assumptions

- `schema` is an integer (`4`), not a padded string.
- "The newest migration that ran" means the highest migration number recorded in the database.
- Reading the number once at start is enough to answer "did the migrations run after the deploy".

## Open questions

None
