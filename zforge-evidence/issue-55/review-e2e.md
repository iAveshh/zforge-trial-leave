# End to end checks (issue-55)

1. AC1, pass: `GET /favicon.svg` answered 200, `image/svg+xml; charset=utf-8`, with an SVG document that has the SVG namespace.
2. AC2, pass: the head held `<link rel="icon" href="/favicon.svg" type="image/svg+xml">` on `/`, `/calendar`, `/calendar?month=abc`, `/requests/new`, `POST /requests` (400), `/people/1`, `/people/999`, `/?personId=abc` and `/?personId=999`. `review-e2e-2.png` shows that `/` renders normally.
3. AC3, pass: `GET /favicon.ico` answered 303 with `location: /favicon.svg`, and `/favicon.svg` answers 200. The review tool does not follow redirects.

Not checked: how the icon looks. The screenshot of `/favicon.svg` failed with a 30 s timeout in the screenshot tool. The browser tab itself is not visible in a page screenshot.
