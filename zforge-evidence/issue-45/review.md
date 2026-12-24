# Review of issue-45

PR #81 was already merged into main when this verify run started, so this review is after the merge.

Diff reviewed: `18db440..d7d51e2` (src, test, docs, README, db, package files), the change as merged on top of issue-26. `origin/main...HEAD` is empty because of the merge.

## How it was reviewed

- A reading of that diff. No correctness bug introduced by this change was found.
- `/code-review` and `/simplify` were not run again in this run.
- `npm test` (929 passed, 21 files) and `npm run build` passed, run in this stage on d7d51e2. The recorded `test-output.txt` may be older.

## Spec compliance

The nine criteria of the spec, as updated for d-1 and d-2, are met.

## Findings

Resolved:

1. Half a day is an all-day event titled with the part, as decided in d-2 (03a392a).
2. Declined and cancelled requests are left out, as decided in d-1 (d4e7759).
3. Earlier: the repeated `DAY_MS` constant (a0726ea); the missing test of the 405 answer (be5d9b4).

Open:

4. Accepted by the spec: with no pending or approved requests the calendar has no component, which RFC 5545 does not allow.

Not part of this change, left as they are:

5. `POST /api/requests` parses the body as JSON without checking `Content-Type`, so another website can create requests from a visitor's browser. Such requests would also show in the feed.
6. docs/api.md lists the `status` field twice and the overlap error twice, with differing wording (seen in an earlier run).
7. Some response field lists in docs/api.md omit `type`, `dayPart` and `note` (seen in an earlier run).

## Not verified

The feed was not imported into a real calendar program.
