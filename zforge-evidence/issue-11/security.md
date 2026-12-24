# Security review of issue-11

Scan performed: manual review of the diff `origin/main...HEAD` after `main` was merged in, including the new `docs/api.md` text, and the code it touches (`src/web/app.ts`, `src/web/html.ts`, `src/web/views.ts`, `src/db/store.ts`, `src/leave/rules.ts`). The `/security-review` skill was not permitted in the first verify run and was not retried. No dependency audit tool was run.

| Item | Examined | Result |
|---|---|---|
| SQL injection | Insert and select of `note` | The note is a bound parameter; no user text is joined into SQL. |
| Cross-site scripting | List page and refilled form input | Both go through `escapeHtml`, which escapes `& < > " '`; the input value is double-quoted. Tests cover both places. The hint and style rule are fixed text. |
| JSON output | `note` in API answers | Serialised with `JSON.stringify` as `application/json`. |
| Input validation | Type, length, control characters | Non-strings refused; at most 200 code points after trimming; Cc characters refused. The 16 KB body limit is unchanged. The regex has no backtracking risk. |
| Authentication and authorization | New field on existing routes | No route or check added or changed. The app has a demo sign-in only, so anyone who can reach the server can read all notes, which may be personal (for example health). The form says that others can see the note. |
| CSRF | `POST /requests` | No token, as before this change; not introduced here. |
| Secrets in code, docs or logs | Diff | None found. The note is not logged by the new code. |
| Dependency changes | `package.json`, lock file | Not changed. |
| Unsafe deserialization or command execution | Diff | Only the existing `JSON.parse`; no command execution. |
| Migration | `002_add_note.sql` | A fixed statement adding a nullable column. It is the only `002_` file after the merge. |

No blocking finding.
