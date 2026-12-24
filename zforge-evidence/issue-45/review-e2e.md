# End to end checks (issue-45)

Requests were sent to the running app with `review http`.

1. Pass. `GET /leave.ics`: 200, `text/calendar; charset=utf-8`, VCALENDAR frame with VERSION and PRODID. CRLF bytes are checked by the tests.
2. Pass. Pending and approved requests each gave one event; the declined and cancelled ones dropped out; UIDs stayed the same; no STATUS.
3. Pass. Start dates and titles match, including morning and afternoon.
4. Pass. Month end, year end and 29 February gave the next day as DTEND.
5. Pass. The comma in a half-day title is escaped. Names cannot be set through the app, so the other characters were checked by the tests.
6. Pass. No long name can be set through the app; checked by the tests and `src/leave/feed.ts`.
7. Pass. With no requests: 200 and no VEVENT.
8. Pass. The app refuses such a request now (date limits), so checked by the test and `src/leave/feed.ts`.
9. Pass. Read `README.md` and `docs/api.md`.

Also: `POST /leave.ics` answered 405 with `Allow: GET`. A query string (`?personId=2`) was ignored.
