# Add a script that backs up the database

## Why

There is no safe way to copy the database while the server runs: a plain file copy can catch it in the middle of a write.

## What changed

- New script `scripts/backup.mjs`, run as `node scripts/backup.mjs TARGET`. It writes a consistent copy with SQLite's `VACUUM INTO`, never overwrites anything, creates nothing when the source is missing, removes its own file when the copy fails, and waits up to 5 seconds for a write of the server.
- The backup file is created with mode 0600, so only the user who made it (and an administrator) can read it. This follows the owner's answer to the review's question and replaces the umask behaviour the spec describes.
- The server now waits up to 5 seconds for a database lock, so a write during a backup waits instead of failing.
- The README describes how to back up and restore, where the file mode does not apply, and that the server's user must be able to read and write a restored file.
- Review fixes: a target that names a folder, such as `nightly/`, is refused instead of becoming a file.
- Three tests are skipped on Windows: the one for the file mode (Windows has no owner, group and other permission bits, so the mode is ignored there), the one for the `:memory:` file name (Windows allows no colon in a file name) and the one for a symlink target (making a symlink needs a privilege).

## How verified

`npm test` (551 tests in 14 files passed) and `npm run build` (passed). Code review, cleanup review and a manual security review, including the file mode change. Not verified: the type check of `test/` (CI runs it), Windows, a file system without Unix permissions, and a manual backup and restore against a running server.

- AC1: test/backup.test.ts "copies every table of a database the server has open" - passed
- AC2: test/backup.test.ts "leaves out a write that is not committed" - passed
- AC3: test/backup.test.ts "does not overwrite a file" - passed
- AC4: test/backup.test.ts "fails without a source and creates nothing" - passed
- AC5: test/backup.test.ts "prints the usage for the arguments" - passed
- AC6: test/backup.test.ts "removes the target when the copy fails" - passed
- AC7: test/open.test.ts "lets a write wait for the reader" - passed
- AC8: test/backup.test.ts "says how to back up and restore" and reading the README section - passed
- AC9: test/backup.test.ts "waits while another process holds an exclusive lock" - passed

## Risk and rollback

A server write that waits for a backup stalls the whole process for up to 5 seconds, and still fails if the copy takes longer. A backup holds all the data. It is readable only by the user who made it, except on Windows and on file systems without Unix permissions. Someone restoring under another account must give the server's user access to the restored file. Inside the repository only `data/` is ignored by git. A killed backup can leave an incomplete file, so only exit status 0 means a good backup. There is no schema or data change; reverting the pull request undoes everything.

## Out of scope

Schedules, retention, compression, encryption, off-machine copies and a restore script.
