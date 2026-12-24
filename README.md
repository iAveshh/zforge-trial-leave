# Leave planner

A small team leave planner: people ask for leave, everyone sees the list of requests. It serves HTML pages and a JSON API from one Node process and keeps its data in SQLite.

**The sign-in is a demo, not security.** The picker in the header sets who you act as, and anyone who can reach the server can act as anyone. The people in it are made up.

## Run it

You need Node 22.13 or later.

```
npm ci
npm run build
npm start
```

Then open http://127.0.0.1:3000.

| Script | What it does |
|---|---|
| `npm test` | runs the tests |
| `npm run typecheck` | checks the types of the code and the tests |
| `npm run build` | compiles `src/` to `dist/` |
| `npm start` | runs the built server |
| `npm run dev` | builds, then runs the server and restarts it when `dist/` changes (run `npm run build` again after an edit) |

Node may warn that SQLite is experimental. That is expected on Node 22.

## Settings

Set them as environment variables.

| Name | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | port to listen on |
| `HOST` | `127.0.0.1` | address to listen on |
| `DATABASE_FILE` | `data/leave.db` | SQLite file; its folder is made if missing |

## Pages and API

| Route | What it does |
|---|---|
| `GET /` | list of requests |
| `GET /requests/new`, `POST /requests` | form for a new request |
| `POST /act-as` | choose who you act as (form field `personId`) |
| `GET /api/people` | the people |
| `GET /api/requests?personId=` | requests, all or one person's |
| `GET /export.csv?from=&to=` | download requests as `leave.csv`; see below |
| `POST /api/requests` | add one: `{"personId": 1, "startDate": "2027-01-04", "endDate": "2027-01-08"}` |
| `GET /health` | `{"ok": true}` |

A request counts Monday to Friday, both ends included. It needs at least one such day and covers at most 366 calendar days. Dates are `YYYY-MM-DD`, handled in UTC.

The JSON routes, with their fields, examples and errors, are described in [docs/api.md](docs/api.md).

The export holds all requests, or those with at least one day in the period. `from` and `to` are optional `YYYY-MM-DD` dates: leave a parameter out rather than empty. A date that is not real, or a `to` before `from`, is answered with 400. Two things may be unexpected: a name that starts with `=`, `+`, `-`, `@`, a tab or a line break gets a `'` in front, so that a spreadsheet does not run it as a formula; and Days counts the whole request, also when the period cuts it.

## Folders

| Folder | Holds |
|---|---|
| `src/leave/` | the rules, as plain functions |
| `src/db/` | opening the database, migrations, and all the SQL |
| `src/web/` | HTML pages and the HTTP routes |
| `src/server.ts` | starts and stops the server |
| `db/migrations/` | the database schema |
| `scripts/` | the sandbox deploy |
| `test/` | the tests |
| `docs/` | plans and the API description |

## Add a migration

1. Add a file to `db/migrations/` named `NNN_name.sql`, with the next free three-digit number, for example `002_add_reason.sql`. Name it with letters, digits, `_` and `-`.
2. Restart the server. It applies new files in number order and records them in the `schema_migrations` table.

Each file runs in one transaction, so do not write `BEGIN` or `COMMIT` in it. Never rename or delete a file that has been applied, and do not edit one: the edit would not run again. The server does not start if two files share a number, a name does not fit the pattern, or an applied file is missing.

## Sandbox deploy

`node scripts/deploy-sandbox.mjs` builds the app, copies it to `.sandbox-deploy/<environment>/`, starts it with a temporary database, checks `/health` and stops it. It exits with 0 only if the check passed. The environment name comes from `ZFORGE_ENVIRONMENT` (default `staging`).
