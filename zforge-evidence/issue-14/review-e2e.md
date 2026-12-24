# End to end (issue-14)

Run with `review http` against the app zforge started, after one POST /api/requests (201). No screenshots: no page changed.

| AC | Requests | Result |
|---|---|---|
| 1 | GET /api/requests/1 (200) equals the item in GET /api/requests | pass |
| 2 | GET /api/requests/99 and /123456789012345678901: 404 naming the id | pass |
| 3 | GET /api/requests/abc, /0, /-1, /1.5, /01: 400 with a message | pass |
| 4 | GET /api/requests (200), ?personId=1 (200), ?personId=abc (400), POST (201) | pass |
| 5 | GET /api/requests/, GET /api/requests/1/x, DELETE /api/requests/1: 404 `Not found` | pass |
| 6 | README.md:48 read (file check, not a request) | pass |
| 7 | GET /api/requests/1?x=1 (200), /99?x=1 (404), /abc?x=1 (400) | pass |
