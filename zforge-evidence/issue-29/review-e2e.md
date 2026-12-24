# End to end, issue-29 (app at http://127.0.0.1:3000, API requests; no screenshots)

1. PASS: GET /api/nothing, /api/, /api/requests/1, /api/nothing?x=1 gave 404, `application/json; charset=utf-8`, `{"error":"Not found"}`.
2. PASS: POST, PUT, DELETE /api/nothing gave the same answer. HEAD /api/nothing gave 404, the JSON content type and no body.
3. PASS: DELETE /api/requests gave the same JSON 404.
4. PASS: GET /nothing, /api, /apix, /API/x and POST / gave 404, `text/plain; charset=utf-8`, `Not found`. `//api/x` was not sent (the tool refuses that path); test/app.test.ts covers it.
5. PASS: GET /api/people 200, POST /api/requests 201, GET /api/requests 200, ?personId=1 200, ?personId=abc 400, GET /health 200. The trusted test output shows 119 of 119 passed.
