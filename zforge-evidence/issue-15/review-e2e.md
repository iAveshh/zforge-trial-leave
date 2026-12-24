# End-to-end checks, issue-15

Setup: added one request for person 1 and one for person 2 with `POST /api/requests` (both 201).

1. pass: `GET /?personId=2` 200, only Ben Okafor's row (review-e2e-1.png).
2. pass: `GET /` and `GET /?personId=` 200, both rows.
3. pass: the list page has the GET form, label, `personId` select with Everybody and six people, and the Show button.
4. pass: person 2 selected in the filter on `/?personId=2`; none selected on `/`.
5. pass: `GET /?personId=99` 404, message, no list.
6. pass: `abc`, `-1`, `0`, `1.5` each 400, message, no list (review-e2e-2.png for `abc`).
7. pass: `GET /?personId=3` says "Carla Mendes has no leave requests." HTML escaping is covered by the unit test.
8. pass: `GET /?personId=2` with `act_as=4` set no cookie; the header kept person 4.
9. pass: `GET /?other=1` listed everybody. A repeated `personId` could not be sent (`&` is refused); it rests on the unit test and `src/web/app.ts:54`.
10. pass: 400 and 404 pages have `role="alert"` and the filter form; the 400 message is fixed text.

Not checked: layout at 375 pixels width.
