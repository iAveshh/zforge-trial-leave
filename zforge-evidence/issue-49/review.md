# Review (issue-49)

Reviewed `origin/main...HEAD` against the spec and plan. The first pass used `/code-review` (medium) and `/simplify`. This pass covers what changed since (the file mode change) with `/code-review` (medium) and a manual read for cleanup. Final state: `npm test` 551 passed (14 files), `npm run build` passed.

## Spec compliance

All nine acceptance criteria have a test and are met (listed per criterion in pr.md). One intended difference from the spec: the backup is created with mode 0600 instead of following the umask, as the owner decided in answer to the review's question (backup-file-access). No unrelated changes, no new dependency, package script, route or schema change.

## Findings and resolution

1. A target such as `nightly/` with no such folder created a file `nightly` and reported success (code-review). Fixed: the target is no longer normalized, only prefixed with `./` when relative, so the OS refuses folder names (`nightly/`, `nightly/.`). Tests added.
2. The `:memory:` target test would fail on Windows (code-review). Fixed: skipped on Windows.
3. The first fix for finding 1 only caught a trailing separator (simplify, altitude). Fixed as described in 1. The error for such a target is now the operating system's message.
4. The backup was not created with mode 0600 although the owner had chosen it (AI review). Fixed in a079213, with a test and README text.
5. A restored copy usually keeps mode 0600, so a server running as another user could not open it, and the README did not say so (code-review). Fixed in restore step 3.
6. The README promised that only the maker can read a backup, but file systems without Unix permissions can ignore the mode (code-review). Fixed: the README says so.

## Not changed

- Switching to WAL mode so a backup never stalls writes: outside the approved spec, which accepts the stall of at most 5 seconds.
- Shorter lock waits in tests: the margin avoids a slow runner passing without exercising the wait.
- Small test duplication (setup in `test/open.test.ts`, the two overwrite tests) and the word-check README test (it covers criterion 8): left as they are.
- `DATABASE_FILE` default and the 5000 ms timeout are repeated in the script and the server: the plain `.mjs` script does not depend on the build.

## Open

- `test/` is not type-checked in this run (no allowed command does it); CI does.
