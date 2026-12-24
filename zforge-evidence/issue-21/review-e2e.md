# End to end, issue-21

- AC1: pass. GET /, GET /requests/new and a rejected POST /requests (400) sent nosniff, DENY and same-origin. GET /calendar?month=bad (400) did too.
- AC2: pass. Same responses: default-src 'none', no script-src, no unsafe-inline or unsafe-eval.
- AC3: pass. One sha256 style-src source; pages styled in review-e2e-1.png to review-e2e-5.png; the hash test passed in zforge's run.
- AC4: pass. form-action 'self', frame-ancestors 'none', base-uri 'none' present.
- AC5: pass. Checked from the diff and the trusted test run (852/852); not an app check.
- AC6: not verified. Screenshots: list empty (review-e2e-1.png), new request (review-e2e-2.png), list with a request (review-e2e-3.png), calendar (review-e2e-4.png), person (review-e2e-5.png) are styled. HTTP posts to /act-as and /requests returned 303 to /. No browser form submit, console or tab icon check was possible.

Also: /favicon.svg and /api/people carried none of the four headers.
