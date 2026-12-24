# Add a script that backs up the database (issue-49)

## Why

There is no safe way to copy the database while the server runs.

## What changed

Planned:

- A new script, `node scripts/backup.mjs <target file>`, writes a consistent copy with SQLite's `VACUUM INTO` and refuses to overwrite a file.
- The server sets a busy timeout, so that a write waits for a running backup instead of failing.
- The README describes how to back up and restore.

## How verified

Not built yet. The plan is to add tests that run the script against a database in use (content, integrity, uncommitted writes, refusals and failures) and a test that a server write waits for a lock, then to run `npm test` and `npm run build`.

## Risk and rollback

A server write that waits for a backup stalls the process for up to 5 seconds. There is no schema or data change; reverting the pull request undoes everything.

## Out of scope

Schedules, retention, encryption, off-machine copies and a restore script.
