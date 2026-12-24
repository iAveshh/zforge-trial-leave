# Security review of issue-45

Scan performed: a manual review of `git diff origin/main...HEAD` at 76d1f01 (src, test, docs, README), with `src/web/app.ts` and `src/leave/feed.ts`. No automated security scanner was run.

| Item | Examined | Result |
|---|---|---|
| Injection into the calendar | the name is the only free text in the output; `escapeText` and `fold` | Backslash, semicolon, comma and line breaks are escaped, other control characters except tab removed. Tests show a name cannot add a property or an event. |
| SQL injection | the route calls `listRequests()` with no argument | No input reaches a query. |
| Authorization and authentication | `GET /leave.ics` | No credentials, like the list pages and `GET /api/requests`, which show the same names and dates. The spec accepts this. A calendar program may copy the data to its provider. |
| Data exposed | note, type, day part, status, team | None of them is in the feed. Declined and cancelled requests are left out; tested. |
| Wrong method | known paths | Other methods get 405; tested. |
| Response type | headers | `text/calendar; charset=utf-8`; no HTML is produced. |
| Denial of service | whole table read and formatted per request | Same scale as `GET /api/requests`; folding is linear in line length. |
| Secrets in code or logs | diff | None; the route logs nothing new. |
| Dependency changes | diff file list | None. |
| Unsafe deserialization or command execution | diff | None; the route reads no request input. |

No blocking security finding. The open functional finding (half days) is in review.md.
