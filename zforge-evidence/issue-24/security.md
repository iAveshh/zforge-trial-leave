# Security review of issue-24

Scan performed: a manual review of the change as merged with main (`git diff 50966ea HEAD`) plus one added test. The `/security-review` skill, automated scanners and a dependency audit were not run.

## Examined

- Cross-site scripting: the name (title, heading, list link text), role, dates, part of the day, days, status and the id in the link are escaped. Tests cover a name holding a script tag on the person page and on the list. The 404 page does not repeat the requested path. Result: no issue found.
- SQL injection: the path segment passes `toId` (digits, no leading zero) and reaches SQLite only as a bound parameter. The change adds no SQL. Result: no issue found.
- Route matching: `^/people/([^/]+)$` is anchored with no nested repetition. Result: no issue found.
- Authorization and authentication: the page has no access control, so anyone who can reach the server can read a person's leave dates and status. The list and the API already show these; the act-as sign-in is a documented demo and is unchanged. The page does not show notes. Result: no new exposure of data.
- State changes: the new route is GET only and writes nothing. Result: no issue found.
- Secrets in code or logs: none added; no new logging. Result: no issue found.
- Dependency changes: none. Result: not applicable.
- Unsafe deserialization and command execution: none added. Result: not applicable.
