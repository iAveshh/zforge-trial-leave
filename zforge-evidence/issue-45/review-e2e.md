# End to end, issue-45

Data: requests added through POST /api/requests; 2 approved, 4 declined, 5 cancelled.

1. Pass: GET /leave.ics answered 200 with text/calendar; charset=utf-8 and the calendar frame. CRLF is covered by test/app.test.ts.
2. Pass: events for requests 1, 2 and 3 only; no STATUS; same UIDs on a second read.
3. Pass: all-day events with the start date and the name. The half day is titled without its part (finding f-2, against decision d-2; review-e2e-1.png shows the calendar page's title).
4. Pass: DTEND across a year end and 29 February.
5. Pass (unit tests only): no route adds a name.
6. Pass (unit tests only): no route adds a long name.
7. Pass: empty calendar before any request.
8. Pass (unit test only): POST with 9999-12-31 answers 400, so it cannot be tried live.
9. Pass (files read): README.md and docs/api.md describe the route.
