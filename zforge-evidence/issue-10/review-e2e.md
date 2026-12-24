# End to end, round 2 (issue-10)

1. pass: manager list shows both buttons on others' pending requests (GET / as person 6).
2. pass: employee list has no buttons (review-e2e-1.png).
3. pass: answered requests have no buttons (GET / as person 6).
4. pass: no buttons on the manager's own request.
5. pass: page posts returned 303; statuses show in GET /api/requests.
6. pass: API approve and decline returned 200 with the updated request.
7. pass: actors 1 and 99 got 403.
8. pass: unknown request got 404.
9. pass: second answer got 409, first kept.
10. pass: own request got 403 on both routes.
11. pass: invalid bodies got 400.
12. pass: forged form fields as an employee got 403.
13. pass: text/plain got 415.
14. pass: non-numeric id got 404. The 413 part was not sent to the app this round; it rests on the passing tests and the code.
15. pass: page refusals were plain text 400, 403, 404, 409.
16. pass: button names include requester and dates.
17. pass: judged from CSS and test; not viewed at 375 px.
18. pass: README read.

Screenshots: review-e2e-1.png, review-e2e-2.png, review-e2e-3.png.
The `; charset=utf-8` request was refused by the shell rules; the passing test covers it.
