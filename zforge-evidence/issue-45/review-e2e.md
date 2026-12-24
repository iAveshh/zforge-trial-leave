# End to end checks, issue-45

Against the running app with `review http`. No screenshots: the route serves a calendar file, not a page. CR characters are not visible in the printed bodies, so CRLF rests on the tests.

1. Pass: `GET /leave.ics` answered 200, `text/calendar; charset=utf-8`, with the VCALENDAR frame, VERSION and PRODID.
2. Pass: after three `POST /api/requests`, three events with UIDs leave-1 to leave-3 and DTSTAMPs equal to `createdAt`; two reads agreed.
3. Pass: DTSTART;VALUE=DATE and SUMMARY matched each posted request.
4. Pass: 2027-12-31 gave DTEND 20280101; 2028-02-29 gave 20280301.
5. Pass (tests and code): names cannot be added through the app, so escaping was checked by the calendar tests; the seeded names came out unchanged.
6. Pass (tests and code): no seeded name is long enough to fold; checked by the folding tests.
7. Pass: the first `GET /leave.ics`, with no requests, answered 200 with no VEVENT.
8. Pass: 9999-12-27 to 9999-12-31 gave DURATION:P5D and no DTEND.
9. Pass (files): README.md and docs/api.md describe the route.

Also: `GET /leave.ics?personId=2` returned all three events. `HEAD /leave.ics` answered 404; the app routes by exact method.
