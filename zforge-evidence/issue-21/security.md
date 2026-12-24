# Security review of issue-21

Scan performed: manual review of the diff and the touched source files. `/security-review` was not available (the call was denied in this run).

| Item | Examined | Result |
|---|---|---|
| Injection | The new header values are constants plus a SHA-256 digest of a constant; no request data reaches them. The markup and escaping are unchanged. | No finding |
| Content-Security-Policy | `default-src 'none'`, `style-src` with one hash, `form-action 'self'`, `frame-ancestors 'none'`, `base-uri 'none'`. No `unsafe-inline` or `unsafe-eval`. The views have no scripts, style attributes or external resources. | No finding |
| Header coverage | All `text/html` responses go through `sendHtml`. Text, JSON and redirect responses get no new headers, as the spec says. | No finding; wider coverage is a possible follow-up |
| Authorization and authentication | No route, cookie or person-selection logic changed. The demo `act_as` sign-in is not security and there is no CSRF protection; both existed before and are out of scope. | Unchanged |
| Secrets in code or logs | No secrets or new logging in the diff. | No finding |
| Dependencies | No package files changed; `node:crypto` is built in. | No finding |
| Deserialization and command execution | None added. | No finding |
