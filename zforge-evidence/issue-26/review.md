# Review: issue-26

Diff reviewed: `origin/main...HEAD` (src, test, README).

## Spec compliance

| Criterion | Evidence |
| --- | --- |
| 1, 9 | `test/person-page.test.ts`: whole allowance as left without requests |
| 2 | "says what counts" |
| 3 | "counts pending and approved holiday" |
| 4 | "counts neither sick nor other leave" |
| 5 | "counts neither declined nor cancelled requests" |
| 6 | "counts only the days of this year ..." (both year ends) |
| 7 | "leaves out a request with no day in this year" |
| 8 | "counts half a day as 0.5" |
| 10 | "marks days left below zero ...", "marks half a day over", "does not mark exactly zero" |
| 11 | "takes the year of the app's clock in UTC" |
| 12 | `app.ts` calls `leaveReport`; `src/leave/report.ts` is not changed; report tests pass |
| 13 | `test/docs.test.ts`: figures of the person page in the README |

## Findings

- `/code-review medium`: no findings.
- `/simplify` (reuse, simplification, efficiency, altitude):
  - The "current UTC year" expression was repeated in `GET /report` and the person page. Fixed: `yearUtc` in `src/web/app.ts` (commit c9e38f7). `npm test` (904 passed) and `npm run build` passed after the change.
  - The clock test sets `process.env.TZ` by hand instead of `vi.stubEnv`. Not changed: neighbouring page tests use the same pattern. Style only.
  - Efficiency and altitude: no findings.

## Open

None.
