# Security review of issue-45

Scan performed: a manual review of `git diff 18db440 HEAD` (src, test, docs, README, db, package files), made after PR #81 was merged. `/security-review` was not run and no automated scanner was run.

| Item | Examined | Result |
|---|---|---|
| Injection into the calendar | `SUMMARY`: the name and the day part; `escapeText` and `fold` | The whole title is escaped. Other control characters except tab are removed. Tests show a name cannot add a property or an event. |
| SQL injection | the route calls `listRequests()` with no argument | No input reaches a query. |
| Authorization and authentication | `GET /leave.ics` | No credentials, like the list pages and `GET /api/requests`, which show the same names and dates. The spec accepts this. A calendar program may copy the data to its provider. |
| Data exposed | note, type, status, team, day part | Of these only the day part is in the feed (d-2). Declined and cancelled requests are left out; tested. |
| Wrong method | known paths | Other methods get 405; tested. |
| Response type | headers | `text/calendar; charset=utf-8`; no HTML is produced. |
| Denial of service | whole table read and formatted per request | Same scale as `GET /api/requests`; folding is linear in line length. |
| Secrets in code or logs | diff | None; the route logs nothing new. |
| Dependency changes | package.json, package-lock.json | None. |
| Unsafe deserialization or command execution | diff | None; the route reads no request input. |

No blocking security finding in this change.

Seen outside this change: `POST /api/requests` does not check `Content-Type`, so a cross-site `text/plain` POST can create a request without a preflight. Worth its own ticket.
