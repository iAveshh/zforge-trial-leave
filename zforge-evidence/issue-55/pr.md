# Add a favicon

## Why
The browser tab had no icon, and browsers ask for `/favicon.ico`, which the app answered with a 404.

## What changed
- `GET /favicon.svg` serves a simple calendar-page icon, kept as a constant in `src/web/favicon.ts`.
- `GET /favicon.ico` redirects (303) to `/favicon.svg`.
- Every HTML page, error pages included, links the icon in its head.
- The README route table lists both routes.

No new dependency, migration or configuration.

## How verified
The workflow ran `npm test` and `npm run build`; both passed (538 tests, 5 of them new). The diff got a code review with no findings and a manual security review; the security review skill was not permitted in this run. The icon was not looked at in a real browser.

- AC1: test/app.test.ts "serves an SVG icon at /favicon.svg" - passed
- AC2: test/app.test.ts "links the icon in the head of every HTML page, error pages included" - passed
- AC3: test/app.test.ts "redirects /favicon.ico to the SVG icon" and "ends at the icon when the /favicon.ico redirect is followed" - passed

## Risk and rollback
Low risk: two read-only routes and one line in the page head, with no data changes. A browser that cannot show SVG icons shows no icon. Roll back by reverting the pull request.

## Out of scope
Icons for phones, and a binary ICO or PNG version of the icon.
