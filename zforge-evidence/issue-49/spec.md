# Add a script that backs up the database (issue-49, #49)

## Problem

There is no safe way to copy the database while the server runs. A plain file copy can catch the SQLite file in the middle of a write and give a broken or inconsistent copy.

## Goals

- `node scripts/backup.mjs <target file>` writes a consistent copy of the database while the server is running.
- An existing file is never overwritten.
- The README says how to back up and how to restore.

## Non-goals

- Schedules, rotation, retention, compression, encryption or copying backups elsewhere.
- A restore script. Restoring is a documented manual step.
- A new package script, HTTP route or dependency.

## Design

### The script

`scripts/backup.mjs` is plain JavaScript using only Node built-ins (`node:sqlite`, `node:fs`), so it needs no build.

- **Source:** `DATABASE_FILE`, or `data/leave.db` if unset or empty, as the server reads it. A relative path is taken from the current folder. If the source does not exist, the script fails and creates neither a database nor a target.
- **Target:** the one argument. Its folder must already exist. No argument, or more than one, prints a usage line and exits 1.
- **No overwrite:** the script claims the target by creating it exclusively (`wx`). If anything is already there (a file, a folder, a symlink, or the database itself), it prints a message naming the target, exits 1 and leaves it unchanged.
- **Copy:** SQLite's `VACUUM INTO`, with the target passed as a bound parameter. SQLite accepts the empty file just claimed. The result is one self-contained database file holding the committed data of a single moment.
- **Waiting:** the script opens the source with `readOnly: true` and runs `PRAGMA busy_timeout = 5000`, so it waits for a write of the server to finish. The pragma is used because the `timeout` constructor option does not exist on Node 22.13.
- **After a server crash:** a read-only connection cannot recover a leftover journal, so the script then exits 1 until the server has opened the database again. This is accepted.
- **Result:** on success, one line naming the target and exit 0. On any other error, a message and exit 1, and the file the script claimed is removed.

### The server

The database uses SQLite's default rollback journal. While the copy is read, a write by the server cannot commit, and the server has no busy timeout, so such a request would fail at once. `openDatabase` (`src/db/open.ts`) therefore runs `PRAGMA busy_timeout = 5000` before the migrations: a write, also one made at startup, waits for the backup instead. No schema, migration or API change.

The server's database calls are synchronous, so while a write waits, the whole process serves nothing else. For a database of this size the copy takes far less than a second.

### README

A "Back up and restore" section: the command, the `DATABASE_FILE` setting, the no-overwrite rule, that a backup counts only if the script exited 0, and that it holds all the data, so it should be kept as carefully as the database. Restore steps:

1. Stop the server.
2. Move the current database file into a separate folder, together with any `-journal`, `-wal` or `-shm` file of the same name, keeping all their names. A leftover journal must not be applied to the restored file, and the old database may need its journal to be readable.
3. Copy the backup to the database file's path.
4. Start the server. It applies any newer migrations. It does not start if the backup holds migrations that this version of the code lacks.

The Folders table's line for `scripts/` also names the backup.

## Alternatives

- **`backup()` from `node:sqlite` (SQLite's online backup API):** needs Node 22.16, while the project supports 22.13 and later. It also overwrites an existing target and restarts when another connection writes.
- **Copying the file with `fs.copyFile`:** not consistent while the server writes.
- **Switching the database to WAL mode:** readers would no longer block writes, but it changes how the database is stored and adds sidecar files, more than this ticket needs.
- **Writing to a temporary file and hard-linking it to the target:** never leaves a half-written target, but not every filesystem supports hard links.
- **A backup route in the server:** the sign-in is a demo, so anyone who reaches the server could download the data.

## Acceptance criteria

1. With the server's database open and holding data, `node scripts/backup.mjs <target>` exits 0 and the target passes `PRAGMA integrity_check` and holds the same rows in every table, including `schema_migrations`.
2. A backup taken while another connection has an uncommitted write open holds the data committed before that write and none of the uncommitted data.
3. If the target already exists, the script exits 1, prints a message that names it, and leaves its content unchanged.
4. If the source database does not exist, the script exits 1 with a message and creates neither the source nor the target.
5. Run without a target, or with more than one argument, the script exits 1 with a usage message.
6. If the copy fails after the target was claimed (for example, the source is not a database), the script exits 1 with a message and no target file remains.
7. A write through a database opened by `openDatabase` waits for a short-lived read lock of another process and then succeeds, instead of failing with "database is locked".
8. The README describes how to back up and how to restore, including stopping the server and moving old journal files aside.
9. While another process briefly holds an exclusive lock on the source, the script waits and then succeeds.

## Risks and rollback

- **A write during a long backup:** if the copy took more than 5 seconds, the waiting write would still fail. Unlikely at this data size.
- **The server stalls while a write waits,** for at most 5 seconds.
- **A killed backup** (power loss, `kill -9`) can leave an incomplete target. The next run refuses to overwrite it, and the README says only an exit status of 0 means a good backup.
- **A backup holds all the data.** It is written with the permissions the user's umask gives. A target inside the repository but outside `data/` is not ignored by git.
- **Rollback:** revert the pull request. There is no data or schema change.

## Assumptions

- The script runs on the same machine as the server, on a local filesystem, with the same `DATABASE_FILE`.
- Restore is done by hand with the server stopped.
- The small server change (the busy timeout) is acceptable, because without it a backup can make a request fail.

## Open questions

None
