# Add an optional note to a request (issue-11, #11)

## Problem

People cannot say why they ask for leave. A request holds only a person, two dates and a status.

## Goals

- A person can add a short note when they ask for leave, in the form or through the API.
- The note is stored, returned by the API and shown on the list page.
- A note that is too long is refused with a clear message.
- A note is always shown as text, never as markup.

## Non-goals

- Editing or deleting a note later.
- Rich text, links or formatting in a note.
- Making the note required, searching or filtering by it, or hiding it from other people.

## Design

This is a TypeScript web app: one Node process, server-rendered HTML, a JSON API and SQLite.

**Database.** A new migration, `db/migrations/002_add_note.sql`, adds a nullable `note TEXT` column to `leave_requests`. Existing rows get `NULL`. `001_first.sql` is not edited.

**Rules** (`src/leave/rules.ts`). `checkRequest` also reads `note` and returns `string | null`:

- Absent or `null` gives `null`.
- Anything else that is not a string is refused: `Note must be text`.
- Surrounding white space is trimmed. An empty result gives `null`.
- A trimmed note that still holds a control character (Unicode category Cc, which includes line breaks, tabs and NUL) is refused: `Note must be a single line without control characters`. This keeps the note a single line in the API as in the form, and avoids a NUL cutting the stored text.
- The trimmed note may hold at most 200 characters, counted as Unicode code points, so an emoji such as 😀 counts as one. A longer one is refused: `Note can be at most 200 characters`. It is never cut short.

This one check serves both the form and the API.

**Storage** (`src/db/store.ts`). `LeaveRequest` gets `note: string | null`. The insert and the select include the column, so `POST /api/requests` and `GET /api/requests` return `note` on every request, as text or `null`.

**Form** (`src/web/views.ts`, `src/web/app.ts`). The new-request page gets a single-line text input with `id` and `name` `note`, labelled `Note (optional, at most 200 characters)`. `POST /requests` passes it to the store. When a request is refused for any reason, the form keeps the typed note along with the dates. The input has no `maxlength` attribute: browsers cut pasted text silently at that limit, and they count differently from the server.

**List page.** The note, when there is one, is shown on its own line under the dates in the same cell, so the table gets no extra column on a narrow screen. A long word without spaces wraps: the note gets its own `overflow-wrap: anywhere` rule, because the existing one covers only the first column. A request without a note looks as it does now.

**HTML safety.** The note goes through `escapeHtml` everywhere it is put into a page: the list and the refilled input. The stored value and the JSON value are not escaped.

**Docs.** The README's API row for `POST /api/requests` mentions the optional `note` and its limit. The example file name under "Add a migration" (`002_add_reason.sql`) moves to the next free number.

**Tests.** Cover the rules (absent, `null`, empty, white space only, trimming, 200 and 201 characters, emoji, control characters, non-string), the store, the API, the form (success, refusal, refilled value), escaping on the list and the form, and the migration on a database that already holds requests.

## Alternatives

- A `maxlength="200"` attribute on the input: stops long typing early, but truncates pasted text without a message, which works against "refused with a clear message".
- A multi-line `textarea`: the ticket asks for a text field, and line breaks would add questions about counting and display.
- A `CHECK` constraint on the column: a second copy of the limit that would need its own migration to change. The application is the only writer.
- A separate Note column on the list page: simpler markup, but five columns are tight on a 375 pixel wide screen.

## Acceptance criteria

1. The new-request form has a labelled text input named `note` that is not required, and a request sent without a note is saved.
2. A note of exactly 200 characters, counted as Unicode code points (200 emoji such as 😀 included), is accepted in the form and in the API.
3. A note of 201 characters sent through the form gets status 400, shows `Note can be at most 200 characters`, keeps the typed dates and note, and saves nothing.
4. A note of 201 characters sent to `POST /api/requests` gets status 400 with `{"error": "Note can be at most 200 characters"}` and saves nothing.
5. `POST /api/requests` and `GET /api/requests` return `note` for every request: the stored text, or `null` when there is none.
6. A note that is absent, `null`, empty or only white space is stored as `null`, and surrounding white space is trimmed from any other note.
7. A `note` in the API that is neither a string nor `null` gets status 400 with `{"error": "Note must be text"}` and saves nothing.
8. The list page shows the note of each request that has one, with a style rule that lets a long word without spaces wrap.
9. A note containing HTML, such as `<script>alert(1)</script>`, appears escaped on the list page and in the refilled form.
10. A database with requests from before this change starts, keeps them and returns `note: null` for them.
11. A note with a control character inside it, such as a line break or NUL, is refused with status 400 and `Note must be a single line without control characters`, and nothing is saved.

## Risks and rollback

- **Migration number.** Another change may also add a `002_` migration. Two files with one number stop the server from starting, and git does not report this as a conflict. Whichever change merges second must rename its not-yet-applied file to the next free number before merge.
- **Rollback.** Revert the code but keep `002_add_note.sql`. The server does not start when an applied migration is missing. The old code ignores the extra column, so it runs against the migrated database, and stored notes stay.
- **Privacy.** Everyone who can reach the server sees the list and the API, and the sign-in is a demo. A reason for leave can be personal, for example about health.
- **Injection.** The note is free text from users. It is escaped in HTML and passed to SQL as a bound parameter.
- **Very large bodies.** A request body over 16 KB still gets the existing 413 answer, not the note message.
- **Tier.** Medium, as given. The change is additive.

## Assumptions

- "At most 200 characters" means Unicode code points after trimming.
- A single-line field is enough.
- Everyone who sees the list may see the notes, as they see the requests.
- A `note` that is not text is an error, not ignored.

## Open questions

- Should the form tell people that others can see the note? This spec adds no such hint.
