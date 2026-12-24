# Review of issue-35

Base: origin/main...HEAD.

## Spec compliance, correctness, quality

AC1 to AC13 are each met by the code and covered by a test (the lines per criterion are in pr.md). No unrelated changes. No dead code. `/code-review low` reported no findings. Tests (868) and build pass.

## Findings from /simplify (reuse, simplification, efficiency, altitude)

1. Resolved: the report's default year was built by hand in `src/web/app.ts`; it now uses the existing `todayUtc` helper. Committed as ef83ddb and pushed; `npm test` and `npm run build` passed before the commit.
2. Open (not fixed): `src/leave/report.ts` repeats the rule "whole days use countLeaveDays, a half day is 0.5" from `src/db/store.ts`. A shared helper would mean changing the store, which this change does not otherwise touch. A change to the value of a half day has to be made in both places.

Efficiency and altitude: clean.

## Notes for the reviewer (not defects of this change)

- README.md already has leftovers from an earlier merge (two calendar rows among them); left as they are.
- Public holidays are listed for 2027 only, so other years count holiday weekdays.
