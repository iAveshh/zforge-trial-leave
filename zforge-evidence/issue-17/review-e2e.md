# End to end, issue-17

Requests were sent with `zforge review http` to the running app, on a database that had no leave requests at the start. No screenshots: the change adds no page.

1. Pass: GET /api/people, GET /api/requests, POST /api/requests and GET /health all answer, and each has a section on the page.
2. Pass: the live response fields match the documented ones.
3. Pass: the examples match the live answers (people list 200, POST 201, GET ?personId=1 200, health 200), apart from `createdAt`.
4. Pass: GET ?personId= and ?personId=01 gave 400. POST gave each of the nine 400 messages (empty body, array, string personId, bad start date, missing end date, reversed dates, over 366 days, weekend only, unknown person 999). An oversized body gave 413. ?personId=999 gave 200 `[]`. 500 was not triggered; its text was checked in `src/web/app.ts`.
5. Pass: GET /api/people/, DELETE /api/requests and HEAD /health gave 404 in plain text; 413 was plain text; the 400s were JSON.
6. Pass (file check): README.md links to docs/api.md, which exists.
7. Pass: no difference between the page, the live answers and the source.
8. Pass (file check): only README.md and docs/api.md changed; the trusted `npm test && npm run build` exited 0.
