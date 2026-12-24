# Security review: issue-22 (after the merge of main)

Scan performed: manual reading of the diff against origin/main and the merge resolution in src/. The /security-review skill was denied in this run, so no tool scan was run.

| Examined | Result |
|---|---|
| SQL injection | The new update and the changed queries use bound parameters or constant text. No finding. |
| Cross-site scripting | The button's aria-label (person name, dates, part of day) goes through escapeHtml; the form action holds only the numeric request id; the status label is escaped and its class comes from a fixed list. No finding. |
| Authorization | cancelRequest refuses another person's request (403), managers included, and the update only changes a pending row. The page route takes the actor from the cookie, never from a form field. Tested. |
| Authentication | The sign-in is a demo: the JSON route trusts actorId and the cookie can be set by anyone, so anyone who reaches the server can cancel any pending request. Existing design, accepted in the spec. |
| CSRF | No token on the page route; a POST without the cookie counts as the first person, so another website could cancel that person's pending requests. Accepted in the spec. The JSON route requires application/json, which a cross-site page cannot send without a preflight. |
| Input validation and size | Both routes keep the body size limit; ids and actorId are checked. No finding. |
| Secrets in code or logs | None added; no new logging. |
| Dependencies | This change does not touch package.json or the lock file. |
| Deserialization and command execution | Only JSON.parse of a size-limited body; no command execution. |

No new finding beyond the accepted demo limitations above.
