# Security review of issue-43

Scan performed: a manual review of the diff against `origin/main`. The `/security-review` skill was not permitted in this run, so it was not used, and no automated scanner ran.

| Item | Examined | Result |
| --- | --- | --- |
| Injection (HTML) | The new holiday name in `src/web/views.ts` | Passed through `escapeHtml`; the names come from a fixed list in code. A test checks the escaping with markup in the name. |
| Injection (SQL, shell) | New queries or commands | None added. The month is still parsed by `parseMonth`, and the holiday lookup only compares strings. |
| Authorization and authentication | Routes in `src/web/app.ts` | No route or permission check added or changed. The calendar shows fewer names than before, only on holidays. |
| Secrets in code or logs | The changed source and test files | None found; no logging added. |
| Dependencies | The changed file list | No change to `package.json` or the lock file. |
| Unsafe deserialization or command execution | The changed source files | None added. |
| Styles | The two new CSS rules in `src/web/html.ts` | Static text with no input and no external resource. |

No security findings.
