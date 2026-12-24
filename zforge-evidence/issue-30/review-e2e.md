# End to end checks, issue-30

1. PASS: with no requests, `GET /` answered 200; main holds "No leave requests yet." and no table. Evidence: `review-e2e-1.png`.
2. PASS: the same page's main content links to `/requests/new` ("Add a new request"); `GET /requests/new` answered 200 with the form. Evidence: `review-e2e-1.png`.
3. PASS: after `POST /api/requests` (201), `GET /` answered 200 with the table in main and neither the sentence nor the link there. Evidence: `review-e2e-2.png`.
