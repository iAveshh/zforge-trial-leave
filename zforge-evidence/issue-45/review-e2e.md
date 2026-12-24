# End to end, issue-45

Requests sent with `review http` to the running app.

- AC1 pass: GET /leave.ics answered 200, `text/calendar; charset=utf-8`, calendar frame with VERSION and PRODID. CRLF was checked in code and tests.
- AC2 pass (as the spec is written): 3 stored requests, 3 events with distinct UIDs and DTSTAMP equal to createdAt. Stability over two reads is covered by the app test.
- AC3 pass: all-day events with the posted start dates and names.
- AC4 pass: 2027-12-31 gave 20280101; 2028-02-29 gave 20280301.
- AC5 not exercised live (no route adds names); unit tests passed.
- AC6 not exercised live (same reason); unit tests passed.
- AC7 pass: empty database gave 200 with no VEVENT.
- AC8 not exercised live (POST of 9999-12-31 answered 400, over 730 days ahead); unit test passed.
- AC9 pass: the docs match the responses seen.

Outside the criteria: after request 1 was declined and request 2 cancelled, both were still in the feed, against the answer to d-1 (finding f-1). A morning request appeared as a whole day (decision d-2).

Screenshot: review-e2e-1.png (the new request form; the feed has no page of its own).
