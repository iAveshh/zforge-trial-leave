# Review of issue-14

Reviewed `git diff origin/main...HEAD`.

## Spec compliance

- AC1: route returns the list's object; `returns one request as it is in the list`. Met.
- AC2: 404 names the id as sent, also for a 21-digit id. Met.
- AC3: 400 for `abc`, `0`, `-1`, `1.5`, `01`. Met.
- AC4: list and add routes unchanged; existing tests pass. Met.
- AC5: neighbouring paths still answer plain-text `Not found`. Met.
- AC6: README row added (read in the diff). Met.
- AC7: query string ignored, covered in the 200, 404 and 400 tests. Met.

## Findings

- `/code-review` (medium): no correctness bugs. One nit: the draft `pr.md` still said "not built yet". Resolved by rewriting `pr.md` in this stage.
- `/simplify` (reuse, simplification, efficiency, altitude): nothing to change; no code edits.

## Test run

The workflow's `npm test && npm run build` exited 0: 116 tests passed (`test-output.txt`).

## Open

None.
