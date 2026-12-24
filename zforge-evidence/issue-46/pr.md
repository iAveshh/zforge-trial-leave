# Make the calendar print on one page

## Why

Printing the calendar takes two sheets and includes the site header.

## What changed

Planned, not built yet: print styles only.

- The seven-column grid also applies when printing.
- The site header and the month links are hidden on the printed calendar.
- Day cells and spacing are more compact on paper, so a month fits on one sheet.

## How verified

Not built yet. The plan is to test the style rules on the served calendar page, run the existing tests and build, and check a print preview for a six-week month.

## Risk and rollback

A day with many people away can still push the month onto a second sheet. Browsers without support for the CSS `:has` selector still print the header. Roll back by reverting the commit.

## Out of scope

A PDF, print layouts for other pages and any change on screen.
