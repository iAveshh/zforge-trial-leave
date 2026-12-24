# Security review: issue-3, team calendar page

Scan performed: a manual read of the diff against origin/main, including commit 9cc2f04. The `/security-review` command was not permitted in this run, and no automated scanner or dependency audit was run.

## Examined

- SQL injection: `listRequestsBetween` binds both dates as parameters. The dates come from `daysOfMonth`, not from the request text. No finding.
- Input validation: `month` must match `^\d{4}-(0[1-9]|1[0-2])$`; anything else gets 400. The pattern cannot backtrack badly. Years are bounded to 0000 to 9999 and a month has at most 31 days. No finding.
- Cross-site scripting: names are passed through `escapeHtml`; a test covers a name holding HTML. Link targets and headings are built from parsed numbers and fixed text. The refused value is not repeated. No finding.
- Authorization and authentication: the page shows names and leave dates to anyone who can reach the server. `GET /` and `GET /api/requests` already do, and the spec records this. The `act_as` cookie is an existing demo sign-in, unchanged. No new exposure of data.
- State changes and CSRF: the new route only reads. No finding.
- Secrets in code or logs: none added; the new code logs nothing. No finding.
- Dependencies: `package.json` and the lock file are unchanged. No finding.
- Deserialization and command execution: none in the change. No finding.
- Load: each calendar request reads only the requests overlapping one month, then filters them per day. No finding at this scale.

## Result

No security findings.
