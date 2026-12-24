# Review of issue-46

Reviewed again after main was merged into the branch (holidays, today marker, skip link), against `spec.md` and `plan.md`: the source and test diff against the base, and how the merged styles and markup behave with the print rules.

Method: manual review. The code-review and simplify skills were not run in this pass.

Test and build on the merged code: `npm test` passed (17 files, 835 tests) and `npm run build` passed.

## Spec compliance
- AC1, AC2: the print block hides `.months` and, only where `.calendar` exists, the header. Covered by a style-rule test.
- AC3: the grid media query also matches print, so the Monday-first start classes apply on paper. Covered by tests.
- AC4: not verified. The tests check style rules only; no print preview was possible. A rough size estimate from the CSS suggests it fits, which is not a verification. August 2027 has no listed holiday. When today falls in the printed month, its cell has one more line ("Today").
- AC5: the only screen-affecting edit adds `, print` to the grid query, which does not change screen matching. All other new rules are inside `@media print`.
- AC6: the header, width and title rules are scoped with `:has(.calendar)`; other pages and the invalid-month page have no `.calendar`.

Holiday and today borders are borders, not backgrounds, so they print. The holidays list is on the new-request page, not the calendar.

## Findings
- Open (minor): the "Skip to content" link added on main is outside the header. It is clipped out of view unless it has keyboard focus; if a person prints while it is focused, it appears on the sheet. Not fixed: a test on main allows exactly one `.skip` rule, so hiding it on paper means changing that test and its intent.
- No other defects, dead code or unrelated changes.

## Known limits (accepted in the spec and plan)
- A browser without `:has` prints the header and keeps the 40rem width cap and normal spacing, so a busy six-week month could spill onto a second sheet.
- Many people away on one day, or very long names, can push the month onto a second sheet. The PR decision was to keep this as is.
