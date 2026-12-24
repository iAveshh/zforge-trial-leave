# Security review: issue-85

Scan performed: manual read of `git diff origin/main...HEAD` and of `src/web/html.ts` and `src/web/views.ts`. The `/security-review` skill was not permitted in this run.

- Injection (XSS, CSS): the added class and CSS label strings are constants; no user input reaches the style block. Escaping of values is unchanged. No issue.
- Authorization and authentication: no route, handler or condition changed; the decision buttons are shown under the same condition. No issue.
- Secrets in code or logs: none added. No issue.
- Dependencies: no change to package manifests or lock file in the diff. No issue.
- Unsafe deserialization or command execution: none added. No issue.
