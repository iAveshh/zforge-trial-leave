# End to end checks, issue-21

1. Pass. `GET /` (200), `GET /requests/new` (200) and a URL-encoded `POST /requests` with the end before the start (400) sent `nosniff`, `DENY` and `same-origin`.
2. Pass. The same responses had `default-src 'none'`, no `script-src`, no `'unsafe-inline'` and no `'unsafe-eval'`.
3. Pass. `style-src` held one SHA-256 source; the pages are styled in review-e2e-1.png to review-e2e-4.png. The hash match itself is covered by the passing test.
4. Pass. `form-action 'self'`, `frame-ancestors 'none'` and `base-uri 'none'` were present.
5. Pass. Checked from the diff and the trusted test run (852 of 852), not from the running app.
6. Not verified. The list, new-request, calendar and person pages are styled (review-e2e-1.png to review-e2e-4.png). `POST /act-as` and a valid `POST /requests` returned 303 to `/`, and the request appeared in `GET /api/requests`. These were HTTP posts, not browser form submissions; the console and the tab icon could not be checked.
