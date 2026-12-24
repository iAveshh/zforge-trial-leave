# Show the app version in a page footer (issue-13, #13)

## Problem

Testers cannot tell which version of the leave planner they are looking at. Neither the pages nor the health check say it.

## Goals

- Every HTML page shows the app version in a footer.
- `GET /health` reports the version next to `ok`.
- There is one source for the version: the `version` field of `package.json`.
- The built app finds it when it is copied to another folder.

## Non-goals

- Commit ids, build numbers or build dates.
- Changing the version number or adding a release process.
- A new route for the version, or adding it to other API responses.
- Changing the plain-text and JSON error responses.

## Design

Repository type: a single TypeScript web app (Node HTTP server, server-rendered HTML, SQLite). No database, migration, dependency or configuration change.

- **Reading the version.** A new module `src/version.ts` reads `package.json` once, when it is loaded, from the path `../package.json` relative to its own file (`new URL('../package.json', import.meta.url)`), and exports the `version` string. The source file `src/version.ts` and the built file `dist/version.js` are both one folder below `package.json`, so the same path works in tests, in the build and in a copy. The working directory does not matter. `src/server.ts` already finds `db/migrations` this way.
- **Failure.** If `package.json` cannot be read or parsed, or `version` is not a non-empty string, loading the module throws and the server does not start. The sandbox deploy's health check then fails, which is better than showing a wrong or empty version.
- **Footer.** `page()` in `src/web/html.ts` is the only place that builds an HTML document. It adds `<footer>Version X.Y.Z</footer>` after `</main>`, as the last element in `<body>`, with the value escaped by `escapeHtml`. The footer gets the same width and padding as `header` and `main`, and a top border like the header's bottom border. This covers the request list, the new-request form and the form shown again with a validation error.
- **Health check.** `GET /health` in `src/web/app.ts` answers status 200 with `{"ok": true, "version": "X.Y.Z"}`. The deploy script only looks at the status, so it needs no change.
- **Docs.** The `/health` row in `README.md` shows the new field. `docs/first-version-plan.md` is a record of the first version and stays as it is.
- **Tests.** The existing health check test in `test/app.test.ts`, which expects only `ok`, is updated. The test for the copied app starts the copy's server from a different working directory.

## Alternatives

- Read `process.env.npm_package_version`: it is set only when the app is started through npm. The sandbox deploy runs `node dist/server.js` directly.
- Read `package.json` from the working directory: it breaks when the server is started from another folder.
- Import `package.json` as a JSON module: the file is outside the build's `rootDir` (`src`), so the build settings or the output layout would have to change.
- Write the version into the code at build time: it needs a generation step for something a few lines can read at start.

## Acceptance criteria

1. `GET /`, `GET /requests/new` and the form shown again after an invalid `POST /requests` each end their `<body>` with a `<footer>` that contains the `version` value of `package.json`.
2. `GET /health` answers status 200 with JSON that holds `ok: true` and `version` equal to the `version` value of `package.json`.
3. After `npm run build`, copying only `dist/`, `db/` and `package.json` to another folder and starting the server there, with a working directory that is not that folder, gives a `/health` answer and a page footer with the version from the copied `package.json`. A version changed in the copy is the one shown.
4. In such a copy, when `package.json` has no non-empty string `version`, the server exits with an error instead of starting.

## Risks and rollback

- `/health` gets a new field. A client that compares the whole body with `{"ok": true}` would break; the sandbox deploy checks only the status.
- The app now needs `package.json` next to `dist/` at run time. The sandbox deploy already copies it; any other way of copying the app must include it, or the server does not start.
- The version is visible to anyone who can reach the server. The app has no real sign-in and this shows only its own version number.
- Rollback: revert the pull request. There is no data or schema change.

## Assumptions

- "Every HTML page" means every response with content type `text/html`. Plain-text errors such as "Not found" are not pages.
- The footer text is `Version <version>`.
- The version is read at start, so a changed `package.json` shows after a restart.
- The current version stays `0.1.0`; raising it is a separate decision.

## Open questions

None
