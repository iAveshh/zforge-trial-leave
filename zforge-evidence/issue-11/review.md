# Review of issue-11

Diff reviewed: `origin/main...HEAD` against the spec, the plan and the recorded decision answers.

## How it was reviewed

- First verify run: `/code-review` (low) with no findings, a `/simplify` pass with nothing to change, and a check of each acceptance criterion against code and tests.
- This run: read the diff again, including the list page fix made after the AI review. `/code-review` and `/simplify` were not run again.
- This run: `npm test` passed with 146 tests and `npm run build` passed.

## Spec compliance

All 11 acceptance criteria have code and a test.

## Fixed in this run

1. The recorded answer to decision d-1 asks for a hint at the note field that everyone who can use the app can see the note. The code did not have it. Added the hint "Everyone who can use this app can see the note.", tied to the input with `aria-describedby`, test first (commit 4d2b684). This answers the spec's open question and replaces its statement that no hint is added.

## Findings (open, not blocking, no code change)

1. The note rule refuses Unicode category Cc, as the spec says. U+2028, U+2029 and bidirectional override characters are not in Cc, so they are accepted. They are escaped and the note sits in its own block element.
2. The form tests send a NUL but no line break. The form and the API share one check, and the line break is covered by the rule and API tests.
3. The list page fix for long notes squeezing the Name column (AI review finding f-1) is checked only through the style rule in a test, not in a browser. The new hint was not looked at in a browser either.
