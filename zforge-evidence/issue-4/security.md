# Security review: issue-4

Scan performed: manual read of the diff against main, after main was merged in (87c4d97). `/security-review` was not used (it was denied in the earlier verify run). No scanner tool was run.

| Item examined | Result |
| --- | --- |
| SQL injection (`src/db/store.ts`) | None found. `from`, `to` and `personId` are bound parameters; the WHERE text is built only from constants. |
| Input validation (`from`, `to`) | Each present value must be a real `YYYY-MM-DD` date. Refusals are fixed `text/plain` messages that do not echo the input. |
| CSV formula injection (`src/web/csv.ts`) | Names starting with `=`, `+`, `-`, `@`, tab, CR or LF get a `'`; names are always quoted with quotes doubled. Residual: full-width variants of these signs are not covered, and a spreadsheet that saves the file again may drop the protection. Other columns are dates, a number and an app-set status. Not opened in a spreadsheet. |
| Response header injection | None found. Content type and disposition are constants. |
| Authentication and authorization | The route is unauthenticated: anyone who can reach the server can download all names and dates. `GET /api/requests` already exposes the same data. The sign-in is a demo, out of scope. |
| Secrets in code or logs | None added. |
| Dependencies | `package.json` and `package-lock.json` unchanged. |
| Deserialization and command execution | None added. |
| Error handling | A read failure answers a generic 500; details go to the server log only. |
| Resource use | The export reads all matching rows, as the list page and `/api/requests` already do. |

No blocking finding.
