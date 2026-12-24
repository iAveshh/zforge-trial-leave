# Security review (issue-32)

Scan performed: manual review of `git diff origin/main...HEAD` for `src/` and `test/`, including the fix commit that reads the people once. The `/security-review` skill was denied by the permission mode, so it did not run.

- Injection (HTML): no problem found. The person name and dates are still escaped with `escapeHtml`. The new class, span and CSS are constants. No request value is written into the page.
- Injection (SQL): no problem found. No query was added or changed.
- Authorization and authentication: no change in behaviour. The `act_as` cookie is still a demo sign-in, not access control. The mark only styles rows that every visitor already sees. The form submission still falls back to the first person, as before.
- Input handling: the cookie pattern is unchanged, and an id that names no person gives no chosen person.
- Secrets in code or logs: none found. No logging was added.
- Dependency changes: none. No package file is in the diff.
- Unsafe deserialization or command execution: none found.
