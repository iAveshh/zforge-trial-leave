# End to end checks (issue-32)

Data: three requests added with `POST /api/requests` (all 201): person 2 on 2027-01-04, person 3 on 2027-01-05, person 2 on 2027-01-07.

1. Pass. `GET /` with `Cookie: act_as=2`: both rows of person 2 show "you" after the name.
2. Pass. Both rows have `class="mine"` and the served CSS gives `tr.mine` the background `#e8f1fb` on a white page. `review-e2e-1.png` shows only the unmarked page, since the screenshot command sends no cookie, so the marked look was not viewed.
3. Pass. The row of person 3 is unmarked. The same-name case cannot be made in the app (names are unique); it is covered by the test "matches by person id, not by name".
4. Pass. `GET /` without a cookie: no row marked (also `review-e2e-1.png`).
5. Pass. `GET /` with `act_as=99` and with `act_as=abc`: no row marked.
6. Pass. Same row order with and without `act_as=2`.
