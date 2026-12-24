# Review of issue-14

Reviewed `git diff origin/main...HEAD`, again after `main` was merged into the branch.

## Spec compliance

- AC1: route returns the list's object; `returns one request as it is in the list`. Met.
- AC2: 404 names the id as sent, also for a 21-digit id. Met.
- AC3: 400 for `abc`, `0`, `-1`, `1.5`, `01`. Met.
- AC4: list and add routes unchanged; existing tests pass. Met.
- AC5: neighbouring paths still answer plain-text `Not found`. Met.
- AC6: README row added (read in the diff). Met.
- AC7: query string ignored, covered in the 200, 404 and 400 tests. Met.

## Findings

- Found after the merge: `main` added `docs/api.md`, the reference for the JSON routes, which lacked the new route and said every 404 is plain text. Resolved in commit b7cfd1c (docs only).
- Earlier verify run: `/code-review` (medium) found no correctness bugs, and its one nit (a stale `pr.md`) was resolved. `/simplify` found nothing to change. Neither was run again: `src/` and `test/` have not changed since.

## Test run

`npm test` (116 tests passed) and `npm run build` (passed) were run in this stage before commit b7cfd1c.

## Open

None.
