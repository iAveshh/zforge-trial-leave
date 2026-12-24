# Review of issue-54

Reviewed `git diff origin/main...HEAD` for README.md, docs/api.md, src/leave/rules.ts and the five changed test files. `/code-review` and `/simplify` were not run; the diff was read by hand.

## Test evidence
`test-output.txt` and `test-result.json`: `npm test && npm run build` exit 0, 12 test files and 543 tests passed.

## Spec compliance
- AC1 to AC7: each has a test in the diff (see pr.md). AC7 covers list, page, CSV export, calendar and a decision for an older stored request.
- AC8: searched `test/` for store creation, request adds, spawned processes and clock use. Tests that add requests use an injected, faked or preloaded clock within the limit. `createApp` in `test/app.test.ts` uses the real clock by default, but no assertion on the new behaviour depends on it. The log timing test reads the real clock on both sides of the comparison. Checked by reading; the suite was not run with a changed system date.
- AC9: README.md and docs/api.md state the rule, the message and its place in the error order.

## Correctness and quality
- The check compares `YYYY-MM-DD` strings after both dates are validated, from the UTC date, so the time of day has no effect.
- `addRequest` is the only caller of `checkRequest`, so stored requests are not re-checked.
- The new lines repeat the date arithmetic of the latest-start check. Two uses; no helper added.
- No unrelated changes and no dead code found.

## Findings
None that need a change.

## Note for the approver
The ticket says both "a start of up to 7 days ago is still accepted" and "a request that starts before today (UTC) is refused". The approved spec resolves this as: refused only when more than 7 days before today. The build follows the spec.
