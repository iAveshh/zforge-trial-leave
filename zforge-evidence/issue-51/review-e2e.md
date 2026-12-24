# End to end checks, issue-51

Pages requested: GET /, /?personId=abc, /?page=2, /requests/new, /calendar, /calendar?month=bad, /people/2, /people/99, and POST /requests with an end date before the start date.

1. Pass: the skip link is the first element in body, before the header, on all nine pages.
2. Pass: it points to #content; the only element with that id is the single main.
3. Pass: main has tabindex="-1" on all nine pages.
4. Pass: not visible without focus (review-e2e-1.png, review-e2e-2.png).
5. Pass, from the served CSS only: no rule hides the link while it has focus. The review tools cannot press Tab, so this was not seen in a browser.
6. Pass, from the served markup and CSS: no hidden attribute, display: none or visibility: hidden.

Not tried: pressing Tab, and following the link to see the focus move.
