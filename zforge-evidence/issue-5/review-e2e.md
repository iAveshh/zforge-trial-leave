# End to end: issue-5

Run against http://127.0.0.1:3000 with `review http` and `review screenshot`. The database was empty at the start.

1. AC1 pass: API morning and afternoon answered 201 with days 0.5.
2. AC2 pass: the form has the labelled field; morning and afternoon POSTs answered 303 and were stored (review-e2e-2.png).
3. AC3 pass: no dayPart, null and "Whole day" were stored as whole days with dayPart null.
4. AC4 pass: API and form refused different days with 400 and the message; nothing stored.
5. AC5 pass: API refused "evening" and ""; form refused "evening" and accepted the empty value.
6. AC6 pass: weekend half days refused by API (Saturday) and form (Sunday).
7. AC7 pass: list page shows the part and 0.5 (review-e2e-1.png).
8. AC8 not exercised on the running app (it cannot be given an old database); checked by test/migrate.test.ts, which passed in zforge's test run.
9. AC9 pass: refused forms kept the chosen part selected.

Not tried: a 375 pixel wide page.
