# End to end checks (issue-32)

Data: three requests added with `POST /api/requests` (all 201): Ben 2027-01-04, Carla 2027-01-05, Ben 2027-01-07.

1. pass: `GET /` with `act_as=2` shows "you" after the name on both Ben rows.
2. pass: those rows have `class="mine"`, styled `#e8f1fb` on a white page (checked in the HTML and CSS, not visually).
3. pass: Carla's row is unmarked. The same-name case cannot be created in the app; it is covered by the unit test.
4. pass: `GET /` with no cookie marks no row (also `review-e2e-1.png`).
5. pass: `act_as=99` and `act_as=abc` mark no row.
6. pass: the row order is the same with and without `act_as=2`.
