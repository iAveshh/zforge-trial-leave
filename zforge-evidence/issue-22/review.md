# Review: issue-22 (after the merge of main)

Diff against origin/main (src, test, README.md, docs/api.md) and the hand resolution of merge 6a92c6d checked against the spec.

## Spec compliance

All eleven acceptance criteria are met. AC1 to AC10 have automated tests; AC11 was checked by reading README.md and docs/api.md after the fix below.

Main now also leaves declined requests off the calendar, so the spec's non-goal about declined requests describes the state before the merge. This branch keeps main's behaviour and its calendar test covers both statuses.

## Findings and resolution

| Finding | Resolution |
|---|---|
| The merge left two calendar rows, two health rows and two request-rule paragraphs in README.md, one with outdated limits (366 days, no 7-day limit) | fixed: commit 6a4e666 |
| The merge left two status rows and two overlap error rows in docs/api.md | fixed: commit 6a4e666 |
| The cancel example in docs/api.md lacked the field type | fixed: commit 6a4e666 |
| /code-review (low), nit: cancelled is not in KNOWN_STATUSES (src/web/views.ts), so it shows in the neutral "unknown" label and may wrap | open: the text is readable and escaped, the spec asks for no colour, and a test from main expects the neutral label for cancelled |

After the fixes, `npm test` passed (826 tests) and `npm run build` succeeded. The simplification pass was done inline; the merge added no code that needed it.
