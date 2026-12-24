# Security review of issue-25

Scan performed: manual review of the diff of the product files against origin/main and of the callers of the changed store code, repeated after `main` was merged into the branch. The /security-review skill was denied in an earlier verify run, so no automated security tool was used.

| Item | Examined | Result |
|---|---|---|
| Injection | SQL in src/db/store.ts and the migration | No issue. `SELECT_PEOPLE` is a constant; the id is still a bound parameter. The migration takes no input. |
| Authorization and authentication | `GET /api/people` | The route has no access check, so anyone who can reach the server can read allowances. The owner accepted this (AI review d-1): a demo with made-up people. No route writes the column. |
| Secrets in code or logs | Changed files, including docs/api.md | None added; nothing new is logged. |
| Dependency changes | Changed file list | None. |
| CI, deploy and config | Changed file list | This change edits none. |
| Unsafe deserialization or command execution | Changed files | None added. |
| Data integrity and availability | The column's CHECK | Refuses negative, NULL, fraction and text. No upper limit: a direct database write above 2^53 - 1 would make listing people fail. Needs database access; left open, see review.md. |

No blocking finding.
