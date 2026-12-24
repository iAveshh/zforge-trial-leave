# Security review: issue-13

Scan performed: a manual review of the diff (README.md, docs/api.md, src/version.ts, src/web/app.ts, src/web/html.ts, test/app.test.ts, test/server.test.ts). The `/security-review` command was not available in this run (permission denied), and no automated scanner was run.

| Item | Examined | Result |
|---|---|---|
| Injection (HTML) | The version placed in the footer | Escaped with `escapeHtml`; a test with `<` and `>` in the version checks it. The value comes from the app's own `package.json`, not from a request. |
| Injection (JSON) | The version in `/health` | Sent through the existing `sendJson`. No finding. |
| Path handling | File read in `src/version.ts` | Fixed path relative to the module; no request or environment input. No finding. |
| Authorization and authentication | Routes | No route added and no access check changed. `/health` and the pages now show the app's version to anyone who can reach the server; the spec lists this risk. |
| Secrets in code or logs | Diff and new error message | No secrets. Only the `version` field of `package.json` is exposed. The startup error names the file and field, not their content. |
| Dependencies | `package.json`, lock file | Not changed by this change. |
| Unsafe deserialization | `JSON.parse` of `package.json` | A local file of the app; only a non-empty string `version` is accepted. No finding. |
| Command execution | Tests use `spawn` and `spawnSync` | Test code only, with fixed commands and paths the tests create. None in app code. |
| Availability | Startup failure on a bad version | Intended and in the spec (AC4). The file is read once at start, not per request. |
| Documentation | README.md, docs/api.md | Describe the new field only; no secrets or internal details. |

No blocking findings.
