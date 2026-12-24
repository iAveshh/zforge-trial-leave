# Security review: issue-27

Scan performed: a manual reading of the change as merged with `main` (`git diff a3fc5cc 00c9b81`, previous verify run) and of the later fix commit 66afe79 (this run). `/security-review` was not run in this run (it was denied in the first verify run), and no automated security scanner or dependency audit was run.

| Item | What was examined | Result |
|---|---|---|
| SQL injection | `004_add_team.sql` and the changed queries in `src/db/store.ts` | No finding. The SQL is constant text; the person id is a bound parameter. |
| Cross-site scripting | The Team cell and heading in `src/web/views.ts` and `escapeHtml` | No finding. The team is escaped and a test covers a team holding HTML. |
| Authentication and authorization | `GET /api/people` and the list page | No new route or check. Both show the team to anyone who can reach the server, as they show names and roles. The README says the sign-in is a demo, not security. The recorded answer to AI review f-1 is to accept this. |
| Secrets in code or logs | The changed source, test and doc files, including 66afe79 | No secrets and no new logging. The names and teams are made up. |
| Dependencies | Changed file list | `package.json` and the lock file are not among the changed files. |
| Deserialization and command execution | Changed source and test files | None added. The new test only reads README.md and lists the migrations folder. |
| Data safety of the migration | `004_add_team.sql` | It adds a column and updates ids 4 to 6. It drops and rebuilds nothing. A test upgrades a database holding only 001 and a leave request through 004. |

No security defect found.
