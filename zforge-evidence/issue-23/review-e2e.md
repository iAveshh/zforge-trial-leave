# End to end, issue-23

Requests created with POST /api/requests (201), one approved and one declined with POST /api/requests/<id>/decision (200). Then GET / with `Cookie: act_as=6` and a screenshot of `/`.

1. Pass. Pending, approved and declined each show their word in a label with the matching class (`review-e2e-1.png`).
2. Pass. The served CSS gives the four labels different text and background colours. Three are visible in `review-e2e-1.png`; the unknown one was read from the CSS.
3. Pass. Judged from the served colours and the contrast test, which passed in the trusted run.
4. Not exercised on the app, which cannot store an unknown status. Checked from the code and the passing tests.
5. Pass. The manager sees Approve and Decline after the label in the same cell (GET / response).

The 375 pixel width was not rendered; it was judged from the CSS.
