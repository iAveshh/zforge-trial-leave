# Security review of issue-35

Scan performed: manual review of `git diff origin/main...HEAD` (the `/security-review` skill was denied in this run). No automated scanner and no dependency audit was run.

| Examined | Result |
|---|---|
| SQL injection | No new SQL. The route calls the existing `listRequestsBetween`, which binds its parameters. `year` is checked as exactly four digits before it is used. |
| HTML injection / XSS | Names are escaped with `escapeHtml`. `page()` escapes the title. Counts and ids are numbers, column titles are constants. The refused `year` value is not echoed. |
| Authorization and authentication | No check on who reads the report, as the spec assumes. The app's sign-in is a demo cookie, not security. The page sums up sick days per person for anyone who can reach the server; the list and person pages already show each request with its type. For the approver to accept. |
| Secrets in code or logs | None added. The request log holds method, path, status and time, not the query. |
| Dependency changes | None: no change to package.json or a lock file. |
| Deserialization and command execution | None added. |
| Resource use | Reads the requests of one year once per call; counting is clipped to that year. No write. |
| Methods | `/report` answers GET only; other methods are handled as on other known paths. |

No vulnerability found in the change.
