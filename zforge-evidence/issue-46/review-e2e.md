# End to end, issue-46

Requests sent to the running app. The tools cannot emulate print, so print behaviour is judged from the served CSS.

1. Header hidden on paper: pass (served CSS only). `GET /calendar?month=2027-08` 200.
2. Month links hidden on paper: pass (served CSS only). Same request.
3. Seven columns, Monday first: pass (served CSS and markup). Same request; `review-e2e-1.png` shows the grid on screen.
4. One sheet of A4 or Letter: not exercised. It needs a print preview by a person.
5. Screen layout unchanged: pass at desktop width (`review-e2e-1.png`); narrow widths judged from the CSS.
6. Other pages keep their header: pass (served markup). `GET /` 200, `GET /requests/new` 200, `GET /calendar?month=bad` 400.
