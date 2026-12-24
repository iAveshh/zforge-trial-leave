# End to end, issue-85

Data: three requests posted to the running app (a week with a note, a half day, a whole week), viewed acting as the manager.

The review tools cannot set a 360 pixel viewport. Criteria 1 to 3 are judged from the served markup and CSS, not from a rendered phone layout.

1. Page no wider than 360px: pass (from CSS). GET / 200.
2. Each value labelled, with note and buttons: pass (markup and CSS). GET / 200.
3. No clipped text, dates on one line: pass (from CSS). GET / 200.
4. Order by name, dates, days: pass. GET /?sort=name and /?sort=days 200; the default order is by dates.
5. Unchanged at 900px: pass (CSS; screenshot at 1280px, review-e2e-1.png).
6. Person page unchanged: pass. GET /people/2 200, review-e2e-2.png.
