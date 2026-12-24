# End to end checks, issue-35

Data created through the API: pending holiday and half-day sick (person 1), pending request across New Year (person 2), declined (3), cancelled (4), approved sick (5).

- AC1 pass: report for 2027, one row per person with per-type days and total (review-e2e-1.png)
- AC2 pass: zeros for declined-only, cancelled-only, no requests and other years (review-e2e-1.png, review-e2e-2.png)
- AC3 pass: pending and approved counted, the others not, page says so (review-e2e-1.png)
- AC4 pass: 25 to 31 January 2027 counts 4 (review-e2e-1.png)
- AC5 pass: 4 days in 2026, 2 in 2027 (review-e2e-2.png, review-e2e-1.png)
- AC6 pass: half day adds 0.5 (review-e2e-1.png)
- AC7 pass: GET /report shows 2026; the time-zone case rests on the passing test
- AC8 pass: empty, 27, 20270, 2027-01, zzqq give 400; abcd shows the error page (review-e2e-3.png); 0000 and 9999 work (review-e2e-8.png, review-e2e-9.png)
- AC9 pass: header link on all pages tried (review-e2e-1.png, review-e2e-3.png to review-e2e-7.png)
- AC10 pass: POST and DELETE 405 with Allow: GET, HEAD 404; OPTIONS rests on the passing test
- AC11 pass: README row read (not an app behaviour)
- AC12 pass: id order and links seen; escaping rests on the passing test, as no person can be added through the app
- AC13 pass: 400 HTML page links to /report and does not contain the typed value

Not tried: a query with two parameters and a 375 pixel wide page (the review tools cannot). The first-value rule is covered by the test "lets the first year decide"; the report table uses the shared narrow-screen table CSS.
