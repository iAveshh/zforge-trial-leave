# Review of issue-45

Diff reviewed: `origin/main...HEAD` (src, test, docs, README), after the answer to d-2 was applied (03a392a).

## How it was reviewed

- `/code-review medium` on the diff, and a reading of the whole diff. It found no correctness bug introduced by this change.
- `/simplify` was not run again. The code change since the last verify is the half-day title (a few lines).
- `npm test` (913 passed, 20 files) and `npm run build` passed, run in this stage. The recorded `test-output.txt` is older (910 tests); the workflow records it again after this run.

## Spec compliance

The nine criteria of the spec, as updated for d-1 and d-2, are met.

## Findings

Resolved:

1. Half a day is still an all-day event, now titled with the part, as decided in d-2 (03a392a), with tests for both parts and docs/api.md updated.
2. Declined and cancelled requests are left out of the feed, as decided in d-1 (d4e7759), with a test.
3. Earlier: the repeated `DAY_MS` constant (a0726ea); the missing test of the 405 answer (be5d9b4).

Open:

4. Accepted by the spec: with no pending or approved requests the calendar has no component, which RFC 5545 does not allow. Not tried in a calendar program.

Not part of this change, left as they are:

5. `POST /api/requests` parses the body as JSON without checking `Content-Type`, so another website can create requests from a visitor's browser. Such requests would also show in the feed.
6. docs/api.md lists the `status` field twice and the overlap error twice, with differing wording.
7. Some response field lists in docs/api.md omit `type`, `dayPart` and `note`.

## Not verified

The feed was not imported into a real calendar program.
