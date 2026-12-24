# Review: issue-27

Scope: the change as merged with `main` (`git diff a3fc5cc 00c9b81`, read in the previous verify run) and the later fix commit 66afe79 on this branch (README.md, test/app.test.ts, test/migrate.test.ts), read in this run.

PR #70 was merged into `main` (50966ea) with head 00c9b81. Commit 66afe79 was made after the merge, so it is on the branch and **not in `main`**.

Test run in this verify run, on 3121c4e (code as of 66afe79): `npm test` 487 of 487 tests passed in 11 files, `npm run build` succeeded. The recorded `test-output.txt` found at the start of this run (486 tests, 02:07) predates 66afe79.

The diff was read by hand. `/code-review` and `/simplify` were not run.

## Spec compliance

All six acceptance criteria are met by the code and each has a test. The migration is 004, because `main` took 002 and 003; the spec and plan foresaw renumbering.

## Findings

### Open

- Medium, delivery: the two fixes below are not in `main`. `main` still has the README example `003_add_reason.sql`, a taken number (someone copying it gets two files with one number and the server does not start), and the test name claiming five columns fit 375 px. A follow-up pull request is needed to bring 66afe79 over.
- Low, not verified: the spec asks for no sideways scroll at 375 px. The merged list page has six columns. The narrow-screen rule from `main` was kept in the merge in place of the rule in the plan, and the page was not viewed at 375 px after the merge.
- Nit: in test/app.test.ts the renamed test is missing a space after the comma (`',async`). Not fixed: a commit here would not reach `main`.

### Resolved on the branch (commit 66afe79)

- AI review f-2: the README now says to use one more than the highest number and names no number. A new test in test/migrate.test.ts fails if the README names a new migration with a taken number.
- AI review f-3: the test is renamed to "serves a narrow-screen rule with the list page", which claims no fit. The 375 px layout itself is still not verified.

### Resolved earlier

- docs/api.md did not list the `team` field of `GET /api/people`; it does now.
- AI review f-1 (decision): showing each named person's team to anyone who can reach the server. The recorded answer from iAveshh on the pull request is option a, accept it, as this is a demo with made-up people.

## Other notes

- A database that already applied `002_add_team.sql` from the branch before the merge will not work with the merged code: that file is gone. Check any persistent database that ran the branch.
- The sandbox deploy in `deploy.json` ran on ab744e34, before the merge with `main`. The merged code was not deployed by that record.
- A person inserted without a team gets Maple (accepted in the spec). A team of only spaces is accepted; nothing in the app writes people.
