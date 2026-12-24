# Review: issue-15, filter the list page by person

Diff reviewed: `origin/main...HEAD` (README.md, src/web/app.ts, src/web/views.ts, test/app.test.ts).

## Spec compliance
All ten acceptance criteria of spec.md are implemented and have tests in test/app.test.ts. In this verify run `npm test` passed (122 of 122) and `npm run build` exited 0.

## Correctness (/code-review medium)
No findings. It did not run tests; they were run separately, as above. The one intended behaviour change is that a bad personId on `GET /` now answers 400 or 404 instead of being ignored.

## Quality (inline pass)
- Open, not fixed: `filterForm` (src/web/views.ts) and `page` (src/web/html.ts) each map people to option tags. The labels differ (name only, name with role) and sharing a helper would change html.ts, outside the planned files. Minor.
- No dead code, no unrelated changes, no dependency changes.

## Earlier AI review
ai-review.json (round 1) records no findings, all ten criteria met, and 10 end-to-end checks passed, 0 failed.
