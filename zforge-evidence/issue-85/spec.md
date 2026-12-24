# Fit the list page on a phone screen (issue-85, #85)

## Problem
On a screen 360 pixels wide the list page is wider than the screen and "Asked on" is cut off. It happens when a manager is acting (the Approve and Decline buttons are shown) and the list holds a request with a note and a half-day request. The list is a six-column table. Under 30rem it only gets a smaller font, less padding and a reserved width for Name; dates never break, so the columns together need more than the screen has.

## Goals
- The list page is no wider than a 360 pixel screen in the situation above.
- Every column's value stays readable, with no text cut off.
- At 900 pixels the page looks as it does now.

## Non-goals
- Removing columns or values.
- Changing other pages, including the table on a person's page.
- Changing the order, filtering, paging, decisions, API or CSV export.

## Design
At widths up to 30rem (480 pixels), each request in the list is shown as a stacked block, one value per line, instead of a row of six columns. The page then fits because no two columns have to share the width, whatever font the phone uses.

- `src/web/views.ts`: the list table gets `class="requests"`. No other markup changes.
- `src/web/html.ts`, all new rules inside the `@media (max-width: 30rem)` block and scoped to `.requests`:
  - the table, its head, body, rows and cells are laid out as blocks, with the row divider on the row, so the highlight of one's own requests still covers the whole request and no line is drawn under each value;
  - each cell is prefixed by CSS with its label: Name, Team, Dates, Days, Status, Asked on;
  - the header row becomes a wrapping line that keeps only the three sort links (Name, Dates, Days) after the words "Sort by". The Team, Status and Asked on headings are hidden there because every block carries those labels;
  - the text goes back to the normal size (1rem) and the reserved Name column width is switched off.
- The existing narrow-screen rules stay, so the table on a person's page is unchanged.
- The note, the "you" mark, the buttons and dates kept on one line work as before inside a block.

Repository type: a server-rendered web app. No database, API or configuration change.

Tests in `test/` check the class, that all new rules sit inside the narrow-screen block, and that the labels match the headings in column order. List-page assertions that look for a bare `<table>`, present or absent, are updated, so that the "no table" checks do not pass for the wrong reason.

## Alternatives
- Keep six columns and tighten padding and button spacing: the smallest change and the table stays a table. By estimate it fits with narrow fonts but not with wide ones (a date alone is about 70 pixels at 12 pixel text), and the tests cannot measure it.
- Keep six columns with still smaller text (about 11 pixels): likely fits, but works against "readable".
- Let the table scroll sideways: "Asked on" stays out of view.
- Let dates break: splits a date over two lines.

## Acceptance criteria
1. With a manager acting and a list holding a request with a note, a half-day request and a whole-week request, the page is not wider than a 360 pixel screen.
2. At 360 pixels each request shows its name, team, dates, days, status and asked-on date, each with its label, and any note and decision buttons.
3. At 360 pixels no text is clipped, hidden behind an edge or truncated, and each date stays on one line.
4. At 360 pixels the list can still be ordered by name, dates and days.
5. At 900 pixels the list page looks as it does now.
6. The table on a person's page looks as it does now at every width.

## Risks and rollback
- The tests can check only markup and CSS rules, not the layout. A person should look at the list page at 360 pixels (manager acting, the three requests) and at 900 pixels.
- Between 360 and 480 pixels the list changes from a table to blocks, and the page gets longer.
- Some browsers stop announcing a table to screen readers when it is laid out as blocks. The label on each value keeps its meaning, but table navigation by column may be lost on narrow screens.
- Widths just above 480 pixels keep the six-column table and are not covered by this ticket.
- Rollback: revert the commit; no data is affected.

## Assumptions
- Showing each request as a block on a phone is acceptable; "Every column stays readable" means every value stays visible and labelled, not that the six columns sit side by side.
- "A screen of 360 pixels" means a viewport 360 CSS pixels wide at the default text size.
- A long name, note or team wraps; team names are short, as in the seeded data.

## Open questions
- Would you rather keep six columns side by side on a phone, accepting smaller text and a fit that depends on the phone's font?
