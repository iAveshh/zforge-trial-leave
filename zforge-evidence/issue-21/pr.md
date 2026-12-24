# Send security headers with every page

## Why

The pages could be framed by another site, the browser could guess content types, and nothing limited what a page may load or run.

## What changed

Every HTML response now has a Content-Security-Policy, X-Content-Type-Options nosniff, X-Frame-Options DENY and a same-origin Referrer-Policy. The policy allows no scripts, only the app's own style sheet (by its SHA-256 hash), images from the app itself and forms that post to the app. The page markup is unchanged. JSON, plain-text, CSV, image and redirect responses get no new headers. The README gets a section that describes the headers.

One difference from the approved spec: the policy also allows images from the app itself, because the main branch now serves a browser tab icon that the stricter policy would block. This was put to a decision on the pull request and accepted.

## How verified

On the current branch, npm test (852 of 852 passed) and npm run build passed. A code review found nothing. The security review was done by hand, as the security review command was not available. The AI review's latest screenshots show the list, new-request, calendar and person pages styled. Nobody has submitted a form from a browser, read the browser console or seen the tab icon.

- AC1: test/app.test.ts "security headers > are sent with" (list, form, calendar, person and rejected request) - passed
- AC2: test/app.test.ts "security headers > allow only its own styles and no script on" - passed
- AC3: test/app.test.ts "security headers > allow only its own styles and no script on" (hash recomputed from the returned page) - passed
- AC4: test/app.test.ts "security headers > allow only its own styles and no script on" - passed
- AC5: manual check of the diff (views.ts and page() output unchanged, test changes are additions only) and the existing tests in npm test - passed
- AC6: browser check of page appearance, policy violations and both forms - not verified

To check AC6, open the list, new-request, calendar and person pages and confirm the styles apply, the tab icon shows and the console reports no violation. Then switch person, send a valid request, and send one with the last day before the first.

## Risk and rollback

A wrong style hash would show the pages unstyled; a test guards against it. A later page that adds a script, font or style attribute will have it blocked until the policy is widened. Rollback is a revert of the commits, with no data involved.

## Out of scope

HTTPS, cookies, CSRF protection, and headers on responses that are not HTML. The README on the main branch has duplicated, out-of-date lines in its route table and request rules; this change leaves them as they are.
