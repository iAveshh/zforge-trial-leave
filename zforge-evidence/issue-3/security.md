# Security review: issue-3, team calendar page

Scan performed: a manual read of the diff against origin/main, including commit 9cc2f04, repeated after the merge of main (commit 23a1326), which left this change's source unchanged. The `/security-review` command was not permitted in the first verify run and was not tried again; no automated scanner or dependency audit was run.

## Examined

- SQL injection: `listRequestsBetween` binds both dates as parameters. The dates come from `daysOfMonth`, not from the request text. No finding.
- Input validation: `month` must match `^\d{4}-(0[1-9]|1[0-2])$`; anything else gets 400. The pattern cannot backtrack badly. Years are bounded to 0000 to 9999 and a month has at most 31 days. No finding.
- Cross-site scripting: names are passed through `escapeHtml`; a test covers a name holding HTML. Link targets and headings are built from parsed numbers and fixed text. The refused value is not repeated. No finding.
- Authorization and authentication: the page shows names and leave dates to anyone who can reach the server. `GET /` and `GET /api/requests` already do, the spec records this, and it was accepted on the pull request for this demo app. The `act_as` cookie is an existing demo sign-in, unchanged.
- State changes and CSRF: the new route only reads. No finding.
- Secrets in code or logs: none added; the new code logs nothing. No finding.
- Dependencies: the change does not touch `package.json` or the lock file. No finding.
- Deserialization and command execution: none in the change. No finding.
- Load: each calendar request reads only the requests overlapping one month, then filters them per day. No finding at this scale.

## Result

No security findings.
