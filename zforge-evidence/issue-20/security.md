# Security review: issue-20

Scan performed: manual review of `origin/main...HEAD` after the merge of main. The `/security-review` skill was denied by the run's permissions, so it was not used.

| Item | Examined | Result |
|---|---|---|
| Injection (log forging) | The line holds time, method, path, status, duration. A temporary test sent every byte 0x00-0x1F and 0x7F-0xFF in a path; all were refused with 400 and none was logged. | No finding. |
| Injection (SQL, HTML) | No query or page output changed. The text passed to URLSearchParams is the same as before. | No finding. |
| Authorization and authentication | No route or check changed. Routing uses the same path value (cut at the first `?`). | No finding. |
| Secrets and personal data in logs | The logger does not read headers, cookies, query or body; a test checks a marker in form, JSON, cookie and query. | Residual: the path is logged as sent, including anything typed into a URL or `user:password@` in an absolute-form target. In the spec and README; the decision to keep it is recorded. |
| Error output | The existing `console.error(error)` on standard error is unchanged. | No finding from this change. |
| Secrets in code | Diff read. | None found. |
| Dependencies | The change does not touch package.json or package-lock.json. | No finding. |
| Deserialization and command execution | None added. | No finding. |
| Availability | One synchronous write per request; `/health` is not logged. | Low; noted in the spec. |
