# End to end, issue-45

Data: requests 1-7 created through `POST /api/requests`; 2 approved, 6 declined, 7 cancelled.

1. Status, type, frame: pass. `GET /leave.ics` 200, `text/calendar; charset=utf-8`; CRLF judged from the code and the app test.
2. One event per pending or approved request: pass. Events for 1-5 only, unique UIDs, same over two reads, DTSTAMP = createdAt, no STATUS.
3. All-day, start date, title: pass. Half days are `Carla Mendes\, morning` and `Elin Haugen\, afternoon`; `review-e2e-1.png` shows the calendar page wording.
4. Exclusive DTEND: pass. Month end, year end and 29 February.
5. Escaping: pass. Unit tests and code; no route adds a name, only the title comma was seen live.
6. Folding: pass. Unit tests and code.
7. Empty calendar: pass. Read before any request was created.
8. 9999-12-31: pass. Unit test and code.
9. Documentation: pass. `README.md` and `docs/api.md`.

Also: `?personId=2` returned the same feed; `POST /leave.ics` answered 405 with `Allow: GET`.

The spec's "Open questions" entry reads "None" and records the answers to d-1 and d-2, so no new decision is raised.
