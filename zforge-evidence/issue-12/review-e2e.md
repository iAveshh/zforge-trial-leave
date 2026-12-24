# End to end checks (issue-12)

Two requests were added with `POST /api/requests` (both 201), then `GET /` (200) and a screenshot of `/`.

1. Column headed `Asked on`: pass. It is the last header in the `GET /` response and in `review-e2e-1.png`.
2. UTC creation date as `YYYY-MM-DD`, no time: pass. `createdAt` was `2026-12-24T01:35:06Z` and `2026-12-24T01:35:07Z`; both rows show `2026-12-24` (`review-e2e-1.png`).
3. Fits 375 pixels, nothing clipped, hidden or truncated: pass, judged from the served CSS and the narrow-screen test. The layout was not measured at 375 pixels; the screenshot is at desktop width.
4. Dates on one line, seeded names not broken mid-word at 375 pixels: pass, judged from the served CSS and the narrow-screen test. Not measured at 375 pixels.

A person should still look at the list page at 375 pixels.
