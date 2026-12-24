# End to end, issue-11

Run against http://127.0.0.1:3000.

1. Pass: GET /requests/new shows an optional labelled `note` input; form POST without a note gave 303 (review-e2e-2.png).
2. Pass: form POST with 200 emoji gave 303. The API case rests on the passing test `adds and lists %s`, not on a live request.
3. Pass: form POST with 201 characters gave 400 with the message, dates and note kept, nothing saved.
4. Pass: API POST with 201 characters gave 400 with the exact error, nothing saved.
5. Pass: POST and GET /api/requests return `note` as text or null.
6. Pass: null, empty and white space gave null; surrounding spaces were trimmed.
7. Pass: `note: 7` gave 400 `Note must be text`.
8. Pass: the list shows notes under the dates and the long word wraps (review-e2e-1.png). Names in the first column break mid-word (finding f-1). 375 pixels was not tried.
9. Pass: the script note is escaped on the list and in the refilled form.
10. Pass, by test only: an old database cannot be set up in the running app; the migration test passed in the trusted run.
11. Pass: a line break (API) and NUL (form) gave 400 with the message, nothing saved.
