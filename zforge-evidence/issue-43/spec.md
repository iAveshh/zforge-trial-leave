# Show public holidays in the calendar (issue-43, #43)

## Problem

The calendar page (`GET /calendar`) lists people as away on a public holiday. `namesAway` in `src/leave/calendar.ts` hides people at weekends only, so a request that spans a holiday puts its person on that day. The holidays are already listed in `src/leave/holidays.ts` and are not counted as leave days, so the calendar disagrees with the count.

## Goals

- A public holiday on the calendar shows its name and nobody as away.
- A holiday looks different from a weekend day, and from an ordinary day, without relying on colour.

## Non-goals

- Holidays per country (excluded by the ticket).
- Changing the holiday list, how leave days are counted, which requests are accepted, the "Coming public holidays" list, the API or the CSV export.

## Design

The repository is a server-rendered web app, so the change is in the rules and the HTML page. No database, API or dependency change.

- `src/leave/holidays.ts`: add a lookup of the holiday name for an ISO date. It reads `HOLIDAYS` by default and takes a list as an optional argument, as `countLeaveDays` does, so tests can use their own dates.
- `src/leave/calendar.ts`: `namesAway` returns nobody on a holiday, as it does at a weekend. A calendar day carries the holiday name when it has one.
- `src/web/app.ts`: fill the holiday name when it builds the month.
- `src/web/views.ts`: a holiday day gets the class `holiday` and shows the escaped name in place of the list of people.
- `src/web/html.ts`: give a holiday day a thick double border on all sides. A weekend keeps its shaded background and has no such border. The rule must also win in the 7-column layout from 40rem, where `.day` sets its own border. The name wraps inside a narrow column.

`namesAway` and the holiday name of a day come from the same lookup, so the two cannot disagree. The holiday style must be more specific than `.day` (for example `.day.holiday`), and the border at least 3px, so both lines show.

Verification: tests check the class names and the CSS text, including that the holiday rule wins in the wide layout. A weekend holiday is tested with a test list for the lookup and a made-up Saturday passed to the page. The look in both layouts is checked in a rendered browser where one is available; otherwise the pull request says it was not.

The visible name is real text, so it also tells a holiday apart for screen readers and in print. A holiday that falls on a weekend shows its name and keeps both markings.

## Alternatives

- Only print the name, with no styling: already distinct without colour, but easy to miss in a month grid.
- A second background colour: rejected, the ticket asks for a difference that does not depend on colour.
- An icon or symbol before the name: needs a text alternative and adds nothing over the name and the border.

## Acceptance criteria

1. On `/calendar`, each listed public holiday in the shown month shows its name on its day.
2. A listed public holiday shows no people, also when a request with any status covers it.
3. The days before and after a holiday inside the same request still show the person, unless they are a weekend or another holiday.
4. A holiday day has a double border that neither a weekend day nor an ordinary day has, in both the stacked layout and the 7-column layout.
5. A holiday that falls on a weekend shows its name and no people, and has the holiday border.
6. A day that is not a holiday shows no holiday name and no holiday marking.

## Risks and rollback

- Existing tests rely on 1 January 2027, which is a listed holiday: in `test/calendar-page.test.ts` one expects a person on that day and one expects its exact class list, and in `test/calendar.test.ts` one expects a person on it. They must be updated on purpose.
- The calendar no longer shows who asked for leave across a holiday on that day; the request list still shows the whole period.
- Rollback: revert the pull request. No data changes.

## Assumptions

- "Public holiday" means the entries of `src/leave/holidays.ts`, the same for everyone.
- "Looks different, also without colour" is met by the name plus a border style; no legend is needed.
- No current holiday falls on a weekend, so criterion 5 is checked with a test list of dates.

## Open questions

None
