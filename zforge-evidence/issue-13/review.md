# Review: issue-13

Scope: `git diff origin/main...HEAD` for README.md, src/version.ts, src/web/app.ts, src/web/html.ts, test/app.test.ts, test/server.test.ts, after `main` was merged into the branch, plus the fix below in docs/api.md.

## Test and build result

Run in this verification on the merged branch with the fix: `npm test` passed, 111 of 111 tests in 6 files; `npm run build` passed. The workflow records its own run after this one.

## Spec compliance

- AC1: met. `page()` is the only builder of HTML documents. The footer is the last element in `<body>`.
- AC2: met. `GET /health` answers 200 with `ok` and `version`.
- AC3: met. `src/version.ts` reads `../package.json` relative to its own file; the copied-app test starts from another folder with a changed version.
- AC4: met. A missing, empty or non-string version makes module loading throw.

The design and non-goals match the spec. No dependency, configuration or schema change.

## Findings

- Fixed (commit 9c4780d): `docs/api.md`, which arrived with the merge of `main`, described `GET /health` as answering only `{"ok": true}`. It now lists `version` and shows it in the example.
- The code and tests of this change are the same as at the earlier review, which found nothing to fix. Reading the diff again found nothing new in them.
- Noted and left as is: `copyBuiltApp` in `test/server.test.ts` runs a build for each of its four cases. Building once would save some test time but add shared setup.

## Open

None.

## Not checked

The footer's look was not judged in a browser by this review. The automated review stage recorded two passing end-to-end checks (`review-e2e.md`) on the same code.
