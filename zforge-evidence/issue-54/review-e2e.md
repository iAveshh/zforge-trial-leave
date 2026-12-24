# End to end checks, issue-54

App at http://127.0.0.1:3000, its date 2026-12-24, so the earliest accepted start is 2026-12-17.

1. Pass. POST /api/requests, start 2026-12-17: 201.
2. Pass. POST /api/requests, start 2026-12-16, end 2027-01-08: 400; GET /api/requests shows nothing stored for it.
3. Pass. POST /api/requests, start 2026-12-23 and 2026-12-24: 201 each.
4. Not exercised end to end (the app clock cannot be moved). Checked in the code and in test/rules.test.ts.
5. Pass. 400 with `{"error":"Start date must be no earlier than 2026-12-17 (7 days before today)"}`.
6. Pass. Urlencoded POST /requests: 400, same message, typed dates and note kept.
7. Partly exercised: list, GET /export.csv, the December calendar (review-e2e-1.png) and a manager's approval work for stored requests. A request older than the limit cannot be created through the app; that case is covered by the test in test/app.test.ts.
8. Not an app behaviour: checked by reading the tests.
9. Not an app behaviour: checked by reading README.md and docs/api.md.

The new request form renders as before (review-e2e-2.png).
