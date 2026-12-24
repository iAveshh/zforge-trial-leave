# Security review of issue-5

Scan performed: manual review of the diff origin/main...HEAD, repeated after main was merged into the branch. The /security-review skill was not permitted in an earlier run and was not used. No dependency audit tool was run.

| Item | Examined | Result |
|---|---|---|
| SQL injection | INSERT and SELECT changes in src/db/store.ts; migration 002_day_part.sql | day_part is a bound parameter; the migration is static SQL with a CHECK constraint. No issue |
| Cross-site scripting | period() and the select in src/web/views.ts; the refused-form path in src/web/app.ts | Stored part and dates are escaped; option values and labels are constants; the submitted dayPart is only compared, never written into the page. A test sends a script payload. No issue |
| Input validation | checkRequest in src/leave/rules.ts | Only morning, afternoon, null or absent are accepted; other types and strings are refused. No issue |
| Authorization and authentication | Routes in the diff | No route added and no access check changed. The existing "act as" choice is not authentication; this predates the change |
| Privacy | List page and API responses | The part of the day is visible to anyone who can reach the app, like names and leave dates. Accepted on the pull request (decision d-1) |
| Secrets in code or logs | Whole diff of source, tests, README.md and docs/api.md | None found; no logging added |
| Dependencies | Changed file list | No package or lock file changed |
| Unsafe deserialization or command execution | Whole diff | None added |

No security findings from this change.
