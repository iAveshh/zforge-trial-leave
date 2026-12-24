# Review: issue-85

Reviewed `git diff origin/main...HEAD` for `src/web/html.ts`, `src/web/views.ts` and `test/app.test.ts`, with `/code-review low` (no findings returned) and a manual read against the spec and plan. `/simplify` was not run.

## Spec compliance
- The list table has `class="requests"`; the person page table is unchanged.
- All new rules are inside the 30rem media block and scoped to `.requests`, so wider screens get no new styling.
- Labels match the headings in column order. Only Team, Status and Asked on headings are hidden, so the three sort links stay.
- No rule clips or truncates text; the `.date` rule is unchanged.

## Correctness and quality
- Selector specificity is sufficient to override the existing `th, td` and `th:first-child::after` rules.
- Tests cover markup and CSS rules; existing "no table" assertions were updated so they cannot pass for the wrong reason.
- No dead code or unrelated changes seen.

## Findings
No defects found, nothing changed in this run.

## Open (not defects)
- Layout at 360 and 900 pixels was not viewed in a browser. A person should look.
- Some screen readers may not announce a table laid out as blocks (accepted risk in the spec).
