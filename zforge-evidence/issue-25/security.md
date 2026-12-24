# Security review of issue-25

Scan performed: manual review of the diff origin/main...HEAD and of the callers of the changed store code. The /security-review skill was denied in this run, so no automated security tool was used.

| Item | Examined | Result |
|---|---|---|
| Injection | SQL in src/db/store.ts and the migration | No issue. `SELECT_PEOPLE` is a constant; the id is still a bound parameter. The migration takes no input. |
| Authorization and authentication | `GET /api/people` in src/web/app.ts | The route is unchanged and has no access check, so anyone who can reach the server can now read allowances. Named in the spec under risks (demo sign-in, made-up people). No route writes the column. |
| Secrets in code or logs | Changed files | None added; nothing new is logged. |
| Dependency changes | package.json, package-lock.json | None. |
| CI, deploy and config | .github, scripts, zforge.yaml | Not changed. |
| Unsafe deserialization or command execution | Changed files | None added. |
| Data integrity and availability | The column's CHECK | Refuses negative, NULL, fraction and text. No upper limit: a direct database write above 2^53 - 1 would make listing people fail. Needs database access; left open, see review.md. |

No blocking finding.
