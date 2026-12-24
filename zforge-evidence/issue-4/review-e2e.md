# End to end, issue-4

Requests added with POST /api/requests (three, all 201). Names cannot be added through the app, and a query with two parameters cannot be sent with the review tools.

1. pass: GET /export.csv answered 200, `text/csv; charset=utf-8`, attachment `leave.csv`.
2. pass: BOM, header row and three rows in order of first day then id. CRLF judged from `src/web/csv.ts` and the app test.
3. pass: header row only on the empty app and with `?to=2027-01-03`.
4. pass (from tests): two parameters not sent; store test "lists the requests that have a day in the period".
5. pass: `from=2027-01-08`, `from=2027-01-09`, `to=2027-01-04`, `to=2027-01-03` each kept the expected rows.
6. pass: `from=`, `from=2027-02-30`, `to=tomorrow` answered 400 naming the parameter.
7. pass (from tests): two parameters not sent; rules and app tests.
8. pass (from tests): `test/csv.test.ts`, names cannot be added to the app.
9. pass (from tests): `test/csv.test.ts`, names cannot be added to the app.
10. pass: link present with no requests (`review-e2e-1.png`) and with requests (GET /).
