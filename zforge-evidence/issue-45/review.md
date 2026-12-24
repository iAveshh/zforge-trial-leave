# Review of issue-45

Diff reviewed: `origin/main...HEAD` (src, test, docs, README) at 76d1f01, after main was merged into the branch again and the answer to d-1 was applied (d4e7759).

## How it was reviewed

- `/code-review medium` on the diff (findings 1 and 3 below), and a reading of the whole diff.
- `/simplify` was not run again. Its angles were checked on the first verify; the code change since the last verify is the status filter in the route.
- `npm test` (910 passed, 20 files) and `npm run build` passed on 76d1f01, run in this stage. The recorded `test-output.txt` is older (859 tests); the workflow records it again after this run.

## Spec compliance

The nine criteria of the spec, as updated for d-1, are met. The owner's answer to d-2 is not in the spec or the code yet (finding 1).

## Findings

1. OPEN, not fixed in this stage: half a day of leave appears as a whole day titled with the name alone. The owner answered d-2 with option B: keep the all-day event and add the part to the title as the calendar page does, for example `Carla Mendes, morning`. Spec, code, docs/api.md and tests need it. zforge applies decision answers in the `ai-fix` stage.
2. Resolved: declined and cancelled requests are left out of the feed, as decided in d-1 (d4e7759), with a test holding one request of each status. Spec, README and docs/api.md say the same.
3. Open, accepted by the spec: with no pending or approved requests the calendar has no component, which RFC 5545 does not allow. Not tried in a calendar program.
4. Not part of this change (already on main): docs/api.md lists the `status` field twice and the overlap error twice, with differing wording.

Resolved earlier: the repeated `DAY_MS` constant (a0726ea); the missing test of the 405 answer (be5d9b4).

## Not verified

The feed was not imported into a real calendar program.
