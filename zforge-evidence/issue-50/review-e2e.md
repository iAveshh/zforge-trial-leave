# End to end, issue-50, round 2

1. Sort links keep `personId`: pass. POST /api/requests for person 2 (201), then GET /?personId=2 (200): all three links carry personId=2.
2. List filter form keeps the order: pass. GET /?sort=name and /?sort=days have the hidden field; /?sort=start and /?personId=2 have none.
3. 400 error page keeps the order: pass. GET /?personId=abc gives 400 live. The query with a sort order has two parameters and cannot be sent here; judged from test/app.test.ts:659.
4. 404 error page keeps the order: pass. GET /?personId=99 gives 404 live (review-e2e-1.png). With a sort order: judged from test/app.test.ts:659.
5. No `sort` field on error pages for start or absent: pass. Live pages with no sort have no field; `sort=start` judged from test/app.test.ts:663.
6. Unknown sort order: pass. GET /?sort=status gives 400 `Unknown sort order`.
