# End to end checks (issue-30)

1. PASS: `GET /` with no requests answered 200; the main content holds "No leave requests yet." and no table. Evidence: review-e2e-1.png.
2. PASS: the same response has a link to `/requests/new` ("Add a new request") in the main content. Evidence: review-e2e-1.png.
3. PASS: after `POST /api/requests` (201), `GET /` answered 200 with the table and neither the sentence nor the link in the main content. Evidence: review-e2e-2.png.
