# Let people request half a day of leave (issue-5, #5)

## Problem

A leave request covers whole days only. Someone who needs just a morning or an afternoon off has to take a whole day.

## Goals

A request for one day can be for the morning or the afternoon, and counts as half a day.

## Non-goals

- Half days at the start or the end of a longer period.
- Hours.
- Public holidays.
- Checking for overlapping or repeated requests. There is no such check today and this change adds none.
- Editing or cancelling requests, and balances or totals of days.

## Design

### Input and rules

A request gets an optional field `dayPart` with the value `morning` or `afternoon`. `checkRequest` in `src/leave/rules.ts` owns the rules, so the form and the API behave the same.

- A missing or `null` `dayPart` means whole days, as today.
- Any other value than `morning` or `afternoon` is refused with `Part of the day must be morning or afternoon`.
- A `dayPart` with different first and last days is refused with `Half a day needs the same first and last day`.
- The existing rules stay. A half day on a Saturday or Sunday is still refused because the period has no working day.
- Order when several rules are broken: the date format and end-before-start checks come first, then the value of `dayPart`, then the same-day check, then the 366-day and working-day checks. So a half day from Saturday to Sunday gets the same-day message.

### Storage

A new migration `db/migrations/002_day_part.sql` adds a nullable column `day_part` to `leave_requests`, limited by a `CHECK` to `morning` and `afternoon`. Stored rows get `NULL`, which means whole days. `001_first.sql` is not edited.

`LeaveStore` writes and reads the column. `days` stays computed and not stored: 0.5 when `day_part` is set, otherwise the Monday to Friday count as today.

### API

`POST /api/requests` accepts `dayPart`. Every request returned by the API carries `dayPart`, which is `"morning"`, `"afternoon"` or `null`. The other fields do not change.

### Pages

- The new request form gets a labelled select "Part of the day" with the choices "Whole day" (the default, empty value), "Morning" and "Afternoon". The form route treats the empty value as no `dayPart`. It works without JavaScript.
- When the form is refused, it keeps the chosen part of the day along with the typed dates.
- On the list page a half-day request shows its date once followed by the part, for example `2027-01-04, morning`, and `0.5` as the days. Whole-day requests look as today.

### Documentation

The README section on pages and API describes `dayPart` and the half-day rule.

## Alternatives

- A boolean "half day" plus a separate part field: two fields that can contradict each other, so one optional field is used.
- A stored `days` column: it would duplicate what the dates and the part already say, against the current design where `days` is computed.
- A value `whole` as a stored default: `NULL` already means this for stored rows and needs no data change.
- Hiding or disabling the select by script when the two dates differ: the pages use no script, and the server message is enough.

## Acceptance criteria

1. `POST /api/requests` with `dayPart` set to `morning` or `afternoon` and the same working day as first and last day answers 201 with that `dayPart` and `days` equal to 0.5.
2. The new request form has a labelled field for the part of the day, and sending it with morning or afternoon stores a half-day request.
3. A request with no `dayPart` (API) or with "Whole day" chosen (form) is stored as whole days, with `dayPart` `null` and the same day count as today.
4. A half-day request whose first and last day differ is refused by the API and the form with status 400 and the message `Half a day needs the same first and last day`, and nothing is stored.
5. A `dayPart` other than `morning`, `afternoon`, `null` or absent is refused by the API with status 400 and a clear message, and nothing is stored. The form accepts the empty value as a whole day and refuses other unknown values.
6. A half-day request on a Saturday or Sunday is refused because the period has no working day.
7. The list page shows "morning" or "afternoon" next to the date of a half-day request and `0.5` as its days.
8. A database created before this change opens with the new migration, and its stored requests keep their day counts and have `dayPart` `null`.
9. A refused form shows the chosen part of the day still selected.

## Risks and rollback

- Database change: the migration only adds a nullable column and rewrites no data. The sandbox deploy starts with an empty temporary database, so upgrading a filled one is covered by a test only.
- Rollback: a plain revert is not enough for a database that already ran the migration. The server refuses to start when an applied migration file is missing. Revert the code but keep `002_day_part.sql`, or restore a copy of the database taken before the upgrade, which loses every request made since that copy. With the old code, stored half days show and count as one whole day.
- Migration number: another open change may also add a `002_` file. Two files with one number stop the server from starting, so whichever merges second must take the next free number before merge. A database that already ran the old name, for example a developer's local one, then refuses to start and has to be recreated or fixed by hand.
- API: responses gain the field `dayPart`. A client that rejects unknown fields would be affected.
- Totals: `days` can now be a fraction. 0.5 is exact in binary floating point.

## Assumptions

- The API field is named `dayPart` and the column `day_part`.
- `null` is accepted as "no part", so a returned value can be sent back.
- A half-day request shows its date once on the list page instead of "date to date".
- A morning and an afternoon request for the same day are both accepted, as repeated requests are today.

## Open questions

None
