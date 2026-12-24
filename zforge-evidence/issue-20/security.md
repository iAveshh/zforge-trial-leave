# Security review: issue-20

Scan performed: manual review of `origin/main...HEAD`. The `/security-review` skill was denied by the run's permissions, so it was not used.

| Item | Examined | Result |
|---|---|---|
| Injection (log forging) | The line holds time, method, path, status, duration. Method and path come from Node's parsed request line, which cannot contain CR, LF or a space. A temporary test showed byte 0x9B is refused with 400. | No finding. Other byte values were not tried. |
| Injection (SQL, HTML) | No query or page output changed. The query string passed to URLSearchParams is the same text as before. | No finding. |
| Authorization and authentication | No route or check changed. Routing uses the same path value (cut at the first `?`). | No finding. |
| Secrets and personal data in logs | Headers, cookies, query and body are not read by the logger; a test checks a marker in each form, JSON, cookie and query. | Residual: the path is logged as sent, including anything typed into a URL or `user:password@` in an absolute-form target. Documented in the spec; README says the path is logged as sent. |
| Error output | The existing `console.error(error)` on standard error is unchanged. | No finding from this change. |
| Secrets in code | Diff read. | None found. |
| Dependencies | No change to package.json or package-lock.json. | No finding. |
| Deserialization and command execution | None added. | No finding. |
| Availability | One synchronous write per request; `/health` is not logged. | Low; noted in the spec. |
