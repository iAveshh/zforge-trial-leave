# Offer the leave as a calendar feed (issue-45)

## Why

People want to see leave in their own calendar program.

## What changed

Planned: a `GET /leave.ics` route that returns all requests as an iCalendar file with one all-day event each, titled with the person's name, with the exclusive end date, text escaping and line folding. The README and the API description will list the route. No schema change and no new dependency.

## How verified

Not built yet. Plan: unit tests for the calendar text (end date, escaping, folding, edge dates) and a test of the route, then `npm test` and `npm run build`.

## Risk and rollback

The feed needs no sign-in and shows the same names and dates as the existing list and API. Revert the change to roll back; no data is changed.

## Out of scope

Subscriptions per person, a link on the pages, access control, holidays and reminders.
