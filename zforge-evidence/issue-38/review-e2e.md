# End to end checks (issue-38)

The browser checks did not run: the browser is not installed in this run, so there are no screenshots. The layout on a narrow page was judged from the CSS only (`.date { white-space: nowrap; }`).

- AC1 pass: POST /api/requests (201), then GET / showed `4 Jan 2027 to 8 Jan 2027`.
- AC2 pass: GET / showed the single day once, without `to`.
- AC3 pass: no ISO date in the visible text of the dates column.
- AC4 pass: each date is a `time.date` element with the stored `datetime`.
- AC5 not exercised over HTTP: covered by test/dates.test.ts in the trusted run (passed).
- AC6 not exercised over HTTP (the app refuses invalid dates): covered by test/dates.test.ts and test/app.test.ts in the trusted run (passed).
- AC7 pass: POST and GET /api/requests gave YYYY-MM-DD, both fields for a single day.
- AC8 pass: POST /requests (400) kept `type="date"` fields with the submitted values.
