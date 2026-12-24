# Security review (issue-53)

Scan performed: manual read of the diff `origin/main...HEAD` (README.md, docs/api.md, src/leave/rules.ts, test/app.test.ts, test/rules.test.ts) and of `checkRequest`. `/security-review` was not permitted in this run, so no automated security tool was used.

- Injection: none found. The only production change is a numeric constant. The one new SQL statement is in a test and uses bound parameters.
- Authorization and authentication: unchanged by the diff.
- Input validation: stricter. Periods of 91 to 366 days are now refused. The check is on the only path that stores a request (`store.addRequest`), used by the form and the API.
- Secrets in code or logs: none in the diff.
- Dependency changes: none; package.json and the lock file are not changed.
- Unsafe deserialization or command execution: none added.
- Data: no migration or data change. Longer stored requests stay readable.

Result: no security findings.
