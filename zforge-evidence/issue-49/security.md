# Security review (issue-49)

Scan performed: manual review of the diff `origin/main...HEAD` (README.md, scripts/backup.mjs, src/db/open.ts, tests), including the file mode change. No automated scanner was run; `/security-review` was not permitted in this run.

| Item | Examined | Result |
|---|---|---|
| SQL injection | The target path goes into `VACUUM INTO ?` as a bound parameter. The PRAGMA statements are constants. | No finding |
| Path handling | The target and `DATABASE_FILE` come from the person running the script, who already has file access. A relative target gets a `./` prefix, so SQLite does not read it as `:memory:` or a `file:` URI. | No finding |
| Overwrite and symlinks | The target is created with `wx`, so existing files, folders, symlinks and the database itself are refused. On a failed copy only the file the script created is removed. Someone who can write to the target folder could swap the file between the claim and the copy; that needs a folder shared with an untrusted user. | No finding for the intended use |
| Authorization and authentication | No route or network access added; the script runs locally with the user's file permissions. | No finding |
| Data exposure | A backup holds all the data. It is created with mode 0600 from the start, so there is no moment when others can read it; a test checks the mode. The mode does not apply on Windows or on file systems without Unix permissions; the README says so. Inside the repository only `data/` is ignored by git. | Accepted risk for those file systems |
| Secrets in code or logs | No secrets. The script prints paths and SQLite or OS error messages only. | No finding |
| Dependency changes | None; `package.json` and the lock file are unchanged. Only Node built-ins. | No finding |
| Deserialization and command execution | None in the script or server. The test helper spawns Node with a constant script and arguments passed as an array, without a shell. | No finding |
| Availability | A server write during a backup blocks the process for up to 5 seconds. Only someone who can run processes on the machine can hold such a lock. | Accepted risk (in the spec) |
