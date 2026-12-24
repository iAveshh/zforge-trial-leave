# Leave planner

A small team leave planner: people ask for leave and can cancel a request while it is pending, everyone sees the list of requests, and managers answer them. Each person belongs to one team. It serves HTML pages and a JSON API from one Node process and keeps its data in SQLite.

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
| `GET /?sort=&personId=&page=` | list of requests, 50 per page, all or one person's, ordered by `start` (the default), `name` or `days`, ascending; any other order gets 400 |
| `GET /calendar?month=` | who is away, one month as `YYYY-MM`; without `month`, the current month in UTC. Half a day shows as the name with `morning` or `afternoon`; declined and cancelled requests are left out |
| `GET /report?year=` | days of holiday, sick and other leave and their total for each person in one year, as four digits; without `year`, the current year in UTC. Pending and approved requests are counted, declined and cancelled ones are not; only the days inside the year count; any other `year` gets 400 |
| `GET /people/<id>` | one person's name, role, three figures for the current year (UTC) and requests, newest start date first. The figures are the allowance, the holiday days asked for and the days left, marked when below zero. For the allowance only holiday counts, not sick or other leave; pending and approved requests count, only with their days in that year |
| `GET /requests/new`, `POST /requests` | form for a new request |
| `POST /act-as` | choose who you act as (form field `personId`) |
| `POST /requests/<id>/decision` | a manager approves or declines (form field `decision`; the actor is the person acted as) |
| `POST /requests/<id>/cancel` | cancel your own pending request (the actor is the person acted as) |
| `GET /api/people` | the people, each with their team and `allowanceDays`, the days of leave per year |
| `GET /api/requests?personId=&team=` | requests: all, or narrowed by person, by team or by both |
| `GET /api/requests/<id>` | one request; 404 if there is none, 400 if the id is not a positive whole number |
| `GET /export.csv?from=&to=` | download requests as `leave.csv`; see below |
| `POST /api/requests` | add one: `{"personId": 1, "startDate": "2027-01-04", "endDate": "2027-01-08", "note": "Moving house"}`; an optional `type` is `holiday` (the default), `sick` or `other`; `note` is optional, one line of at most 200 characters, and so is `dayPart` |
| `POST /api/requests/<id>/decision` | the same as JSON: `{"decision": "approved", "actorId": 6}`, sent as `application/json` |
| `POST /api/requests/<id>/cancel` | the same as JSON: `{"actorId": 1}`, sent as `application/json` |
| `GET /health` | `{"ok": true, "version": "0.1.0", "schema": 7}`, with the version from `package.json` and the number of the newest migration that ran on the database |
| `GET /leave.ics` | every pending and approved request as an iCalendar file |
| `GET /favicon.svg` | the icon of the browser tab, as SVG |
| `GET /favicon.ico` | redirects (303) to `/favicon.svg` |

A request counts Monday to Friday, both ends included, but not the public holidays listed in `src/leave/holidays.ts`. It needs at least one counted day and covers at most 90 calendar days. It can start at most 7 days before today and at most 730 days after today (UTC); an earlier start is refused with `Start date must be no earlier than <date> (7 days before today)`. It is refused if it shares a calendar day, weekends included, with another request of the same person that is neither declined nor cancelled; a morning and an afternoon of the same day do not overlap. Dates are `YYYY-MM-DD`, handled in UTC.

A known path asked with a method it does not serve gets status 405 with an `Allow` header naming the methods it does serve, and `{"error":"Method not allowed"}` under `/api/` or a plain-text `Method not allowed` elsewhere. `HEAD` and `OPTIONS` are the exception: they still get 404. An unknown path gets status 404, with `{"error":"Not found"}` under `/api/` and a plain-text `Not found` elsewhere.

A request for one day can be for half of it: `dayPart` is `morning` or `afternoon` (on the form, "Part of the day"), and the request counts 0.5 days. The first and last day must be the same. Without `dayPart`, or with `null`, a request is for whole days. Every request the API returns carries `dayPart`.

Managers answer requests: a pending request becomes approved or declined. Nobody can answer their own request, and an answer cannot be changed.

