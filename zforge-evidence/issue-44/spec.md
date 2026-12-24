# Show half days in the calendar (issue-44, #44)

## Problem

The calendar shows a person with half a day off as away for the whole day. The request already stores which half (`dayPart`: `morning`, `afternoon` or `null` for whole days), but `namesAway` in `src/leave/calendar.ts` ignores it. It also counts declined requests, so it shows people as away for leave that was refused.

## Goals

- On the calendar, a person away for half a day shows as the name with "morning" or "afternoon".
- A person with both halves on one day shows once, without those words.
- Declined requests are left off the calendar. Pending and approved requests stay.

## Non-goals

- The list page (excluded by the ticket).
- Booking the other half of a day a person already has half off. It has its own ticket, #86.
- Booking rules, the API, the CSV export and the stored data.
- Marking on the calendar whether a request is pending or approved.

## Design

The change is in the calendar's month rules, `src/leave/calendar.ts`:

- `Absence` gains `dayPart` (`morning`, `afternoon` or `null`) and `status`. The requests the store already returns carry both, so no query or route changes.
- `namesAway` skips every request whose status is `declined`.
- It then collects, per person and day, the parts covered by the remaining requests that include the day.
  - Any whole-day request, or both a morning and an afternoon request: the name alone.
  - Only morning requests: `<name>, morning`.
  - Only afternoon requests: `<name>, afternoon`.
- The comma form matches how the list page writes a half day (`2027-01-04, morning`).
- Which words a person gets does not depend on the order of the requests. People are sorted by name before the words are added, so the order of names stays as it is today.
- Weekends still show nobody.
- The doc comment of `namesAway`, which says every status counts, is updated.

`src/web/views.ts` already escapes each entry as a whole and needs no change. `README.md` gets a short note that the calendar marks half days and leaves out declined requests.

## Alternatives

- **Filter declined requests in the store query.** `listRequestsBetween` would do it, but the rule would then sit apart from the other calendar rules and could not be tested with the plain function. Rejected.
- **Return the name and the part separately and format in the view.** Allows styling the word, which the ticket does not ask for, and changes the `CalendarDay` shape. Rejected as more than needed.
- **Write `Name (morning)`.** Equally readable, but differs from the list page.

## Acceptance criteria

1. On a weekday covered only by a person's morning request, the calendar shows that person once as `<name>, morning`.
2. On a weekday covered only by a person's afternoon request, the calendar shows that person once as `<name>, afternoon`.
3. On a weekday covered by both a morning and an afternoon request of one person, neither declined, the calendar shows the name once, without "morning" or "afternoon", whichever request comes first.
4. On a weekday covered by a whole-day request of a person that is not declined, the calendar shows the name alone, also when a half-day request of that person covers the same day.
5. Two requests for the same half of one day, neither declined, show the person once with that half.
6. Names on a day stay in alphabetical order of the name, and a name holding HTML is still shown as text.
7. The list page shows the same content as before.
8. A declined request adds nothing to the calendar: a person whose only requests on a day are declined is not shown, and a declined request does not change how that person's other requests on the day are shown. Pending and approved requests are shown.

## Risks and rollback

- **The calendar shows fewer people than before.** Past and future declined requests, whole days included, disappear from it. This is what was asked. They stay on the list page, in the API and in the CSV export.
- **Both halves cannot be booked through the app today.** A second request for a day is refused unless the first one is declined, and declined ones are now left out. Criteria 3 and 5, and the half-day case of criterion 4, therefore apply to data stored some other way, and to later booking rules (#86). They are tested with the plain function.
- **Longer entries** may wrap onto a second line in the seven-column grid. The existing styles already wrap long names.
- **Repository type**: a web app. No migration, no setting, no new dependency, no deploy change.
- **Rollback**: revert the pull request. No stored data changes.

## Assumptions

- "Both halves on one day" is judged across a person's pending and approved requests that cover the day.
- "Without the words" means the plain name, the same as a whole day.
- The words are lower case, in English, after a comma.

## Open questions

None
