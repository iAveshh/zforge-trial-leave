# Review of issue-45

Diff reviewed: `origin/main...HEAD` (src, test, docs, README), after main was merged into the branch (7ecb581). The feed is now in `src/leave/feed.ts` and its tests in `test/feed.test.ts`.

## How it was reviewed

- `/code-review medium` on the merged diff (findings below).
- `/simplify` angles were checked on the first verify; the merge only moved that code into new files.
- `npm test` (859 passed) and `npm run build` passed on be5d9b4. The recorded test output from before the merge was out of date.

## Spec compliance

The nine criteria of the spec as approved are met. The owner has since changed one point of the spec (finding 1), and the code does not follow that yet.

## Findings

1. OPEN, not fixed in this stage: the owner answered decision d-1 (no STATUS; leave declined and cancelled requests out of the feed, keep pending and approved; update the spec, README, docs/api.md; add a test). `GET /leave.ics` still sends every request, so a declined or cancelled request shows as real leave. README and docs/api.md still say every request. zforge applies decision answers in the `ai-fix` stage.
2. OPEN, needs a person: half a day of leave appears as a whole day with the name alone. Half days came from main after the spec was approved. The spec says all-day events titled with the person's name, so changing the title is the owner's choice.
3. Resolved: the merge added `/leave.ics` to the known paths with no test of the 405 answer. Test added (be5d9b4).
4. Open, accepted by the spec: with no requests the calendar has no component, which RFC 5545 does not allow. Not tried in a calendar program.
5. Not part of this change (already on main): docs/api.md lists the `status` field twice and the overlap error twice, with differing wording.

Resolved earlier: the repeated `DAY_MS` constant (a0726ea).

## Not verified

The feed was not imported into a real calendar program.
