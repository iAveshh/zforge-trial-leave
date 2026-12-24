# Security review: issue-12

Scan performed: manual review of the source and test diff `origin/main...HEAD` (`src/web/views.ts`, `src/web/html.ts`, `test/app.test.ts`). The `/security-review` skill was not permitted in this run, and no automated scanner was run.

| Item | Examined | Result |
| --- | --- | --- |
| Injection (HTML) | The new cell renders `createdAt.slice(0, 10)` | Passed through `escapeHtml`. The CSS added is a constant with no user input. |
| Injection (SQL) | New test inserts a row | Parameterised statement, test code only. No query changed in the app. |
| Authorization and authentication | Routes and data shown on the list page | No route or access rule changed. The page now also shows each request's creation date to whoever can already see the list. |
| Secrets in code or logs | All added lines | None. No logging added. |
| Dependency changes | Changed-file list | None: no package or lock file changed. |
| Unsafe deserialization or command execution | All added lines | None present. |

No findings.
