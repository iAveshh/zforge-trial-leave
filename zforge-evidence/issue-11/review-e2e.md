# End to end, issue-11

Run against the app zforge started. Screenshots: `review-e2e-1.png` (list), `review-e2e-2.png` (form).

1. Pass. The form has a labelled, optional `note` input; a request without a note was saved.
2. Pass. 200 emoji accepted by form (303) and API (201) (`review-e2e-1.png`).
3. Pass. Over-limit form note: 400, message shown, values kept, nothing saved.
4. Pass. Over-limit API note: 400 with the error, nothing saved.
5. Pass. POST and GET return `note` as text or null.
6. Pass. Blank stored as null, padded note trimmed.
7. Pass. Number as note: 400 `Note must be text`, nothing saved.
8. Pass. Notes shown under the dates and the long word wraps (`review-e2e-1.png`). Desktop width only.
9. Pass. HTML escaped on the list and in the refilled form (`review-e2e-1.png`).
10. Not exercised end to end. The migration test in the trusted run covers it.
11. Pass. Line break (API) and NUL (form) refused, nothing saved.

Previous findings: the Name column is no longer squeezed (`review-e2e-1.png`); the hint shows at the note field (`review-e2e-2.png`).
