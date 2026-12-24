# End to end, issue-21

1. Pass. GET / and GET /requests/new (200) and a rejected POST /requests (400) had nosniff, DENY and same-origin.
2. Pass. The same three responses had default-src 'none', no script-src and no unsafe sources.
3. Pass. style-src held one sha256 source; the styles applied (review-e2e-1.png, review-e2e-2.png, review-e2e-3.png). The hash match is also covered by a passing test.
4. Pass. form-action 'self', frame-ancestors 'none', base-uri 'none' on all three.
5. Pass. Checked from the diff and the trusted test output (114 of 114).
6. Not verified, counted as neither pass nor fail. Pages render styled (review-e2e-1.png to 3.png). POST /act-as and a valid POST /requests over HTTP returned 303 to /, and the request was listed. A form submission from the browser and the browser console could not be checked. The styled 400 page was not screenshotted.

Also checked: GET /api/people and GET /health returned 200 with none of the four headers, and the POST /act-as redirect had none.
