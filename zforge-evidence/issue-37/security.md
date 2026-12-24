# Security review of issue-37

Scan performed by reading the diff `origin/main...HEAD` (manual review; `/security-review` was not permitted in this run). No dependency vulnerability scanner was run.

## Examined

- Injection: the test SQL is made of constants, and inserted values are bound parameters. No application query changes. No issue.
- Authorization and authentication: no file under `src/` changes. No issue.
- Secrets in code or logs: the three new test files hold only fixed dates, small ids and SQL text. No issue.
- Dependency changes: `package.json` and the lock file are not in the diff. No issue.
- Unsafe deserialization or command execution: none added. No issue.
- Network: the start page test listens on `127.0.0.1` with a random port and closes it afterwards. No issue.
- Test helper: `countStatements` replaces methods only on the database object passed to it, in tests. It is not imported by `src/`. No issue.

## Result

No security findings.
