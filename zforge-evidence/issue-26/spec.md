# Show the days left on the person page (issue-26, #26)

## Problem

A person cannot see how many days of holiday they have left this year. The person page (`GET /people/<id>`) shows the role and the requests. The yearly allowance is stored and returned by `GET /api/people`, but the person page does not show it.

## Goals

- The person page shows the allowance, the holiday days asked for in the current year (UTC) and the days left.
- Only leave of the type `holiday` counts against the allowance, and the page says that sick and other leave do not.
- A request across a year end counts only its days in the current year.
- Declined and cancelled requests do not count.
- Days left below zero are shown and marked.
- The count per person, type and year is the one the report page already has in `src/leave/report.ts`. No second count is written.

## Non-goals

- Moving unused days to the next year.
- Refusing or warning about a new request that goes over the allowance.
- Editing the allowance.
- Showing other years, or different allowances per year or per leave type.
- Showing these figures anywhere else (list, calendar, new request form, CSV export, JSON API).
- Changing what the report page shows.
- Any database migration.

## Design

**Count.** The person page takes the current year's days of type `holiday` for this person from the count in `src/leave/report.ts` (`leaveReport(year, people, requests)`). That file is on the default branch (report page, ticket 35) and not yet on this pull request's branch, so the branch must contain the default branch before the build. The reviewer at the design checkpoint read it on the default branch and found that it already follows every rule below, so no change to it is expected. The plan confirms this.

The figure "asked for" follows these rules:

| Case | Counts |
| --- | --- |
| Type `holiday`, status `pending` or `approved` | yes |
| Type `sick` or `other` | no |
| Status `declined` or `cancelled` | no |
| Request across a year end | only its days from 1 January to 31 December of the year |
| Whole days | Monday to Friday without the listed public holidays (`countLeaveDays`) |
| Half day dated in the year | 0.5 |

If the plan finds a difference after all, it adapts the shared function so that the report page's figures stay as they are. It does not copy the counting into a second place.

Days left is the person's `allowanceDays` minus the days asked for. It is not stored.

**Current year** is the UTC year of the app's clock (the `now` function that `createApp` already takes), read once per page.

**Page.** Between the role and the list of requests, the person page shows three labelled figures that name the year, for example:

- Allowance: 25
- Holiday asked for in 2026: 7.5
- Days left: 17.5

A short line under them says: only holiday counts against the allowance, sick and other leave do not; pending and approved requests count, only their days in that year.

The figures are shown also when the person has no requests (0 asked for, days left equal to the allowance).

**Below zero.** When days left is less than 0, the figure is marked in words as well as in style, for example `-2 (over the allowance)`, so that the mark does not depend on colour. Exactly 0 is not marked.

The list of requests is unchanged. It still shows every type and status, and its Days column shows the count of the whole request, so the column does not add up to "asked for".

The README row for `GET /people/<id>` is updated.

## Alternatives

- Count all leave types against the allowance (the previous draft). Rejected by the requester: only holiday counts.
- Write a separate counting function for the person page. Rejected by the requester: the report page already counts per person, type and year, and two counts could disagree.
- Count only approved requests. Rejected: the ticket says "asked for" and leaves out only declined and cancelled.

## Acceptance criteria

1. The person page shows the person's allowance, the holiday days asked for in the current UTC year and the days left (allowance minus days asked for), and names that year.
2. The person page says that only holiday counts against the allowance and that sick and other leave do not, and that pending and approved requests count, only with their days in that year.
3. Pending and approved requests of type holiday count towards the days asked for.
4. Requests of type sick or other change neither the days asked for nor the days left.
5. Declined and cancelled requests do not count.
6. A holiday request that starts in the previous year or ends in the next one counts only its Monday to Friday, non-holiday days that fall in the current year.
7. A request with no day in the current year does not count.
8. A half-day holiday request in the current year counts 0.5.
9. With no counting requests, the page shows 0 asked for and days left equal to the allowance.
10. Days left below zero is shown as a negative number with a text mark saying it is over the allowance; zero or more has no mark.
11. The year follows the app's clock in UTC: at 2026-12-31T23:59:59Z it is 2026, and at 2027-01-01T00:00:00Z it is 2027.
12. The person page gets its count from `src/leave/report.ts`, and the figures of the report page are unchanged.
13. The README description of the person page mentions the three figures and that only holiday counts.

## Risks and rollback

- The person page and the report page share one count, so a later change to it affects both.
- The pull request branch is behind the default branch and must be brought up to date before the build.
- The public holiday list starts in 2027, so for 2026 no day is left out as a holiday. A holiday later added to the list lowers the figures of existing whole-day requests; a half day on that date still counts 0.5.
- The new figures can be seen by anyone who can open the app, like the requests and allowance already shown (the sign-in is a demo).
- Application type: a server-rendered page of one Node process. No schema, API or configuration change.
- Rollback: revert the pull request; no data needs to be restored.

## Assumptions

- "Days asked for" means pending plus approved requests of type holiday.
- "Current year" is the calendar year in UTC, and the person's whole allowance applies to it.
- The figures belong to the person whose page is shown, whoever is acting.
- `src/leave/report.ts` on the default branch still counts as described under Design when the build starts.

## Open questions

None
