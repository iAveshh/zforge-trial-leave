# Send security headers with every page (issue-21, #21)

## Problem

The HTML pages are sent with only a `content-type` header (`send` in `src/web/app.ts`). Another site can put them in a frame, the browser may guess content types, and nothing limits what a page may load or run.

## Goals

- Every HTML response carries a Content-Security-Policy, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: same-origin`.
- The policy allows the app's own style sheet and no scripts.
- The pages look and work as before.

## Non-goals

- HTTPS and cookies (including the `act_as` cookie and the demo sign-in).
- New headers on JSON, plain-text and redirect responses.
- CSRF protection or any other change to the forms.

## Design

All HTML is sent through `sendHtml` in `src/web/app.ts`: the request list, the new-request form, and the 400 page that shows a form error. The four headers are added there, so those three and any later page sent the same way get them. `send` takes optional extra headers; `sendText`, `sendJson` and `redirect` stay as they are.

The policy is:

`default-src 'none'; style-src 'sha256-<hash>'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`

- `default-src 'none'` blocks scripts and every other resource the pages do not use.
- `style-src` names the base64 SHA-256 hash of the one inline `<style>` element. `src/web/html.ts` computes it with `node:crypto` from the same `STYLES` constant it puts in the page, so an edit to the styles cannot leave the hash stale. No `'unsafe-inline'`.
- `form-action 'self'` keeps the two forms (switch person, send request) working and stops a form from posting elsewhere. Their redirect goes to `/`, the same origin.
- `frame-ancestors 'none'` says the same as `X-Frame-Options: DENY` for current browsers. `base-uri 'none'` blocks an injected `<base>`.

The HTML itself does not change. The pages have no scripts, no `style` attributes, no images and no external resources, so the policy blocks nothing they use. No database, API or settings change. The README gets a short note on the headers.

Tests in `test/app.test.ts` check the headers on each of the three HTML responses, including the 400 form error. The hash test computes the digest from the returned page (not from the constant in `html.ts`), and checks that the page has exactly one `<style>` element and that its hash is the only source in `style-src`.

## Alternatives

- `style-src 'unsafe-inline'`: simpler, but it would also allow any injected style, which is more than the app's own styles.
- Serve the styles from a new stylesheet route with `style-src 'self'`: needs a new route and changes the page markup, for no gain at this size.
- A per-response nonce: needs new state passed into the page for a style sheet that never changes.
- Set the headers on every response: wider than the ticket asks. It can be a follow-up.

## Acceptance criteria

1. The response to `GET /`, `GET /requests/new` and a rejected `POST /requests` (status 400) has `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: same-origin`.
2. Those responses have a `Content-Security-Policy` with `default-src 'none'`, no `script-src` directive, and no `'unsafe-inline'` or `'unsafe-eval'`, so no script is allowed.
3. The only source in `style-src` is the SHA-256 hash of the content of the page's `<style>` element, so the app's own styles apply and no others do.
4. The policy also has `form-action 'self'`, `frame-ancestors 'none'` and `base-uri 'none'`.
5. The diff changes neither the markup or styles that `page()` returns nor `src/web/views.ts`, and the existing tests pass without changes to what they assert.
6. In a browser the pages look as before, with no policy violation for the page's styles, and both forms still submit. The test commands cannot show this: it needs a browser check by the AI review or the human reviewer, and is reported as not verified until one is done.

## Risks and rollback

- A wrong hash would show the pages unstyled. The test for criterion 3 guards against that; criterion 6 checks it in a browser.
- A later page that adds a script, image, font or `style` attribute will have it blocked until the policy is widened on purpose.
- The browser can no longer fetch a favicon. The app serves none, so nothing visible changes.
- Rollback: revert the commit. No data or schema is involved.

## Assumptions

- "HTML response" means the responses with content type `text/html`; JSON, plain-text and redirect responses are left as they are.
- `form-action`, `frame-ancestors` and `base-uri` fit the ticket, as they only restrict further.

## Open questions

None
