# Review: issue-15, filter the list page by person

Diff reviewed: `origin/main...HEAD` (README.md, src/web/app.ts, src/web/views.ts, test/app.test.ts, evidence files).

## Spec compliance
All ten acceptance criteria of spec.md are implemented and have tests in test/app.test.ts. The workflow's test output shows `npm test` (122 passed) and `npm run build`, both exit 0.

## Correctness (/code-review medium)
No findings. Empty, repeated, space-padded and very long personId values are handled. Names and messages added by the change are HTML-escaped. The one intended behaviour change is that a bad personId on `GET /` now answers 400 or 404 instead of being ignored.

## Quality (simplify pass, done inline rather than with four agents because the diff is small)
- Open, not fixed: `filterForm` (src/web/views.ts) and `page` (src/web/html.ts) each map people to option tags. The labels differ (name only, name with role) and sharing a helper would change html.ts, outside the planned files. Minor.
- No dead code, no unrelated changes, no dependency changes.

## Other
- The evidence pr.md still described the planned state; it is rewritten in this stage.
