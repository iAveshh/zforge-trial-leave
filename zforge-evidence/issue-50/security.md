# Security review: issue-50

Scan performed: a manual review of the diff of `src` and `test` against origin/main. The `/security-review` skill was denied by the permission mode, so it was not run. No automated scanner or dependency audit was run.

| Item | Examined | Result |
| --- | --- | --- |
| Injection (HTML/XSS) | The `sort` value now written into the error pages' hidden field | It passes `isSortKey` (`Object.hasOwn` on a fixed object) first, so it can only be `name`, `start` or `days`. Repeated `sort` parameters are refused. The error message is still escaped with `escapeHtml`. No finding. |
| Injection (SQL, command) | Changed lines | No query or command is built or changed. No finding. |
| Authorization and authentication | Changed lines in `GET /` | No change to who can see or do what. The `act_as` cookie handling is untouched. No finding. |
| Secrets in code or logs | Diff and logging | No secrets added; logging is unchanged and records only method and path. No finding. |
| Dependencies | `git diff` of package.json and package-lock.json | No change. No finding. |
| Unsafe deserialization or command execution | Changed lines | None added. No finding. |
