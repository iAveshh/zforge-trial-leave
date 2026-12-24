# Review: issue-50

Reviewed: `git diff origin/main...HEAD` over `src` and `test`, against spec.md. Tool: `/code-review low` (no findings returned) and a manual read. `/simplify` was not run; the diff is a few lines and was checked for cleanups by hand.

## Spec compliance

All six acceptance criteria are met and each has a test in `test/app.test.ts`.

## Correctness

- `sort` is checked with `isSortKey` before both `filterErrorPage` calls.
- `filterErrorPage` has two callers and both pass `sort`.
- Status codes, messages, sort links and page links are unchanged.

## Findings

1. Minor, fixed: after this change both callers of `filterForm` pass a sort order, so its default `'start'` was unused. Removed in commit e286655; `npm test` (547 passed) and `npm run build` passed, and the commit is pushed.

## Open

- No code findings are open.
- From the spec, for the approver: the sort links already kept the person before this change. If the reporter lost it somewhere else (the "act as" picker, or after answering a request), this change does not cover that.
