# End to end: issue-28

Requests went to the running app through `review http`. Three requests were added first (persons 2, 4 and 1). No screenshots: the change is to the JSON API only.

| AC | Result | What was exercised |
|---|---|---|
| 1 | pass | `?team=Maple`: 200, persons 1 and 2 by start date; `?team=Cedar`: 200, person 4 only |
| 2 | not exercised | needs two query parameters; judged from code and the test "combines team with personId" |
| 3 | not exercised | needs two query parameters; judged from code and the same test |
| 4 | pass | `Birch`, empty, `maple`, `%20Maple`, `Maple%20`: each 200 `[]` |
| 5 | pass | `?personId=abc`: 400 with the message. The case with `team` was judged from code and tests |
| 6 | pass | no parameters: all three; `?personId=2`: that person's one request |
| 7 | not exercised | documentation; read `docs/api.md` and `README.md` |
| 8 | not exercised | needs two query parameters; judged from code and the test "takes the first team when it is given twice" |

Counts: 4 passed, 0 failed.
