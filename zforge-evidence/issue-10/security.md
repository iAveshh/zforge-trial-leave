# Security review of issue-10

Scan performed: manual review of the diff of src, test, README and docs/api.md against main, up to commit d05c0a5. /security-review was not available in this run (permission denied).

| Item | Result |
|---|---|
| SQL injection | None found. The new SELECT and UPDATE bind every value as a parameter. |
| Cross-site scripting | None found. The button label is escaped and tested with a hostile name; the request id in the form action is a number. Page route errors are fixed text sent as text/plain. |
| Authorization | The store enforces manager role, not own request, and pending status for both routes. The conditional UPDATE keeps the first answer. A non-manager gets 403 before any request lookup, so cannot probe which ids exist. |
| Authentication | No real sign-in (existing demo, a non-goal). The API trusts `actorId` and the page trusts the `act_as` cookie, so anyone who can reach the server can act as a manager. Accepted in the spec; the approver should keep it in mind. |
| Cross-site request forgery | The API requires application/json (415 otherwise) and the change adds no CORS headers. The page form relies on the `SameSite=Lax` cookie; without it the actor falls back to the first person, an employee in the seed data, and gets 403. A page on the same site (not only the same origin) could still post with the cookie. |
| Input handling | Body limit of 16 KB applies to both routes; path id and actorId must be positive whole numbers; decision is limited to two values. |
| Error handling | The API route catches only the body-too-large error and DecisionError and rethrows anything else. Messages are fixed text and reveal nothing internal. |
| Secrets in code, docs or logs | None added. No new logging. The docs example uses made-up seed data. |
| Dependencies | This change does not touch package.json, the lock file, migrations or configuration. |
| Deserialization and command execution | Only JSON.parse, with an object check and two fields read. No command execution. |

No blocking security finding.
