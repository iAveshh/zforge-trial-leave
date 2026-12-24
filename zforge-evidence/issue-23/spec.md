# Show the status as a coloured label (issue-23, #23)

## Problem

On the list page every status is plain text in the same colour, so pending, approved and declined requests cannot be told apart at a glance.

## Goals

- Show each status on the list page as a label with its own colour and its word.
- Keep every label readable, with a text contrast of at least 4.5 to 1.
- Show a status the page does not know in a neutral colour.

## Non-goals

- Icons.
- Changes to the status values, the database, the rules for answering a request, the JSON API or the CSV export.
- Labels on other pages (the calendar shows no status), or sorting and filtering by status.
- A dark theme.

## Design

The repository is a server-rendered web app, so the change is in the HTML and CSS only.

- In `src/web/views.ts` the Status cell wraps the word in a label: `<span class="status status-pending">pending</span>`. The word stays as stored and is still HTML-escaped. The Approve and Decline form stays after the label in the same cell.
- The class comes from a fixed list of the known statuses (`pending`, `approved`, `declined`). The stored value is never put into the class attribute. Any other value, including names such as `constructor`, gets `status-unknown`. The database column accepts any text, so this case can happen.
- In the styles of `src/web/html.ts`, `.status` sets the shape (padding, rounded corners) and each of the four classes sets both the text and the background colour. The three known labels do not break across lines; the unknown label may wrap (`overflow-wrap: anywhere`), so a long stored value cannot push the table off a narrow screen:

| Class | Text | Background | Look |
|---|---|---|---|
| `status-pending` | `#7a4d00` | `#fdf0c8` | amber |
| `status-approved` | `#14532d` | `#dcfce7` | green |
| `status-declined` | `#8a1c13` | `#fde2e0` | red |
| `status-unknown` | `#364152` | `#e4e7eb` | grey |

- A label has its own background, so its contrast is the same on a plain row and on a highlighted "you" row.
- Tests compute the contrast ratio (the WCAG relative luminance formula) from the colours in the served styles. All existing assertions in `test/app.test.ts` that expect the bare word in the cell (such as `<td>pending</td>` and `<td>approved</td>`) are updated to the new markup.

## Alternatives

- Colouring only the word, without a background: the colour is harder to see in small text, and the contrast would depend on the row colour.
- Colouring the whole row: this would clash with the highlight of the chosen person's own rows.
- Building the class from the stored value: shorter, but it puts database text into an attribute and leaves unknown values without a style.

## Acceptance criteria

1. On the list page, a pending, an approved and a declined request each show their status word inside a label with the class for that status.
2. The pending, approved, declined and unknown labels each have a text colour and a background colour that differ from those of the other three.
3. For each of the four labels, the contrast ratio between its text and background colour is at least 4.5 to 1.
4. A request with any other stored status shows that word, HTML-escaped, in the neutral (`status-unknown`) label.
5. A manager still sees the Approve and Decline buttons for another person's pending request, after the label in the same Status cell.

## Risks and rollback

- Risk is low: only markup and CSS of one page change, with no data change or migration. The tier stays as given.
- On a 375 pixel wide screen the label padding makes the Status column slightly wider. The padding is kept small; the review checks this from the CSS.
- People who cannot tell the colours apart, and printouts or forced-colour modes that drop them, still have the word.
- Rollback: revert the pull request. Nothing stored changes.

## Assumptions

- "The list page" is the request list at `/`.
- The words stay as they are today, in lower case.
- The choice of amber, green, red and grey is acceptable.
- A stored status always has some text; the app never writes an empty one.

## Open questions

None
