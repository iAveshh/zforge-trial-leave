# Security review: issue-42

Scan performed: manual review of `git diff main...HEAD` for `src/` and `test/`. The `/security-review` skill was not permitted in this run, so no automated security scan ran.

| Item | Examined | Result |
| --- | --- | --- |
| Injection / XSS | New HTML in `dayItem` | The mark is a fixed string. `today` comes from the server clock and is only compared, never written into the page. Names are still escaped with `escapeHtml`. No finding. |
| Input handling | `month` query parameter | Parsing with `parseMonth` is unchanged. No finding. |
| Authorization and authentication | `GET /calendar` | Sign-in, cookie handling and the data shown are unchanged. No finding. |
| Secrets in code or logs | Diff | No secrets, tokens or environment values; no new logging. The test sets `TZ` and restores it. |
| Dependencies | `package.json`, `package-lock.json` | Unchanged. |
| CI, deploy and configuration | `.github`, `zforge.yaml`, `scripts` | Unchanged. |
| Deserialization and command execution | Diff | None added. |
