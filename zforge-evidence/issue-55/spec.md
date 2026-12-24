# Add a favicon (issue-55, #55)

## Problem
The browser tab has no icon. Browsers also ask the server for `/favicon.ico`, which the app does not serve, so the request ends in a 404.

## Goals
- The app serves a simple icon at `/favicon.svg`.
- Every HTML page links to that icon.
- A request for `/favicon.ico` no longer ends in a 404.

## Non-goals
- Icons for phones (touch icons, web app manifest).
- A binary `.ico` or PNG version of the icon.
- Changes to the look of the pages.

## Design
This is a Node web app with server-rendered pages and no static file serving.

- The icon is a small, self-contained SVG kept as a string constant in the source under `src/web/`. It uses simple shapes only, with no script, no external reference and no font-dependent text. The build (`tsc`) only emits TypeScript, so a constant needs no copy step or other build change.
- `GET /favicon.svg` answers 200 with that SVG and the content type `image/svg+xml; charset=utf-8`, using the existing response helper.
- `GET /favicon.ico` answers with a redirect to `/favicon.svg`, using the existing redirect helper (303).
- Neither route reads the database or the request's cookie.
- The shared `page()` function in `src/web/html.ts` adds `<link rel="icon" href="/favicon.svg" type="image/svg+xml">` to the head. All HTML pages are built by it, including the error pages.

The route table in `README.md` gets the two new routes. No new dependency, migration or configuration is needed.

## Alternatives
- Answer `/favicon.ico` with 204 No Content: removes the 404 but gives no icon to a client that only asks for the `.ico` path.
- Serve a real `.ico` file: needs a binary asset or bytes encoded in the source, for little gain.
- Put the icon in the page as a `data:` URI: no `/favicon.svg` route, which the acceptance criteria require.
- Add general static file serving: much more code and a path-handling risk for one small file.

## Acceptance criteria
1. `GET /favicon.svg` answers 200, with a content type starting `image/svg+xml` and a body that is an SVG document with the SVG namespace.
2. Every HTML page, including the error pages, has in its head a `link` with `rel="icon"` pointing to `/favicon.svg`.
3. `GET /favicon.ico` answers 303 with `location: /favicon.svg`, so following it ends in 200 with the icon.

## Risks and rollback
- Low risk: two new read-only routes and one line in the page head. No data, sign-in or API behaviour changes.
- A browser that cannot show SVG icons shows no icon; the `.ico` request still does not end in a 404.
- The two new requests appear in the request log like other requests.
- Rollback: revert the pull request. There is no data to undo.

## Assumptions
- "Every page" means every HTML page. JSON, CSV and plain-text responses cannot hold a link.
- A redirect from `/favicon.ico` to the SVG is enough; a file in the ICO format is not required.
- The design of the icon is free, as long as it is simple.

## Open questions
None
