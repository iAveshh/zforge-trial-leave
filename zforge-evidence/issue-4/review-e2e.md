# End to end, issue-4

App at http://127.0.0.1:3000. Two requests were added with `POST /api/requests` (both 201).

1. pass: `GET /export.csv` answered 200, `text/csv; charset=utf-8`, attachment `leave.csv`.
2. pass: header and two rows in first-day order. BOM bytes and CRLF are checked by the app test.
3. pass: header only on the empty app and with `?to=2027-01-03`.
4. pass: judged from the store test. The review tool cannot send a two-parameter query.
5. pass: `?from=2027-01-08`, `?from=2027-01-09`, `?to=2027-01-04` and `?to=2027-01-03` kept the expected rows.
6. pass: `?from=`, `?from=2027-02-30` and `?to=tomorrow` answered 400 naming the parameter.
7. pass: judged from the rules and app tests (two parameters).
8. pass: judged from `test/csv.test.ts`. The app cannot add people.
9. pass: judged from `test/csv.test.ts`. The app cannot add people.
10. pass: the link shows without requests (`review-e2e-1.png`) and with them (`review-e2e-2.png`).
