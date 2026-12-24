# Security review of issue-45

Scan performed: a manual review of `git diff origin/main...HEAD` and the files it calls (`src/web/app.ts`, `src/db/store.ts`, `src/leave/rules.ts`, `src/leave/days.ts`). The `/security-review` skill was not allowed in this run, and no automated scanner was run.

| Item | Examined | Result |
|---|---|---|
| Injection into the calendar | the name is the only free text in the output; `escapeText` and `fold` | Backslash, semicolon, comma and line breaks are escaped, other control characters except tab removed. Tests show a name cannot add a property or an event. Other fields come from the id and from dates and times the app validates or the database sets. |
| SQL injection | the route calls `listRequests()` with no argument | No input reaches a query. |
| Authorization and authentication | `GET /leave.ics` | No credentials, like the pages and `GET /api/requests`, which already show the same names and dates. The spec accepts this. A calendar program may copy the data to its provider. |
| Response type | headers | `text/calendar; charset=utf-8`; no HTML is produced. |
| Denial of service | whole table read and formatted per request | Same scale as `GET /api/requests`; folding is linear in line length. |
| Secrets in code or logs | diff | None; nothing new is logged. |
| Dependency changes | diff file list | None. |
| Unsafe deserialization or command execution | diff | None; no request input is read by the route. |

No blocking finding.
