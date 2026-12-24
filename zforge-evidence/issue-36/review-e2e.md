# End to end, issue-36

The app at http://127.0.0.1:3000 was exercised with `review http` and `review screenshot`.

1. Header row: pass. `GET /export.csv` answered 200 with `Name,First day,Last day,Days,Type,Status`.
2. Type values: pass. Three requests added with `POST /api/requests` (201 each) exported as `holiday`, `sick` and `other`.
3. Other columns: pass. Name, dates, days (5, 2, 0.5) and status matched the created requests, in the same relative order.
4. No matching requests: pass. Header only on the empty database and for `?from=2028-01-01`.
5. README: pass. Checked by reading README.md:77 (not an app check).

`review-e2e-1.png`: the requests page shows the same three types as the export.
