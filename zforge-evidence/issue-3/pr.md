# Add a team calendar page

## Why

The list of requests does not show at a glance who is away on which day.

## What changed

Planned, not built yet:

- A new page at `GET /calendar`, showing one month with the people away on each day, with links to the previous and next month.
- A month that is not real is refused with status 400 and a clear message.
- A "Calendar" link in the header of every page.
- A seven-column grid on wide screens and one row per day on phones.
- The README lists the new route.

## How verified

Not built yet. The plan: tests written first for the month functions, the overlap query and the page, then `npm test` and `npm run build`. The phone layout is checked through tests of the markup and CSS, and should also be looked at by a person at 375 pixels wide.

## Risk and rollback

Low to moderate: a read-only page with no schema change, no new dependency and no setting. The main risk is date handling at month and year ends. To roll back, revert the pull request.

## Out of scope

Changing leave from the calendar, a week view, public holidays and half days.
