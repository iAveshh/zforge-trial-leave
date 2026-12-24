# End to end, issue-5 (app at http://127.0.0.1:3000)

| AC | Result | What was exercised | Evidence |
|---|---|---|---|
| 1 | pass | API half day, morning and afternoon: 201, days 0.5 | responses, ids 1 and 2 |
| 2 | pass | Labelled select on the form; form posts with morning and afternoon: 303, stored | review-e2e-2.png, ids 5 and 6 |
| 3 | pass | No dayPart, null, and form "Whole day": stored with dayPart null | ids 3, 4, 7 |
| 4 | pass | Different first and last day, API and form: 400, nothing stored | responses, GET /api/requests |
| 5 | pass | 'evening' and '' on API, 'evening' on form: 400; empty form value is a whole day | responses |
| 6 | pass | Saturday (API) and Sunday (form): 400 no working day | responses |
| 7 | pass | List shows part and 0.5 | review-e2e-1.png, GET / |
| 8 | not run end to end | The app starts on an empty database; checked by test/migrate.test.ts in zforge's test run | test-output.txt |
| 9 | pass | Refused forms keep the chosen part and dates | responses |

The app log shows both migrations applied and no errors.
