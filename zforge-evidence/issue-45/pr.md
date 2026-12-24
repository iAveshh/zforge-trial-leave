# Offer the leave as a calendar feed

## Why

People want to see leave in their own calendar program.

## What changed

A new route, GET /leave.ics, returns every leave request of all people as an iCalendar file, one all-day event each, titled with the person's name. The end date is the day after the last day of leave; a request ending on 9999-12-31 carries a duration instead. Names are escaped and long lines are folded without splitting a character. The text is built by a pure function in src/leave/feed.ts. The README and docs/api.md describe the route. No schema change and no new dependency.

Not done yet: the owner decided (d-1) that declined and cancelled requests are to be left out of the feed, with pending and approved ones kept and no status line. The code, spec, README and docs/api.md still include every request. Do not merge before this is applied.

For the owner to decide: half a day of leave appears in the feed as a whole day, with nothing saying it is half a day.

## How verified

npm test (859 tests passed) and npm run build passed on the code with main merged in.

- AC1: test/app.test.ts "serves every request of everyone as a calendar"; test/feed.test.ts "writes one all-day event inside the calendar, every line ending with CRLF" - passed
- AC2: test/app.test.ts "serves every request of everyone as a calendar"; test/feed.test.ts "keeps one event per request, in the order of the list" - passed
- AC3: test/feed.test.ts "writes one all-day event inside the calendar, every line ending with CRLF" - passed
- AC4: test/feed.test.ts "ends the day after the last day across %s" (month end, year end, 29 February) - passed
- AC5: test/feed.test.ts "escapes backslashes, semicolons, commas and every kind of line break in a name", "removes other control characters but keeps tabs", "does not let a name add a property or an event" - passed
- AC6: test/feed.test.ts "leaves a line of 75 octets whole", "folds a longer line into lines of at most 75 octets, the space included", "never splits the character %s" - passed
- AC7: test/app.test.ts "serves a calendar without events when there are no requests"; test/feed.test.ts "writes a calendar without events for no requests" - passed
- AC8: test/feed.test.ts "gives a duration to an event ending on the last date there is" - passed
- AC9: manual check, read the README.md and docs/api.md changes - passed

Also tested: another method on /leave.ics answers 405 (test/app.test.ts, "answers 405 on %s, allowing %s").

Not verified: the feed was not imported into a real calendar program. The security review was done by hand; no scanner was run.

## Risk and rollback

The feed needs no sign-in and shows names and dates that the list and API already show. Calendar programs may copy them to their provider, and a revert does not remove those copies. With no requests the calendar has no component, which the standard does not allow, so a strict program might refuse it. If the database is recreated, event ids repeat. Revert the change to roll back; no data is changed.

## Out of scope

Subscriptions per person, a link on the pages, access control, holidays and reminders.
