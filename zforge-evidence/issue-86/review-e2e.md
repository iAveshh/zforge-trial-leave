# End to end checks, issue-86

Requests were sent to the running app with `review http`. Screenshots: `review-e2e-1.png` (list), `review-e2e-2.png` (calendar), both as the default employee.

| AC | Result | Evidence |
| --- | --- | --- |
| 1 | pass | API: person 1 morning 201, afternoon 201, 0.5 days each |
| 2 | pass | API: person 2 afternoon 201, morning 201 |
| 3 | pass | API: repeated morning and afternoon 400 |
| 4 | pass | API: half days inside a whole week and a whole day 400 |
| 5 | pass | API: whole week and whole day over a morning half 400 (afternoon variant from the tests) |
| 6 | pass | API: morning, afternoon, whole day and week over both halves 400 |
| 7 | pass | API: partial whole-day overlap 400, declined half re-added 201, other person accepted |
| 8 | pass | Form: 303, 303, then 400 for the same half; API: 201 then 400 |
| 9 | pass | Read README.md and docs/api.md; test/docs.test.ts passed |

Also checked: the manager's list page names the half in the button labels; the calendar lists a person with both halves once (`review-e2e-2.png`).
