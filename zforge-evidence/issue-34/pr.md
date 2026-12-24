# Add the type of leave

## Why

Holiday and sick leave looked the same: a request did not say what kind of leave it was.

## What changed

- A migration adds a type to each request: holiday, sick or other. Existing requests become holiday.
- The new-request form has a type field with holiday chosen at the start. The chosen type stays selected after an error.
- The API takes an optional type, returns it and refuses other values with 400.
- The list page has a Type column, and its table text is smaller on narrow screens.
- The API description and the README describe the field.

## How verified

The tests (139) and the build passed. No browser check was done. The security review was done by hand: the security-review command was not permitted, and no scanner or dependency audit was run.

- AC1: test/migrate.test.ts "gives the requests of the previous version the type holiday and changes nothing else" - passed
- AC2: test/app.test.ts "adds and returns the type %s" - passed
- AC3: test/app.test.ts "adds a request without a type as holiday" - passed
- AC4: test/app.test.ts "refuses the type %j and stores nothing" - passed
- AC5: test/app.test.ts "offers the three types with holiday chosen" - passed
- AC6: test/app.test.ts "stores the form sent with %j as %s" - passed
- AC7: test/app.test.ts "refuses the form type %j and keeps the dates" - passed
- AC8: test/app.test.ts "keeps the chosen type after another error" - passed
- AC9: test/app.test.ts "shows the type of each request in a column that fits a narrow screen" - passed
- AC10: test/docs.test.ts "describes the request field, the response field and the error in docs/api.md" and "mentions the optional type in the README" - passed
- AC11: test/app.test.ts "reports one error for a bad type with %j" - passed
- AC12: manual check of the CSS and table markup, without a browser; the test only checks that the style rule is present - passed

## Risk and rollback

The change adds a database column. To roll back, revert the code but keep the migration file, because the server does not start when an applied migration is missing. Another change with a migration numbered 002 would have to take the next free number.

Whether someone was sick is health information. Anyone who can reach the server sees it, and the sign-in is only a demo, so use it with made-up people only. A caller that already sent an unrelated type value would now get 400.

## Out of scope

Rules that depend on the type, changing the type of an existing request, and filtering or sorting by type.
