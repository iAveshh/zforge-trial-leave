# Add the type of leave (issue-34, #34)

## Problem

A leave request holds a person, two dates and a status. Nothing says why the person is away, so holiday and sick leave look the same in the database, in the API and on the list page.

## Goals

- Every request has a type: `holiday`, `sick` or `other`.
- Requests that exist before this change are `holiday`.
- The form lets a person choose the type, with `holiday` chosen at the start.
- The API accepts an optional `type`, returns it, and refuses other values.
- The list page shows the type, so the kinds of leave can be told apart.

## Non-goals

- Rules that depend on the type (limits, approval, counting of days).
- Changing the type of a request that already exists.
- Filtering or sorting by type.
- Changes to the sign-in or to who can see which requests.

## Design

### Database

A new migration `db/migrations/002_add_leave_type.sql` adds one column to `leave_requests`:

```sql
ALTER TABLE leave_requests
  ADD COLUMN type TEXT NOT NULL DEFAULT 'holiday' CHECK (type IN ('holiday', 'sick', 'other'));
```

The default gives existing rows the value `holiday`; no separate data step is needed. `001_first.sql` is not edited.

### Rules and storage

- `src/leave/rules.ts` holds the one list of types and the matching TypeScript type. `checkRequest` returns `type` with the other three fields.
- A `type` that is absent means `holiday`. Any other value that is not exactly one of the three strings is refused with `Type must be holiday, sick or other`. This includes `null`, an empty string, other capitals (`Sick`), surrounding spaces and non-strings.
- The type is checked after the checks on the dates and the period, and before the check that the person exists. The order of the existing errors does not change.
- `src/db/store.ts` writes the type with a bound parameter, selects it, and puts `type` on `LeaveRequest`.

### API

- `POST /api/requests` takes an optional `type`. A refused value is answered with 400 and `{"error": "Type must be holiday, sick or other"}`, and nothing is stored.
- The request object, from both `POST` and `GET /api/requests`, has a `type` field.

### Pages

- The new-request form has a labelled `select` named `type` with the options `holiday`, `sick` and `other`, with `holiday` selected at the start.
- When the form is shown again after an error, the chosen type stays selected. If the value sent is not one of the three, `holiday` is selected.
- A form post with no `type` field is stored as `holiday`, as in the API. A form post with another value is answered with 400 and the error message.
- The list page gets a `Type` column between `Name` and `Dates`. The page must still fit a 375 pixel wide screen.

### Documentation

`docs/api.md` describes the new request field, the response field, the new error in its place in the order, and `type` in the examples. The `POST /api/requests` line in `README.md` mentions the optional `type`, and the example file name under "Add a migration" moves from `002_add_reason.sql` to `003_add_reason.sql`.

## Alternatives

- **A separate table of types with a foreign key.** Lets types be added as data, but the ticket fixes three values and has no rules per type. Not chosen.
- **A column with no `CHECK`, validated only in code.** Makes adding a type later easier, but the database could then hold other values. Not chosen. Adding a type later needs a migration that rebuilds the column or table.
- **Refusing a request without a type.** Would break existing API callers; the ticket says the field is optional.
- **Storing the type but not showing it on the list.** Would leave the problem in the ticket visible on the pages.

## Acceptance criteria

1. After the migration runs on a database made by the previous version, every existing request has the type `holiday`, and its other fields are unchanged.
2. `POST /api/requests` with `type` set to `holiday`, `sick` or `other` answers 201 with that `type`, and `GET /api/requests` returns the same value.
3. `POST /api/requests` without `type` answers 201 with `type` equal to `holiday`.
4. `POST /api/requests` with any other `type` (including `null`, `""`, `"Sick"` and a number) answers 400 with `{"error": "Type must be holiday, sick or other"}` and stores nothing.
5. The new-request form has a labelled type field with the options `holiday`, `sick` and `other`, and `holiday` is selected at the start.
6. Sending the form with a chosen type stores that type; sending it without a `type` field stores `holiday`.
7. Sending the form with a value outside the three answers 400, shows the error message, keeps the typed dates and stores nothing.
8. When the form is shown again after another error, the chosen type is still selected.
9. The list page shows the type of each request in a `Type` column.
10. `docs/api.md` and `README.md` describe the optional `type` field, and `docs/api.md` also the returned field and the new error.
11. A `POST /api/requests` with a bad `type` and a bad date answers with the date error; with a bad `type` and a `personId` that no person has, it answers with the type error.
12. The list page has no horizontal scrolling on a 375 pixel wide screen. This is judged from the CSS and the table markup, and in a browser where one is available; names can still wrap.

## Risks and rollback

- **Rolling back the code.** The server does not start when an applied migration file is missing. A plain revert of the whole change would therefore stop a database that already ran `002`. Revert the code but keep `002_add_leave_type.sql`: the old code inserts without a type, so the column default applies, and it selects named columns, so the extra column is ignored.
- **Migration number.** If another change that adds a migration numbered `002` is merged first, the server refuses to start with both files. The change merged second must take the next free number before it is merged, unless its file has already been applied somewhere.
- **Sensitive data.** Whether someone was sick is health information. The list and the API are open to anyone who can reach the server, and the sign-in is a demo. This is acceptable only with made-up people; real use would need real access control first.
- **Narrow screens.** A fifth column makes the table tighter at 375 pixels. The build should keep names able to wrap and adjust the CSS if needed.
- **Tests.** The existing test that expects `checkRequest` to return exactly three fields changes to include `type`.
- **API callers.** Responses gain a field; requests without `type` behave as before. A caller that already sent an unrelated `type` value, which was ignored until now, would get 400.

## Assumptions

- The list page should show the type. The ticket's criteria do not say so, but its problem statement implies it.
- Types are shown as the stored words (`holiday`, `sick`, `other`), like the status.
- `null` counts as another value and is refused; only a missing `type` means `holiday`.
- Everyone who can see the list can see the type, as with the rest of a request.

## Open questions

- Should `sick` be hidden from other people once there is a real sign-in?
