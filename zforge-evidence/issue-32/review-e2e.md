# End to end checks, issue-32

Data: three requests added with `POST /api/requests` (each 201): Ben Okafor 2027-01-04, Carla Mendes 2027-01-05, Ben Okafor 2027-01-07.

1. "you" after the name on own rows: pass. `GET /` with `act_as=2`: both Ben rows carry the word.
2. Different background: pass. The same response has `class="mine"` on both rows and the `tr.mine` style. The marked view was not screenshotted, since the screenshot command takes no cookie.
3. Other rows unmarked: pass. The Carla row is plain. The same-name case rests on the test "matches by person id, not by name".
4. No cookie, nothing marked: pass. `GET /` without a cookie.
5. Unknown person, nothing marked: pass. `GET /` with `act_as=99` and with `act_as=abc`.
6. Same order: pass. The order matches with and without `act_as=2`.

Screenshot of the unmarked list: `review-e2e-1.png`.
