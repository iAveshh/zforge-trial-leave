# End to end checks: issue-12

Setup: `GET /` (200, empty list), then `POST /api/requests` for person 4 (201, `createdAt` 2026-12-24T00:57:19Z).

1. Column `Asked on`: pass. `GET /` shows it as the last header. `review-e2e-1.png`.
2. UTC creation date with no time: pass. The row shows `2026-12-24`, matching `createdAt`. `review-e2e-1.png`.
3. Fits 375 px with nothing clipped: pass, from the served CSS and the test only. The screenshot is desktop width, so the 375 px layout was not measured.
4. Dates on one line and seeded names unbroken at 375 px: pass, from the served CSS only, not measured.

A person should still look at the list page at 375 px.
