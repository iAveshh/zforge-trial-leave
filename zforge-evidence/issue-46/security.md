# Security review of issue-46

Scan performed: manual review of the source and test diff against the base (`src/web/html.ts`, `test/calendar-page.test.ts`), repeated after main was merged in. The security-review skill and automated scanners were not run. Code that came from main is not part of this diff and was not reviewed here.

| Item | Examined | Result |
|---|---|---|
| Injection | The change is fixed CSS inside the `STYLES` constant; no request or stored data is interpolated into it. Names and holiday names on the calendar are still escaped. | No issue |
| Authorization and authentication | No route, handler or identity code changed by this diff. Hiding the "Acting as" form applies to paper only and is not an access control. | No issue |
| Secrets in code or logs | No secrets, tokens, environment values or logging added. | No issue |
| Dependencies | The diff holds no package or lock file. | No change |
| Unsafe deserialization or command execution | None added. The tests use a regular expression on the app's own page. | No issue |
| Information disclosure on paper | The printout lists the names of people away, with any half-day note, as the screen does; it removes the person picker with its list of people and roles. | No new exposure |
