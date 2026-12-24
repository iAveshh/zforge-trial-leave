# Security review (issue-38)

Scan performed: a manual review of the changed files (`src/web/dates.ts`, `src/web/views.ts`, `test/app.test.ts`, `test/dates.test.ts`). The `/security-review` skill was not permitted in this run, and no automated scanner was run.

| Item | Examined | Result |
|---|---|---|
| Injection (HTML/XSS) | Every value the new code puts in the page | A value that is not a real ISO date goes through `escapeHtml`. A real one must match `^\d{4}-\d{2}-\d{2}$`, and the attribute and text are escaped as well. A page test covers a stored `<b>soon</b>`. No issue. |
| Injection (SQL) | Queries in the diff | Only a test inserts a row, with bound parameters. No issue. |
| Authorization and authentication | Routes and access checks | No route or access check changed. |
| Secrets in code or logs | The diff | No secrets and no new logging. |
| Dependencies | Changed files list | No package or lock file changed; no new dependency. |
| Unsafe deserialization or command execution | The diff | None. |
| Denial of service | The new regex and formatting | Anchored, fixed-length pattern; constant work per date. No issue. |
