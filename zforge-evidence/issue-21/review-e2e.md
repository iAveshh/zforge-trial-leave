# End to end, issue-21

1. **Pass.** `GET /` (200), `GET /requests/new` (200) and a rejected `POST /requests` (400) sent `nosniff`, `DENY` and `same-origin`.
2. **Pass.** The same three responses had `default-src 'none'`, no `script-src`, no `'unsafe-inline'` or `'unsafe-eval'`.
3. **Pass.** `style-src` held only one SHA-256 hash, and the pages render styled (`review-e2e-1.png`, `review-e2e-2.png`, `review-e2e-3.png`). The hash match with the style element is also covered by the test.
4. **Pass.** `form-action 'self'`, `frame-ancestors 'none'` and `base-uri 'none'` were present.
5. **Pass.** Checked in the diff and the trusted test results (114 of 114 passed).
6. **Not verified** (not counted). The list and new-request pages look styled, and `POST /act-as` and a valid `POST /requests` sent over HTTP returned 303 to `/`. No form was submitted from a browser, the console was not read, and the styled error page was not screenshotted.

A person can finish criterion 6 in a browser: open `/` and `/requests/new` with the console open, switch person, send a valid request, then send one with the last day before the first. A blocked favicon request is expected.
