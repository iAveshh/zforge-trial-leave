# Security review of issue-14

Scan performed: a manual review of `git diff origin/main...HEAD` with `src/web/app.ts`, `src/db/store.ts` and `docs/api.md`, again after `main` was merged (the `/security-review` skill was not permitted in the earlier verify run).

| Examined | Result |
|---|---|
| SQL injection | `getRequest` binds the id as a parameter; the SQL text is a constant. No issue. |
| Input validation | The path segment must match digits with no leading zero before the store is called. A very large number finds no row and answers 404 (tested with 21 digits). No issue. |
| Reflected input | Only the 404 message repeats the id, which by then is digits only, in an `application/json` response. The 400 message is fixed text. No issue. |
| Authorization and authentication | The route has no access control, like the existing `GET /api/requests`, which already returns every request. It exposes no new data. Ids are sequential, as the spec notes. |
| Route matching | Only `GET` with one non-empty segment matches; neighbouring paths and `DELETE` are tested. No issue. |
| Secrets in code or logs | None added; the route logs nothing. The `docs/api.md` example uses seed data only. |
| Dependency changes | None: no change to `package.json` or the lock file in the diff. |
| Deserialization and command execution | None added. |

No security findings.
