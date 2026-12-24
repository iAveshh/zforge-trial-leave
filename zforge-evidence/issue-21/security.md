# Security review of issue-21

Scan performed: manual review of the diff and the touched source files, on the tree with `main` merged in. `/security-review` was not available (the call was denied in this run).

| Item | Examined | Result |
|---|---|---|
| Injection | The new header values are constants plus a SHA-256 digest of a constant; no request data reaches them. The markup and escaping are unchanged. | No finding |
| Content-Security-Policy | `default-src 'none'`, `style-src` with one hash, `form-action 'self'`, `frame-ancestors 'none'`, `base-uri 'none'`. No `unsafe-inline` or `unsafe-eval`. A search of `src` found no scripts, style attributes, images or link elements. | No finding |
| Header coverage | All `text/html` responses go through `sendHtml`. Text, JSON and redirect responses get no new headers, as the spec says. | No finding; wider coverage is a possible follow-up |
| Authorization and authentication | The diff changes no route, cookie or person-selection logic. The demo `act_as` sign-in is not security and there is no CSRF protection; both existed before and are out of scope. | Unchanged |
| Secrets in code or logs | No secrets or new logging in the diff. | No finding |
| Dependencies | The diff changes no package files; `node:crypto` is built in. | No finding |
| Deserialization and command execution | None added. | No finding |
