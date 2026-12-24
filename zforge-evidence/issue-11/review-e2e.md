# End to end: issue-11

Run against http://127.0.0.1:3000 with `review http` and `review screenshot`.

| AC | Result | Evidence |
|---|---|---|
| 1 | pass | GET /requests/new has a labelled, not required `note` input; form POST without a note gave 303 (review-e2e-2.png) |
| 2 | pass | 200 emoji accepted by the API (201) and the form (303) (review-e2e-1.png) |
| 3 | pass | 201 characters by form: 400, message, dates and note kept, nothing saved |
| 4 | pass | 201 characters by API: 400 with the message, nothing saved |
| 5 | pass | POST and GET /api/requests return `note` as text or null |
| 6 | pass | absent, null, empty and blank gave null; a padded note was trimmed |
| 7 | pass | note 7: 400 `Note must be text`, nothing saved |
| 8 | pass | notes shown under the dates; a long unbroken word wraps at desktop width (review-e2e-3.png) |
| 9 | pass | script note escaped on the list and in the refilled form (review-e2e-1.png) |
| 10 | not exercised | the app cannot be given an old database here; checked by the migration test in the trusted run |
| 11 | pass | line break (API) and NUL (API and form): 400 with the message, nothing saved |

Not tried: the layout at 375 pixels (the review tools cannot set the width).
