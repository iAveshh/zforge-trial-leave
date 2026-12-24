# Make the calendar print on one page (issue-46, #46)

## Problem

Printing the calendar page takes two sheets and includes the site header.

## Goals

- A printed month fits on one sheet.
- The printout has no header and no links.
- The printed month is a grid of seven columns.

## Non-goals

- A PDF or any other export.
- Any change to how the calendar looks on screen.
- A print layout for the other pages.

## Design

A CSS-only change to the inline styles in `src/web/html.ts`. No markup, route, data or dependency changes.

1. **Seven columns on paper.** The grid rules now apply only from a width of 40rem, so a narrower printable area gets the stacked list. Widen that query to `@media (min-width: 40rem), print`, so print always uses the same grid and Monday-first column placement.
2. **Hide the header and the links.** In a new `@media print` block placed after the grid block, hide the month links (`.months`) and, on the calendar page only, the site header (`body:has(.calendar) header`). The header holds the navigation links and the "Acting as" form. These are all the links on the calendar page. Keep the two hiding rules separate, so a browser without `:has` still hides the month links.
3. **Fit one sheet.** In the same print block, lift the 40rem width cap on `main` and `footer` (`max-width: none`) so the columns use the paper width. Make the day cells compact, starting from 0.75rem text, 0.2rem padding and a 3.5rem minimum height, reduce the spacing around the page content and the title, and avoid splitting a day cell across sheets.

The month title and the version footer stay on the printout.

## Alternatives

- **A separate print page or a print button:** more code and a new link, when the browser's own print command is enough.
- **A separate copy of the grid rules inside `@media print`:** duplicates the column rules, which could then drift apart.
- **Scaling the whole page down (`zoom` or `transform`):** behaves differently between browsers and makes text hard to read.
- **A body class set by the calendar page instead of `:has`:** works in older browsers, but changes the shared page function and the markup for one rule.

## Acceptance criteria

1. When the calendar page is printed, the site header, including its navigation links and the "Acting as" form, is hidden.
2. When the calendar page is printed, the previous and next month links are hidden.
3. When printed, the month is a grid of seven columns, Monday first, also when the printable width is under 40rem.
4. A month spanning six weeks (for example August 2027), with three people whose names are at most 20 characters away on every weekday, prints on one sheet of A4 or Letter, portrait or landscape, at default margins and 100% scale.
5. The screen layout does not change at any width: every new or widened style rule takes effect on screen exactly as before.
6. Printing any other page, including the calendar's invalid-month error page, still shows its header.

## Risks and rollback

- **Busy months:** many people away on the same day, or very long names, make rows taller and can push the month onto a second sheet. CSS cannot guarantee one sheet for any amount of content without hiding names, which this change does not do.
- **Verification:** automated tests can check the style rules but not the paper result. Criterion 4 needs a print preview by a person, or a browser check if the verify stage has one that can emulate print.
- **Older browsers:** without `:has`, the site header still prints.
- **Rollback:** revert the commit. There is no data or schema change.
- **Tier:** medium is appropriate.

## Assumptions

- "The header" means the site header, not the month title, which is kept so the sheet says which month it shows.
- "The links" means the navigation links and the previous and next month links.
- "One page" means one sheet under the conditions in criterion 4.
- Weekend shading may be left out by the browser's default of not printing backgrounds. The day labels still say Sat and Sun.

## Open questions

- Should a month with more than three people away on a day also be forced onto one sheet, for example by shortening the list of names? This spec assumes not.
