# End to end, issue-29 (round 2)

1. Pass. GET `/api/nothing`, `/api/`, `/api/requests/1`, `/api/nothing?x=1`: 404, `application/json; charset=utf-8`, `{"error":"Not found"}`.
2. Pass. POST, PUT, DELETE `/api/nothing`: the same answer. HEAD: 404, JSON content type, no body.
3. Pass. DELETE `/api/requests`: the same JSON 404.
4. Pass. GET `/nothing`, `/api`, `/apix`, `/API/x` and POST `/`: 404, `text/plain; charset=utf-8`, `Not found`. `//api/x` was not sent; its test covers it.
5. Pass. GET `/api/people` 200, POST `/api/requests` 201, GET `?personId=1` 200, `?personId=abc` 400, GET `/health` 200. The list page shows the added request (`review-e2e-1.png`).
