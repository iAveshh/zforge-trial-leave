# End to end, issue-53

1. 90 days accepted: pass. `POST /api/requests` 2027-01-01 to 2027-03-31 returned 201; `GET /api/requests/1` returned 200.
2. 91 days refused, nothing stored: pass. `POST /api/requests` and form `POST /requests` returned 400; `GET /api/requests` returned `[]`.
3. Status 400 and message: pass. Both refusals carried `A request can cover at most 90 calendar days`.
4. Stored longer requests still show: not exercised with a longer request, because the app refuses to create one. The read paths were requested with the 90-day request: list (`review-e2e-1.png`), person page (`review-e2e-2.png`), calendar (`review-e2e-3.png`), CSV export and `GET /api/requests/1`. The longer case rests on the test `still shows everywhere`.
5. Documentation gives 90: not an app behaviour. Checked in `README.md` and `docs/api.md`.
