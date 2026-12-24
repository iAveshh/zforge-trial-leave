# Review of issue-86

Scope: `git diff main...HEAD` without the evidence folder. `/code-review medium` was run. The `/simplify` pass was done by one agent, without its parallel subagents, and changed nothing.

## Spec compliance
Each criterion has a test, and `npm test` (557 passed) and `npm run build` passed after the last code commit.
- 1, 2: `test/store.test.ts` "accepts the other half of a day after the %s".
- 3: "refuses a second request for the %s".
- 4: "refuses the %s of %s inside a week of whole days", "refuses the %s of a day requested whole".
- 5: "refuses whole days over a %s request (%s to %s)".
- 6: "refuses %j when both halves are stored".
- 7: the existing overlap tests, "accepts either half after a declined %s", "treats an approved half like a pending one".
- 8: `test/app.test.ts` form and API tests for the other half and the same half.
- 9: `test/docs.test.ts`.

## Findings
1. Fixed (bfb01f1). The Approve and Decline buttons of a morning and an afternoon had the same accessible name, so a screen reader user could not tell them apart. The name now ends with the half (`src/web/views.ts`), with a test in `test/app.test.ts` that failed before the fix. No visible text changes.
2. Open. The CSV export has no day-part column, so two halves look like identical rows. The missing column was there before this change, and the spec excludes export layout changes. Suggested follow-up.
3. Open (minor). Halves of one date are listed in the order they were entered, so the afternoon can be above the morning. The spec excludes list layout changes.

The new query condition was checked: parameters are bound in order, `dayPart` is `null` for whole days, and the exception is in the `WHERE` clause, so the other half cannot hide a conflict.
