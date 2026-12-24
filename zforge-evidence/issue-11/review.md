# Review of issue-11

Diff reviewed: `origin/main...HEAD` against the spec, the plan and the recorded decision answers, after `main` was merged into the branch.

## How it was reviewed

- First verify run: `/code-review` (low) with no findings, a `/simplify` pass with nothing to change, and a check of each acceptance criterion against code and tests.
- This run: read the diff again and ran `/code-review` (low), which gave one nit (finding 1 below). `/simplify` was not run again.
- This run: `npm test` passed with 146 tests and `npm run build` passed.
- The AI review's second round recorded every criterion as met, with its end-to-end checks passing.

## Spec compliance

All 11 acceptance criteria have code and a test.

## Fixed

1. This run: `docs/api.md`, which came in with the merge from `main`, did not mention `note`. Added the field, its limit, its three error messages and the examples (commit 80c8b00).
2. Earlier run: the hint "Everyone who can use this app can see the note." at the note field, as the answer to decision d-1 asks (commit 4d2b684).

## Findings (open, not blocking, no code change)

1. The note rule refuses Unicode category Cc, as the spec says. U+2028, U+2029 and bidirectional override characters are not in Cc, so they are accepted (`/code-review` nit on `src/leave/rules.ts`). They are escaped and the note sits in its own block element.
2. The form tests send a NUL but no line break. The form and the API share one check, and the line break is covered by the rule and API tests.
3. The list page and the hint were checked in a browser by the AI review at desktop width only, not at 375 pixels.
