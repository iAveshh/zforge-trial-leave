# End to end, issue-42

The app's clock was 2026-12-24 (UTC).

1. Pass. `GET /calendar` and `GET /calendar?month=2026-12` show `Today` on Thu 24. Screenshot `review-e2e-1.png`.
2. Pass. `review-e2e-1.png` shows the blue border on Thu 24 in the seven-column grid. The narrow screen was not rendered; it was judged from the CSS and the border test.
3. Pass. No other day of December 2026 has the class or the word.
4. Pass. `GET /calendar?month=2025-12` and `GET /calendar?month=2027-12` mark nothing.
5. Pass. The live page marks the UTC date. The 23:30Z case cannot be set on the running app; it was checked from the code and the trusted test run.
6. Pass. Today is not a weekend on the running app; this was checked from the code, the CSS and the trusted test run.
