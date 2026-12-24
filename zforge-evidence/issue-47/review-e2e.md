# End to end, issue-47

Run against http://127.0.0.1:3000.

1. Pass. `DELETE /api/requests` gave 405, `Allow: GET, POST` and the JSON body.
2. Pass. Every row of the Design table gave 405 with its `Allow` value for an unserved method.
3. Pass. JSON under `/api/`, plain text elsewhere, with the specified content types.
4. Pass. `DELETE /api/people/`, `POST /people/1/` and `GET /nothing` gave 404 without `Allow`.
5. Pass. `HEAD /api/requests` and `HEAD /` gave 404 without `Allow`. `OPTIONS` cannot be sent with the review tool; it was checked in the code and tests only.
6. Pass. The supported pages, form posts and API routes answered as expected (`review-e2e-1.png` to `review-e2e-4.png`; images 1 and 4 were inspected).
7. Pass. Wrong-method requests set no cookie, and the stored request was unchanged afterwards.
8. Not an app check. `docs/api.md` and `README.md` were read.
