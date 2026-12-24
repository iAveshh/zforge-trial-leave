# Show the days left on the person page (issue-26, #26)

## Problem

A person cannot see how many days of leave they have left this year. The person page (`GET /people/<id>`) shows the role and the requests. The yearly allowance is stored and returned by `GET /api/people`, but no page shows it.

## Goals

- The person page shows the allowance, the days asked for in the current year (UTC) and the days left.
- A request across a year end counts only its days in the current year.
- Declined and cancelled requests do not count.
- Days left below zero are shown and marked.

## Non-goals

- Moving unused days to the next year.
- Refusing or warning about a new request that goes over the allowance.
- Editing the allowance.
- Showing other years, or different allowances per year or per leave type.
- Showing these figures anywhere else (list, calendar, new request form, CSV export, JSON API).
- Any database migration.

## Design

**The rule** is a plain function in `src/leave/`. It takes a person's requests and a year, and returns the days asked for in that year:

- A request counts unless its status is `declined` or `cancelled`. Both statuses exist, and the overlap rule already excludes the same two. So `pending` and `approved` requests count.
- All leave types (`holiday`, `sick`, `other`) count.
- A request of whole days counts the days of its period that lie from 1 January to 31 December of the year, by the existing rule (`countLeaveDays`: Monday to Friday, without the listed public holidays).
- A half day counts 0.5 if its date is in the year, else 0.
- A request with no day in the year counts 0.

Days left is the person's `allowanceDays` minus that sum. It is not stored.

**Current year** is the UTC year of the app's clock (the `now` function that `createApp` already takes), read once per page.

**Page.** Between the role and the list of requests, the person page shows three labelled figures that name the year, for example:

- Allowance: 25
- Asked for in 2026: 7.5
- Days left: 17.5

They are shown also when the person has no requests (0 asked for, days left equal to the allowance).

**Below zero.** When days left is less than 0, the figure is marked in words as well as in style, for example `-2 (over the allowance)`, so that the mark does not depend on colour. Exactly 0 is not marked.

The list of requests is unchanged: its Days column still shows the count of the whole request, so for a request across a year end the column does not add up to "Asked for". A short line says that "Asked for" counts pending and approved requests, only their days in that year.

The README row for `GET /people/<id>` is updated.

## Alternatives

- Count only approved requests. Rejected: the ticket says "asked for" and leaves out only declined and cancelled.
- Sum in SQL. Rejected: weekends, holidays and half days are already handled in `src/leave/`, and the page already loads the person's requests.
- Count only `holiday` requests against the allowance. Not chosen: the ticket makes no difference between types. See Open questions.

## Acceptance criteria

1. The person page shows the person's allowance, the days asked for in the current UTC year and the days left (allowance minus days asked for), and names that year, with a line saying that pending and approved requests count, only their days in that year.
2. Pending and approved requests of every type count towards the days asked for.
3. Declined and cancelled requests do not count.
4. A request that starts in the previous year or ends in the next one counts only its Monday to Friday, non-holiday days that fall in the current year.
5. A request with no day in the current year does not count.
6. A half-day request in the current year counts 0.5.
7. With no counting requests, the page shows 0 asked for and days left equal to the allowance.
8. Days left below zero is shown as a negative number with a text mark saying it is over the allowance; zero or more has no mark.
9. The year follows the app's clock in UTC: at 2026-12-31T23:59:59Z it is 2026, and at 2027-01-01T00:00:00Z it is 2027.
10. The README description of the person page mentions the three figures.

## Risks and rollback

- Sick and other leave reduce the days left. A team that gives sick leave outside the allowance would read a figure that is too low.
- The public holiday list starts in 2027, so for 2026 no day is left out as a holiday. A holiday later added to the list changes the figures of existing requests.
- The new figures can be seen by anyone who can open the app, like the requests and allowance already shown (the sign-in is a demo).
- Application type: a server-rendered page of one Node process. No schema, API or configuration change.
- Rollback: revert the pull request; no data needs to be restored.

## Assumptions

- "Days asked for" means pending plus approved requests, of all types.
- "Current year" is the calendar year in UTC, and the person's whole allowance applies to it.
- The figures belong to the person whose page is shown, whoever is acting.

## Open questions

- Should sick or other leave count against the allowance? This spec counts them.
