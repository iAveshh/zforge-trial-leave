# End to end, issue-36, round 2

Run against http://127.0.0.1:3000 with `review http`. No screenshots: no page changed.

1. Header row: pass. `GET /export.csv` answered 200 with `Name,First day,Last day,Days,Type,Status`.
2. Type values: pass. After three `POST /api/requests` (201), the export rows held `holiday`, `sick` and `other`.
3. Other columns: pass. Name, dates, days (5, 2, 0.5) and status matched the POST responses, in the same order.
4. No matching requests: pass. The empty database and `GET /export.csv?from=2028-01-01` both returned only the header.
5. README: pass. Checked by reading the changed paragraph in the diff; it names `Type` and its three values.
