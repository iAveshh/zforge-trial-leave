# Review: issue-27

Scope: the change as merged with `main`, that is `git diff a3fc5cc 00c9b81` over README.md, docs/api.md, db/migrations/004_add_team.sql, src/db/store.ts, src/web/views.ts and three test files. PR #70 was already merged into `main` (50966ea) when this verify run started, so nothing was committed or pushed by it.

Test run in this verify run, on 00c9b81: `npm test` 486 of 486 tests passed in 11 files, `npm run build` succeeded. The recorded `test-output.txt` found at the start of the run (01:48, 112 tests) predates the hand-resolved merge commit (01:59).

The diff and the current list page and styles were read by hand. `/code-review` and `/simplify` were not run in this run.

## Spec compliance

All six acceptance criteria are met by the code and each has a test. The migration is now 004, because `main` took 002 and 003; the spec and plan foresaw renumbering.

## Findings

### Open (in `main`, for a follow-up change)

- Low, README.md "Add a migration": the example file name is `003_add_reason.sql`, but 003 is taken (`003_day_part.sql`) and 004 is this change's. It should read `005_add_reason.sql`. This is AI review f-2 again, after the merge. Not fixed: a commit to the merged branch would not reach `main`.
- Low, not verified: the spec asks for no sideways scroll at 375 px. The merged list page has six columns (Name, Team, Dates, Days, Status, Asked on). The narrow-screen rule from `main` was kept in the merge in place of the rule in the plan, and the page was not viewed at 375 px after the merge.
- Nit: the test "makes the table smaller on a narrow screen so five columns fit 375 px" only checks that the media rule is served, and its name says five columns where there are six.

### Resolved earlier

- docs/api.md did not list the `team` field of `GET /api/people`; it does now.
- AI review f-1 (decision): showing each named person's team to anyone who can reach the server. The recorded answer from iAveshh on the pull request is option a, accept it, as this is a demo with made-up people.

## Other notes

- A database that already applied `002_add_team.sql` from the branch before the merge will not work with the merged code: that file is gone. Check any persistent database that ran the branch.

- The sandbox deploy in `deploy.json` ran on ab744e34, before the merge with `main`. The merged code was not deployed by that record.
- A person inserted without a team gets Maple (accepted in the spec). A team of only spaces is accepted; nothing in the app writes people.
