# Security review (issue-44)

Scan performed: manual reading of the diff and its callers. The `/security-review` skill was not permitted in this run, and no automated scanner or dependency audit was run.

Examined: `src/leave/calendar.ts`, the test files, `README.md`, the calendar route in `src/web/app.ts` and the calendar rendering in `src/web/views.ts`.

| Item | Result |
|---|---|
| Injection (HTML) | Each calendar entry is escaped as a whole in `views.ts`; the added words are fixed values of `dayPart`. A page test covers a name holding HTML. No finding. |
| Injection (SQL) | No query added or changed. No finding. |
| Authorization and authentication | No route or access check changed. The calendar shows less than before for declined requests; half-day information was already on the list page. No finding. |
| Secrets in code or logs | None in the diff; no logging added. No finding. |
| Dependency changes | No package file changed. No finding. |
| Unsafe deserialization or command execution | None added. No finding. |
