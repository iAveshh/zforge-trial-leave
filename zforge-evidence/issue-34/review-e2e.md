# End to end, issue-34

The app zforge started at http://127.0.0.1:3000 began with no requests; app.log shows migrations 001 and 002 applied.

1. AC1 pass: not reproducible on the running app (new database). Checked from the migration and the trusted test run (test/migrate.test.ts, in test-output.txt).
2. AC2 pass: POST with sick, other, holiday answered 201; GET /api/requests returned the same types.
3. AC3 pass: POST without type answered 201 with holiday.
4. AC4 pass: null, "", "Sick", 7 answered 400 with the type error; the list stayed empty.
5. AC5 pass: GET /requests/new; review-e2e-2.png.
6. AC6 pass: form posts with type=sick and with no type answered 303 and stored sick and holiday.
7. AC7 pass: form post with type=vacation answered 400, dates kept, nothing stored.
8. AC8 pass: form post with a date error and type=other kept other selected.
9. AC9 pass: review-e2e-1.png.
10. AC10 pass: read from docs/api.md and README.md (no app route serves them).
11. AC11 pass: bad type with bad date gave the date error; bad type with personId 99 gave the type error.
12. AC12 pass: judged from the CSS and table markup; screenshots are desktop width, so no 375 pixel browser check.
