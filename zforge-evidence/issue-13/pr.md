# Show the app version in a page footer

## Why

Testers cannot tell which version of the leave planner they are looking at.

## What changed

Planned, not built yet:

- A small module reads the version from `package.json`, found relative to the app's own files.
- Every HTML page ends with a footer that shows the version.
- `GET /health` returns the version next to `ok`.
- The README shows the new health field.

## How verified

Not built yet. The plan is to run `npm test` and `npm run build`, with tests for the footer on each page, for the health answer, and for a built copy in another folder started from a different working directory.

## Risk and rollback

The health answer gets a new field, and the app needs `package.json` next to its built files to start. To roll back, revert the change; there is no data or schema change.

## Out of scope

Commit ids, build numbers and a release process.
