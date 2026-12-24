# Security review: issue-26

Scan performed: manual review of the diff `origin/main...HEAD` (src, test, README), including the fix commit c9e38f7.

| Item | Examined | Result |
| --- | --- | --- |
| Injection (HTML) | `balanceHtml` in `src/web/views.ts` interpolates the year, the allowance, days asked and days left | No user text: the year comes from the server clock, the others are numbers. The role stays escaped with `escapeHtml`. |
| Injection (SQL) | New queries | None added; the requests already listed for the person are reused. |
| Authorization and authentication | `GET /people/<id>` | Unchanged. The figures are visible to anyone who can open the app, as the requests already are and the allowance is through `GET /api/people`. The act-as sign-in is a demo, not security; the spec records this. |
| Input handling | Person lookup and 404 path | Unchanged; the figures are computed only for an existing person. |
| Secrets in code or logs | Diff | None; no new logging. |
| Dependency changes | `package.json`, `package-lock.json` | Unchanged. |
| CI and configuration | `.github`, `zforge.yaml`, `.claude`, `.zforge`, `src/db` | Unchanged. |
| Deserialization and command execution | Diff | None added. |
| Denial of service | Count per page view | One person's requests only, the same list the page already renders. |

No security findings.
