# Security review: issue-27

Scan performed: a manual reading of the diff against origin/main, repeated after the merge from `main` and the docs/api.md fix (e8d2fc3). The `/security-review` skill was denied by the permission mode in the first verify run, and no automated security scanner or dependency audit was run.

| Item | What was examined | Result |
|---|---|---|
| SQL injection | The migration and the changed queries in `src/db/store.ts` | No finding. The SQL is constant text; the person id is a bound parameter. |
| Cross-site scripting | The new Team cell in `src/web/views.ts`, `escapeHtml` and the CSS added in `src/web/html.ts` | No finding. The team is escaped, a test covers a team holding HTML, and the CSS is constant. |
| Authentication and authorization | `GET /api/people` and the list page | No new route or check. Both now show the team to anyone who can reach the server, as they already show names and roles. The README says the sign-in is a demo, not security. The AI review raised this as a decision (f-1); the recorded answer is to accept it for a demo with made-up people. |
| Secrets in code or logs | All changed files | No secrets and no new logging. The names and teams are made up. |
| Dependencies | Changed file list | `package.json` and the lock file are not among the changed files. |
| Deserialization and command execution | Changed source files | None added. |
| Data safety of the migration | `002_add_team.sql` and the runner in `src/db/migrate.ts` | It adds a column and updates ids 4 to 6, inside the runner's transaction. It drops and rebuilds nothing. A test upgrades a database holding only 001 and a leave request. |

No security defect found.
