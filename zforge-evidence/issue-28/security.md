# Security review of issue-28

Scan performed: a manual read of the source, test and documentation diff (origin/main...HEAD), of `src/web/app.ts` and of the query builder in `src/db/store.ts`. The `/security-review` command was not available in this run (permission denied), so it did not run. No automated scanner or dependency audit was run.

| Item | Examined | Result |
|---|---|---|
| Injection | `team` from the query string into SQL | Bound as a parameter of `p.team = ?`; the condition text is a constant. A store test passes a quote-based injection string and gets an empty list. No issue. |
| Authorization and authentication | Who can call `GET /api/requests` | The route asked for no credentials before and still does. `team` only narrows what the same caller could already read. No new exposure. It is not access control, and the docs say so. |
| Secrets in code or logs | Diff and request logging | No secrets in the diff. The request log records the method and path only, not the query string. No issue. |
| Dependencies | `package.json`, lock file | Not changed. |
| Unsafe deserialization or command execution | Diff | None added. The value is read with `URLSearchParams`; no eval, process or file access. |
| Errors and input handling | Empty, repeated and malformed values | Empty `team` matches nobody, a repeated `team` uses the first value, a malformed `personId` still gets 400. No issue. |