A person can cancel their own pending request, with the Cancel button in the list or through the API. It stays in the list and the export with the status `cancelled`, no longer blocks its days and leaves the calendar. Approved and declined requests cannot be cancelled, a cancelled request cannot be answered, and a cancellation cannot be undone.

The JSON routes and the calendar feed, with their fields, examples and errors, are described in [docs/api.md](docs/api.md).

The export holds all requests, or those with at least one day in the period. Its columns are `Name`, `First day`, `Last day`, `Days`, `Type` and `Status`; `Type` is `holiday`, `sick` or `other`. `from` and `to` are optional `YYYY-MM-DD` dates: leave a parameter out rather than empty. A date that is not real, or a `to` before `from`, is answered with 400. Two things may be unexpected: a name that starts with `=`, `+`, `-`, `@`, a tab or a line break gets a `'` in front, so that a spreadsheet does not run it as a formula; and Days counts the whole request, also when the period cuts it.

## Request log

The server writes one line to standard output for each request: the time it arrived (UTC), method, path, status and duration.

    2027-01-04T09:00:00.000Z GET /api/requests 200 3ms

The status is `-` if the connection closed before a response was started. `GET /health` is not logged.

The query, headers, cookies and body are not logged. The path is logged as sent, so text typed into a URL appears in the log.

## Security headers

Every HTML page is sent with a Content-Security-Policy, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: same-origin`. The policy allows no scripts, only the style sheet in `src/web/html.ts`, by its hash, and only images of the app itself, which the browser tab icon needs. A page that needs a script, font or `style` attribute needs the policy in `src/web/app.ts` widened.

## Folders

| Folder | Holds |
|---|---|
| `src/leave/` | the rules, as plain functions |
| `src/db/` | opening the database, migrations, and all the SQL |
| `src/web/` | HTML pages and the HTTP routes |
| `src/server.ts` | starts and stops the server |
| `db/migrations/` | the database schema |
| `scripts/` | the sandbox deploy and the database backup |
| `test/` | the tests |
| `docs/` | plans and the API description |

## Add a migration

1. Add a file to `db/migrations/` named `NNN_name.sql`, with the next free three-digit number, for example `008_add_reason.sql`. Name it with letters, digits, `_` and `-`.
2. Restart the server. It applies new files in number order and records them in the `schema_migrations` table.

Each file runs in one transaction, so do not write `BEGIN` or `COMMIT` in it. Never rename or delete a file that has been applied, and do not edit one: the edit would not run again. The server does not start if two files share a number, a name does not fit the pattern, or an applied file is missing.

## Back up and restore

To copy the database, also while the server runs:

    node scripts/backup.mjs <target file>

The script reads the file named by `DATABASE_FILE` (default `data/leave.db`), so give it the same value as the server, and run it from the same folder if that is a relative path. The target's folder must exist. It never overwrites: if anything is already at the target, it stops and changes nothing.

A backup counts only if the script exited with 0. A backup that was killed can leave an incomplete file behind. After a server crash the script can fail until the server has opened the database again.

A backup holds all the data, so keep it as carefully as the database. The script creates it with mode 0600: only the user who made the backup can read it (and an administrator). Windows ignores this mode, and so can a file system without Unix permissions (a FAT or exFAT drive, some network shares): there the folder's or the mount's permissions apply. Inside the repository, only `data/` is ignored by git.

To restore:

1. Stop the server.
2. Move the current database file into a separate folder, together with any `-journal`, `-wal` or `-shm` file of the same name, and keep all their names. A leftover journal must not be applied to the restored file, and the old database may need its journal to be readable.
3. Copy the backup to the database file's path. Make sure the user the server runs as can read and write the new file: a copy usually keeps mode 0600.
4. Start the server. It applies any newer migrations. It does not start if the backup holds migrations that this version of the code lacks.

## Sandbox deploy

`node scripts/deploy-sandbox.mjs` builds the app, copies it to `.sandbox-deploy/<environment>/`, starts it with a temporary database, checks `/health` and stops it. It exits with 0 only if the check passed. The environment name comes from `ZFORGE_ENVIRONMENT` (default `staging`).
