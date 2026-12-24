# Mark today in the calendar (issue-42, #42)

## Problem
The calendar page (`GET /calendar`) lists the days of a month, and nothing sets the present day apart. It is hard to find today in the month.

## Goals
- A reader of the calendar sees at once which day is today, in UTC.
- The mark shows both in the stacked list on a narrow screen and in the seven-column grid from 40rem.

## Non-goals
- Week numbers (out of scope in the ticket).
- Using the reader's local time zone.
- Marking today anywhere but the calendar page. The list page, the new request form, the JSON API and the CSV export stay as they are.
- Scrolling to today, or updating an open page at midnight.

## Design
This is a server-rendered web application; the change is in the calendar page only, with no database, API or configuration change.

- `src/web/app.ts`, route `GET /calendar`: read the clock once per request through the injected `now`, take its UTC date as `YYYY-MM-DD`, use it for the default month and the error page's current month as well, and pass it to `calendarPage`. Reading once keeps the shown month and the marked day consistent at midnight.
- `src/web/views.ts`: the day item whose `date` equals that value gets the extra class `today` and a visible text `Today` in its own element after the day label. The day label itself (for example `Wed 31`) is unchanged. No other day gets either.
- `src/web/html.ts`: a rule for `.day.today` with a solid 2px border in a colour that stands out from the 1px grey day borders (`#0b5cad`, the link colour). The two-class selector matters: the `.day` border in the wide-screen media query comes later and would override a one-class rule.
- A weekend that is today keeps the weekend background and also gets the word and the border.

Because the full date is compared, another month (including the same month of another year) marks nothing, with no separate month check.

In the narrow list the word takes its own place in the row, so the names on today's row start a little further right. That is accepted.

Tests (`test/calendar-page.test.ts`) check the class and the word on today only, and the border rule in the page's styles. The UTC test sets a time zone ahead of UTC, so that a local-time implementation fails it. The weekend case uses a server with its own clock.

## Alternatives
- Mark only with a border or a colour: rejected, the ticket asks for the word too, and colour alone is not readable by everyone.
- Mark in the browser with a script: rejected, the app renders on the server and the ticket asks for the UTC day, which the server already knows.
- Put the word inside the day label: rejected, the label column has a fixed width on narrow screens.
- Add `aria-current="date"` as well: not needed, the visible word is already read by screen readers.

## Acceptance criteria
1. On the calendar page of the month that holds the present UTC day, both with and without the `month` parameter, the item of that day shows the word `Today`.
2. That item has a border that sets it apart from the other days, on narrow screens and in the grid from 40rem.
3. No other day of that month shows the word `Today` or has the border.
4. The calendar page of any other month, including the same month of another year, shows no `Today` and no marked day.
5. The present day is taken in UTC: with the clock at `2027-03-31T23:30:00Z` the marked day is 31 March, whatever the server's time zone.
6. A present day that falls on a weekend is marked and keeps its weekend styling.

## Risks and rollback
- Low risk: presentation only, no data is read or written differently.
- A reader far from UTC may see a day marked that differs from their local date for some hours. The ticket asks for UTC.
- A CSS order or specificity mistake could hide the border on wide screens; a test checks the rule.
- Rollback: revert the pull request. There is no migration or stored state.

## Assumptions
- The word is shown as visible text, spelled `Today`.
- The colour and width of the border are a free choice.

## Open questions
None
