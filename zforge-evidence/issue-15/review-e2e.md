# End to end checks, issue-15

Setup: added one request for person 1 and one for person 2 with `POST /api/requests` (both 201).

1. pass: `GET /?personId=2` 200, only Ben Okafor's row (review-e2e-1.png).
2. pass: `GET /` and `GET /?personId=` 200, both rows.
3. pass: the GET form to `/`, its label, the `personId` select with Everybody and all six people, and the Show button are on the page (review-e2e-1.png).
4. pass: only person 2 selected when filtering; nothing selected on `GET /`.
5. pass: `GET /?personId=99` 404, message, no table.
6. pass: `abc`, `-1`, `0`, `1.5` each 400, message, no table (review-e2e-2.png).
7. pass: `GET /?personId=3` says "Carla Mendes has no leave requests." HTML escaping of a name was judged from the passing test.
8. pass: `GET /?personId=3` with `Cookie: act_as=4`: no `set-cookie`, header keeps person 4.
9. pass: `GET /?other=1` 200, everybody. A repeated `personId` cannot be sent with the review tools; judged from the passing test.
10. pass: the 400 and 404 pages show `role="alert"` and keep the form; the 400 message is fixed text (review-e2e-2.png).

The 375 pixel width was not tried; the filter form uses `form.picker`, which has `flex-wrap: wrap`.
