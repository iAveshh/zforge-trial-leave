# Review: issue-47

Diff reviewed against the base branch: `src/web/app.ts`, `test/app.test.ts`, `README.md`, `docs/api.md`.

## Spec compliance

All eight acceptance criteria are met; `pr.md` names the test or check for each.

## Correctness (/code-review, medium)

No bugs or CLAUDE.md violations found.

## Cleanup (/simplify, four reviews)

Fixed, in commit 6b0c967 (tests and build passed before the commit):

- Four path patterns were written twice, in the router and in `KNOWN_PATHS`. They are now named constants used by both.
- One test block repeated five cases already covered by the per-path table test. It was removed.

Not changed:

- `filter().map().join()` could be `find`, as no two shapes overlap today. Kept: the spec says a path matching two shapes lists the methods of both.
- `wrongMethod` is branched on three times. Minor style point, left as it is.
- Efficiency and depth: no findings.

## Open

No open findings. Known limit, accepted in the spec: a new route needs its own entry in `KNOWN_PATHS`; the tests cover today's routes only.
