# End to end, issue-19

All requests went to the running app with `review http`.

1. Pass: identical, start, end, inside, around, first-day and last-day overlaps of 01-11..15 got 400 and were not stored.
2. Pass: the message named the stored dates; with two overlaps it named the earlier start (01-04..08).
3. Pass: another person's same dates got 201.
4. Pass: weekend-only shared days (01-08..10 stored, 01-09..12 asked) got 400.
5. Pass: 01-07..10 and 01-16..19 beside 01-11..15 got 201.
6. Pass: the API answered 400 with `{"error": "..."}`.
7. Pass: the form answered 400 with the message and the typed dates.
8. Pass (not live, no route sets `declined`): code and the trusted test results.
9. Pass: `pending` blocked live; other statuses and the declined mix by the trusted test results.

The list page (`review-e2e-1.png`) shows the accepted requests only.
