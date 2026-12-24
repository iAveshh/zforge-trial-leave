# Review: issue-23

Reviewed `git diff main...HEAD` (src/web/views.ts, src/web/html.ts, test/app.test.ts) against spec.md and plan.md.
Tools: /code-review (medium) and /simplify (reuse, simplification, efficiency, altitude), plus a manual check.

## Spec compliance
- AC1 met: statusLabel gives pending, approved and declined their own class.
- AC2 met: four different text and background colours, asserted by test.
- AC3 met: contrast computed by test from the served styles, at least 4.5 to 1 for all four.
- AC4 met: any other value gets status-unknown; the word is escaped; the class comes from a fixed list.
- AC5 met: the form follows the label in the same cell, asserted by test.
- The implementation matches the plan; the person page is unchanged (non-goal). Tests and build exit 0 (544 tests passed).

## Findings
1. Open (nit, not fixed): src/web/html.ts `.status` uses `overflow-wrap: anywhere`, so a short unknown value such as "cancelled" might split mid-word at 375 pixels when other columns are long. Inferred from the CSS, not rendered. The spec asks for this wrapping so that a long stored value cannot widen the table, and the app does not write unknown values.
2. Not changed (altitude, minor): the known statuses are listed in the view and repeated in the CSS; the domain has no status type. A new status without a colour would show in the neutral label. A domain type is outside this change.
3. Reuse, simplification, efficiency: nothing to change.

## Not verified
- The page was not rendered in a browser; the 375 pixel width was judged from the CSS.
