# End to end: issue-14

Against the running app, after one `POST /api/requests` (201, id 1).

1. pass: `GET /api/requests/1` 200, equal to the item in `GET /api/requests`. Screenshot `review-e2e-1.png`.
2. pass: `/99` and `/123456789012345678901` 404, the message names the id as sent.
3. pass: `abc`, `0`, `-1`, `1.5`, `01` each 400 with a JSON message.
4. pass: list 200, `?personId=2` 200, `?personId=abc` 400, `POST` 201.
5. pass: `GET /api/requests/`, `GET /api/requests/1/x`, `DELETE /api/requests/1` each 404 `Not found` as text.
6. pass: `README.md` line 48 lists the route (read from the file).
7. pass: `?x=1` gave the same answers for ids 1, 99 and abc.
