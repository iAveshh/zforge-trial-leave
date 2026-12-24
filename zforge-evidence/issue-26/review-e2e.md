# End to end, issue-26

App at http://127.0.0.1:3000, clock 2026-12-24. Requests were added for person 2 through the API: holiday 28 Dec 2026 to 5 Jan 2027 (pending), half day 22 Dec (approved), sick 18 Dec, other 21 Dec, holiday 23 Dec (declined), holiday 24 Dec (cancelled), holiday 1-3 Mar 2027 (pending).

1. Pass. Allowance 25, asked 4.5 in 2026, left 20.5 (review-e2e-1.png).
2. Pass. The explanation line is shown (review-e2e-1.png).
3. Pass. Pending and approved holiday are counted (review-e2e-1.png).
4. Pass. Sick and other leave did not change the figures (review-e2e-1.png).
5. Pass. Declined and cancelled requests are not counted (review-e2e-1.png).
6. Pass. The request across the year end counts 4 days in 2026 (review-e2e-1.png). The case that starts in the previous year was checked by its test only.
7. Pass. The March 2027 request did not change the 2026 figures (review-e2e-2.png).
8. Pass. The half day counts 0.5 (review-e2e-1.png).
9. Pass. No requests: asked 0, left 25 (review-e2e-3.png).
10. Pass. No mark for zero-or-more values in the app (review-e2e-3.png). A negative value could not be produced there; it was checked by the tests and views.ts.
11. Pass. The app shows 2026. The change of year was checked by its test only.
12. Pass. GET /report?year=2026 shows holiday 4.5 for Ben Okafor, the same as the person page.
13. Not an app check. Checked in README.md and test/docs.test.ts.
