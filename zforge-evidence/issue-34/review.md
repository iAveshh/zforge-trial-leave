# Review of issue-34

Scope: `git diff origin/main...HEAD` against spec.md. Tests (139) and build passed after the last change.

## Spec compliance

All 12 acceptance criteria are covered by the code and by tests, except that criterion 12 (375 pixel wide screen) is judged from the CSS and the table markup only: no browser check was done.

## Correctness (`/code-review low`)

No findings.

## Quality (`/simplify`, four cleanup checks)

Fixed:
- The default type `holiday` was written in both `src/leave/rules.ts` and `src/web/views.ts`. It is now `DEFAULT_LEAVE_TYPE` (commit 25a9cdd).

Not changed (optional, open):
- `test/docs.test.ts` also checks the example migration file name in the README, so a later migration or a reworded example can break it.
- One API test for the default type in `test/app.test.ts` overlaps other tests.
- The error message lists the types by hand. Kept, because `docs/api.md` quotes the exact wording.
- The type options and the people picker build `<option>` lists in a similar way. Two uses do not justify a helper.

No efficiency findings.
