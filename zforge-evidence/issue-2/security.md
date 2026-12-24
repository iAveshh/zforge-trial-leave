# Security review: issue-2

Scan performed: manual review of the diff `origin/main...HEAD`, including commit d628b00 (one CSS rule and one test), and the files it touches. No automated scan ran: the `/security-review` skill was denied by the run's permission mode in an earlier verify run and was not tried again.

| Item | Examined | Result |
|---|---|---|
| Injection (HTML) | `comingHolidays` in `src/web/views.ts`, `STYLES` in `src/web/html.ts` | Date and name pass through `escapeHtml`. The values are constants in code, not user input. The new style rule is a constant. |
| Injection (SQL) | diff of `src` | No query added or changed in production code. The new store test uses a prepared statement. |
| Authorization and authentication | `src/web/app.ts` | No route added or changed in access. The demo `act_as` sign-in is unchanged and is not security, as before. |
| Input validation | `src/leave/rules.ts`, `src/leave/days.ts` | Dates are validated and the period capped at 366 days before the count runs, so the added per-day work is bounded. |
| Secrets in code or logs | diff of `src`, `test`, `README.md`, `docs/api.md` | None added; no new logging. |
| Dependencies | diff of `package.json` and the lock file | Unchanged. |
| Deserialization and command execution | diff of `src` | None added. |
| Data exposure | new page section | Shows only public holiday dates and names. |

No security findings.
