# End to end, issue-18

App at http://127.0.0.1:3000, server date 2026-12-24, so the latest allowed start is 2028-12-23.

1. Pass. `POST /api/requests` with start 2028-12-24 (731 days): 400, message names 730 days and 2028-12-23. The fixed-today unit case is covered by `test/rules.test.ts`.
2. Pass. `POST /api/requests` with start 2028-12-23, end 2028-12-27: 201, 3 days. Listed on `/` (`review-e2e-2.png`).
3. Pass. API 400 with the message in `error`; `GET /api/requests` then returned `[]`.
4. Pass. `POST /requests` (urlencoded) with 2028-12-24 to 2028-12-27: 400, the message and both typed dates in the form; nothing stored. The empty form page is in `review-e2e-1.png`.
5. Not exercisable against the app (the server clock cannot be set). Checked by the unit test at 00:00:00Z and 23:59:59Z.
6. Pass. Start 2207-01-04, end 2027-01-08: 400 with the limit message.
7. Not an app behaviour. Checked by reading the tests.
8. Not an app behaviour. Checked in `README.md:51`.
9. Not exercisable against the app. Checked by `test/store.test.ts`.

Passed against the app: 5 (criteria 1, 2, 3, 4, 6). Failed: 0.
