# Show when a request was made on the list page (issue-12, #12)

## Problem
The list page shows who asked for leave, for which dates, how many days and the status, but not when the request was made.

## Goals
- The list page shows the date each request was created.
- The table stays readable on a page 375 pixels wide.

## Non-goals
- Times of day and time zones.
- Changing the order of the list, or sorting or filtering by the creation date.
- Changing the database schema, the JSON API or the new request form.

## Design
The data exists already: `leave_requests.created_at` is stored as a UTC timestamp `YYYY-MM-DDTHH:MM:SSZ` and reaches the page as `LeaveRequest.createdAt`. No migration or store change is needed.

- `src/web/views.ts`: add a last column headed `Asked on`, after `Status`. Each cell holds the first ten characters of `createdAt` (the UTC date), escaped, inside the existing `date` class so the date never breaks across lines.
- `src/web/html.ts`: make room on narrow screens. With two unbreakable dates per row (in `Dates` and in `Asked on`), the `Name` column, which may break anywhere, would be squeezed until names break in the middle of words. Add a rule for narrow screens (for example `max-width: 30rem`) that makes the table text smaller (by estimate `0.8rem` or less), and tighten cell padding there if needed. The headings and the word `to` may wrap between words; dates stay whole. No horizontal scrolling and no hidden or truncated text.
- Tests in `test/`: cover the new heading, the date-only cell and the narrow-screen style. The date test uses a creation date that differs from the start and end dates and checks that no time is shown. The evidence records that the 375 pixel layout was not checked automatically.

## Alternatives
- Only add the column and leave the styles alone: smallest change, but by estimate it leaves the `Name` column too narrow at 375 pixels.
- Stack each row as a card on narrow screens: more room, but more markup and CSS than one column justifies.
- Let the table scroll sideways: text would be out of view at 375 pixels.
- Put the date under the name instead of in a column: the ticket asks for a column.

## Acceptance criteria
- The list page table has a column headed `Asked on`.
- Each row shows in that column the UTC date on which its request was created, as `YYYY-MM-DD`, with no time.
- On a page 375 pixels wide the table fits without horizontal scrolling and no text is clipped, hidden or truncated.
- On a page 375 pixels wide each date stays on one line, and names made of words as short as those of the seeded people do not break in the middle of a word.

## Risks and rollback
- Layout cannot be measured by the tests, which can only check the markup and the CSS rules. The person reviewing should look at the list page at 375 pixels.
- Widths depend on the device font, so the narrow-screen sizes need some spare room.
- Smaller table text on narrow screens is a little harder to read.
- Rollback: revert the pull request. No data or schema changes.

## Assumptions
- "The date the request was created" is the UTC date, matching how the app handles dates. Near midnight it can differ from the requester's local date.
- The new column goes last.
- "Without cutting text" means nothing is clipped or hidden, and words and dates are not split. A slightly smaller table font on narrow screens is acceptable.

## Open questions
None
