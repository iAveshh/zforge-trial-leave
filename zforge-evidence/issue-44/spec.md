# Show half days in the calendar (issue-44, #44)

## Problem

The calendar shows a person with half a day off as away for the whole day. The request already stores which half (`dayPart`: `morning`, `afternoon` or `null` for whole days), but `namesAway` in `src/leave/calendar.ts` ignores it.

## Goals

- On the calendar, a person away for half a day shows as the name with "morning" or "afternoon".
- A person with both halves on one day shows once, without those words.

## Non-goals

- The list page (excluded by the ticket).
- Booking rules, the API, the CSV export and the stored data.
- Which statuses the calendar counts.

## Design

The change is in the calendar's month rules, `src/leave/calendar.ts`:

- `Absence` gains `dayPart` (`morning`, `afternoon` or `null`). The requests the store already returns carry it, so no query or route changes.
- `namesAway` collects, per person and day, the parts covered by every request that includes the day.
  - Any whole-day request, or both a morning and an afternoon request: the name alone.
  - Only morning requests: `<name>, morning`.
  - Only afternoon requests: `<name>, afternoon`.
- The comma form matches how the list page writes a half day (`2027-01-04, morning`).
- Which words a person gets does not depend on the order of the requests. People are sorted by name before the words are added, so the order of names stays as it is today.
- Weekends still show nobody.

`src/web/views.ts` already escapes each entry as a whole and needs no change. `README.md` gets a short note that the calendar marks half days.

## Alternatives

- **Return the name and the part separately and format in the view.** Allows styling the word, which the ticket does not ask for, and changes the `CalendarDay` shape. Rejected as more than needed.
- **Write `Name (morning)`.** Equally readable, but differs from the list page.
- **Leave declined requests out of the calendar.** Would avoid the case under Risks, but changes who is shown, which the ticket does not ask for. Left as an open question.

## Acceptance criteria

1. On a weekday covered only by a person's morning request, the calendar shows that person once as `<name>, morning`.
2. On a weekday covered only by a person's afternoon request, the calendar shows that person once as `<name>, afternoon`.
3. On a weekday covered by both a morning and an afternoon request of one person, the calendar shows the name once, without "morning" or "afternoon", whichever request comes first.
4. On a weekday covered by a whole-day request of a person, the calendar shows the name alone, also when a half-day request of that person covers the same day.
5. Two requests for the same half of one day show the person once with that half.
6. Names on a day stay in alphabetical order of the name, and a name holding HTML is still shown as text.
7. The list page shows the same content as before.

## Risks and rollback

- **A declined half counts.** The calendar counts every status, and this spec keeps that. A declined morning followed by a new afternoon request shows the name alone, as if the person were away all day. A declined half-day on its own shows with its half.
- **Both halves are rare.** A second request for a day is refused unless the first one is declined, so through the app both halves of one day occur only that way. Data stored before that rule may also hold both. Tests for criteria 3 and 4 need the plain function or a declined request.
- **Longer entries** may wrap onto a second line in the seven-column grid. The existing styles already wrap long names.
- **Repository type**: a web app. No migration, no setting, no new dependency, no deploy change.
- **Rollback**: revert the pull request. No stored data changes.

## Assumptions

- "Both halves on one day" is judged across all of a person's requests that cover the day, whatever their status, as the calendar does today.
- "Without the words" means the plain name, the same as a whole day.
- The words are lower case, in English, after a comma.

## Open questions

- Should declined requests be left off the calendar? Until then, a declined half still counts, including towards "both halves".
- Should a person be able to book the other half of a day they already have half off? Today that is refused. It would be a separate change.
