# Security review of issue-24

Scan performed: a manual review of the diff against origin/main, repeated after main was merged into the branch. The `/security-review` skill was not permitted in this run, and no automated scanner or dependency audit was run.

## Examined

- Cross-site scripting: the name (title, heading, list link text), role, dates, days, status and the id in the link are escaped. Tests cover a name holding a script tag on the person page and on the list. The 404 page does not repeat the requested path. Result: no issue found.
- SQL injection: the path segment passes `toId` (digits, no leading zero) and reaches SQLite only as a bound parameter in `getPerson` and `listRequests`. No SQL changed. Result: no issue found.
- Route matching: the pattern `^/people/([^/]+)$` is anchored and has no nested repetition. Result: no issue found.
- Authorization and authentication: the page has no access control, so anyone who can reach the server can read a person's leave. `GET /`, `GET /api/people` and `GET /api/requests` already expose the same data; the act-as sign-in is a documented demo and is unchanged. Result: no new exposure of data; noted in the spec's risks.
- State changes: the new route is GET only and writes nothing. Result: no issue found.
- Secrets in code or logs: none added; no new logging. Result: no issue found.
- Dependency changes: none. Result: not applicable.
- Unsafe deserialization and command execution: none added. Result: not applicable.
