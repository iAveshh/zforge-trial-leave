# End to end checks, issue-19

Requests sent with `zforge review http` to the running app, which started with an empty database.

1. Pass: seven overlap shapes (identical, start, end, inside, around, first day, last day) against 01-11..15 answered 400 and none was stored.
2. Pass: the message named the stored dates; with two overlaps it named the earlier start (01-04..08), although it was stored second.
3. Pass: another person with the same dates got 201.
4. Pass: a weekend-only shared period (01-08..10 stored, 01-09..12 asked) answered 400.
5. Pass: 01-07..10 and 01-16..19 next to 01-11..15 answered 201.
6. Pass: the API answered 400 with `{"error": "..."}`.
7. Pass: the form answered 400 with the message and the typed dates.
8. Pass, from code and trusted tests only: no route can set `declined`, so it was not exercised on the app.
9. Pass: `pending` blocked on the app; other statuses and the mixed declined case from the trusted tests only.

Screenshot of the list after these requests: `review-e2e-1.png`.
