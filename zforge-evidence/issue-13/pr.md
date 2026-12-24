# Show the app version in a page footer

## Why

Testers cannot tell which version of the leave planner they are looking at.

## What changed

- A new module, `src/version.ts`, reads the version from `package.json` once at start, found relative to the app's own files. The server does not start without a non-empty version string.
- Every HTML page ends with a footer that reads "Version" and the number.
- `GET /health` returns the version next to `ok`.
- The README and the API description in `docs/api.md` show the new health field.

## How verified

After `main` was merged into the branch, `npm test` passed (111 of 111 tests) and `npm run build` passed. A review of the diff found one stale section in `docs/api.md`, which is fixed, and a manual security review found no blocking issue. The earlier automated review stage recorded two passing end-to-end checks on the same code. Not verified: a real sandbox deploy of this change with a version check; the security review command and automated scanners were not run.

- AC1: test/app.test.ts "ends %s with the version footer" (request list, new request form, form with an error) - passed
- AC2: test/app.test.ts "answers the health check" - passed
- AC3: test/server.test.ts "shows the version of its own package.json from any working directory" - passed
- AC4: test/server.test.ts "does not start when the version is %j" (missing, empty, number) - passed

## Risk and rollback

The health answer gets a new field, so a client that compares the whole body would break. The app now needs `package.json` next to its built files to start. The version is visible to anyone who can reach the server. To roll back, revert the change; there is no data or schema change.

## Out of scope

Commit ids, build numbers, build dates and a release process.
