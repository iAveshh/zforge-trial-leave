# Security review of issue-21

Scan performed: manual review of the diff and the touched source files at commit 0da598c. `/security-review` was not available (the call was denied in this run).

| Item | Examined | Result |
|---|---|---|
| Injection | The header values are constants plus a SHA-256 digest of a constant; no request data reaches them. The markup and escaping are unchanged by this diff. | No finding |
| Content-Security-Policy | `default-src 'none'`, `style-src` with one hash, `img-src 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `base-uri 'none'`. No `unsafe-inline` or `unsafe-eval`. A search of `src` found no scripts or style attributes; the one link element is the same-origin tab icon, and every form targets the app. | No finding. `img-src 'self'` is wider than the approved spec, for the tab icon |
| Header coverage | All `text/html` responses go through `sendHtml`. Text, JSON, CSV, SVG and redirect responses get no new headers, as the spec says for non-HTML responses. | No finding; `nosniff` on the other responses is a possible follow-up |
| Authorization and authentication | The diff changes no route, cookie or person-selection logic. The demo `act_as` sign-in is not security and there is no CSRF protection; both are outside this change. | Unchanged |
| Secrets in code or logs | No secrets or new logging in the diff. | No finding |
| Dependencies | The diff changes no package files; `node:crypto` is built in. | No finding |
| Deserialization and command execution | None added. | No finding |
