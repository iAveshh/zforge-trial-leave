# Review of issue-11

Diff reviewed: `origin/main...HEAD` against the spec and the plan.

## How it was reviewed

- `/code-review` (low): no findings.
- `/simplify` pass over source, tests, migration and README, done without subagents: nothing to change.
- Manual check of each acceptance criterion against the code and the tests.
- Recorded test run: `npm test && npm run build`, exit 0, 144 tests passed.

## Spec compliance

All 11 acceptance criteria have code and a test. The change matches the plan. No unrelated changes and no dead code.

## Findings (open, not blocking, no code change)

1. The note rule refuses Unicode category Cc, as the spec says. The line and paragraph separators U+2028 and U+2029 and format characters such as bidirectional overrides are not in Cc, so the API accepts them. They are escaped-safe text and the note sits in its own block element.
2. The form tests send a NUL but no line break. The form and the API share one check, and the line break is covered by the rule and API tests.
3. The list page layout (wrapping of a long word on a narrow screen) was checked only through the style rule in a test, not in a browser.
4. Open question from the spec: the form does not say that other people can see the note.
