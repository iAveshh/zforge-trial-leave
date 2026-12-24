# Security review: issue-15

Scan performed: manual review of `git diff origin/main...HEAD`. The /security-review skill was not permitted in this run, and no automated scanner was run.

| Item | Examined | Result |
|---|---|---|
| Cross-site scripting | Person names in the filter options and the "has no leave requests" text; the error message, which includes the id on 404 | All pass through escapeHtml. The 404 message can only contain digits (toId accepts `^[1-9]\d*$`). The 400 message is fixed text and does not echo the value. A test stores a script name and checks it is escaped. |
| SQL injection | The query value reaching store.getPerson and store.listRequests | Only a number that passed toId is passed on. The store is unchanged. |
| Input handling | Empty, non-numeric, negative, zero, decimal, spaces, repeated and 400-digit values | 200, 400 or 404 as specified; covered by tests. |
| Authorization and authentication | Whether the filter exposes more data or changes identity | `GET /` already listed every request, and the API already filters by person. The filter sets no cookie and does not change who the reader acts as. The act_as cookie remains a demo sign-in, not security, as before this change. |
| Cross-site request forgery | The new form | GET only, changes no state. |
| Secrets in code or logs | Diff | None found; no logging added. |
| Dependencies | Diff file list | package.json and the lock file are unchanged. |
| Deserialization and command execution | Diff | None added. |

Findings: none.
