# End to end checks, issue-54

App clock: 2026-12-24 (UTC). Earliest accepted start: 2026-12-17.

- AC1: pass. POST /api/requests, start 2026-12-17: 201.
- AC2: pass. POST /api/requests, start 2026-12-16, end 2027-01-08: 400; not in GET /api/requests or GET /export.csv.
- AC3: pass. Starts 2026-12-23 and 2026-12-24: 201 each.
- AC4: not exercised in the app (its clock cannot be moved). Checked by code and tests.
- AC5: pass. 400 with "Start date must be no earlier than 2026-12-17 (7 days before today)".
- AC6: pass. Urlencoded POST /requests: 400, same message, typed values kept.
- AC7: not exercised for an older row (the app cannot create one). Listing, export, calendar (review-e2e-1.png) and approval work for current rows. Checked by code and test.
- AC8: not an app behaviour. Checked by reading the tests.
- AC9: documentation. The message in README.md and docs/api.md matches the app's response.
