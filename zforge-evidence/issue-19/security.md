# Security review (issue-19)

Scan performed: manual review of the diff and of the code in src/web that calls the changed code and shows its message. The /security-review skill was denied in this run, so it was not used. No automated scanner was run.

| Item | Examined | Result |
|---|---|---|
| SQL injection | The new query in src/db/store.ts | Values are bound parameters; the only literal is `'declined'`. No finding. |
| Cross-site scripting | The new message on the form page | The message holds stored dates, which passed input checks, and views.ts escapes it. No finding. |
| Information disclosure | The refusal names another request's dates | It is the same person's request. GET /api/requests already lists every request, so nothing new is exposed. |
| Authorization and authentication | POST /requests and POST /api/requests | Unchanged. The app has no real authentication (act_as is a demo sign-in), so anyone can add requests for any person, and such a request now blocks that person's days. This gap existed before this change. |
| Race between check and insert | addRequest | Synchronous, no await in between, so safe within one process. A second writing process is not covered. |
| Secrets in code or logs | The diff | None; no logging added. |
| Dependency changes | Changed files | No package or lock file changed. |
| Deserialization and command execution | The diff | None added. |
