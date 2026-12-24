# Make the calendar print on one page

## Why

Printing the calendar takes two sheets and includes the site header.

## What changed

Print styles only, in the inline styles of the web pages. No markup, route, data or dependency changes.

- The seven-column, Monday-first grid now also applies when printing, at any paper width.
- On the printed calendar the site header and the month links are hidden.
- On paper the calendar uses the full width, with compact day cells, title and spacing. A day cell is not split across sheets.
- The month title and the version footer stay on the printout. Screen layout and other pages are unchanged.
- Main is merged in, so holidays and the today marker are on the printed month too.

## How verified

On the merged code `npm test` and `npm run build` passed: 835 tests, including 4 from this change in the calendar page tests. These 4 check the style rules on the served page, not a printed sheet.

- AC1: test/calendar-page.test.ts "hides the month links and the calendar page header on paper only" (style rule only) - passed
- AC2: test/calendar-page.test.ts "hides the month links and the calendar page header on paper only" (style rule only) - passed
- AC3: test/calendar-page.test.ts "uses the grid on paper at any width", with the existing Monday-first grid test - passed
- AC4: manual print preview of August 2027, three people away every weekday, A4 and Letter, portrait and landscape - not verified
- AC5: test/calendar-page.test.ts "hides the month links and the calendar page header on paper only", and review of the diff - passed
- AC6: test/calendar-page.test.ts "leaves the header of other pages on paper" - passed

Before merging, please check the August 2027 print preview at default margins and 100% scale. A4 landscape is the tightest case.

## Risk and rollback

- A day with many people away, or very long names, can still push the month onto a second sheet.
- When today falls in the printed month, its week can be one line taller.
- The "Skip to content" link prints if it has keyboard focus at the moment of printing.
- A browser without support for the CSS `:has` selector prints the header and keeps the narrow page width and normal spacing, so a busy six-week month could spill onto a second sheet. The month links are still hidden.
- Roll back by reverting the commits of this change. There is no data change from it.

## Out of scope

A PDF or other export, print layouts for other pages and any change on screen.
