# Sign in with a password (issue-39, #39)

## Problem

Anybody can act as anybody. The header picker and the `act_as` cookie decide who a visitor is, `POST /api/requests` takes any `personId`, and nothing is asked before reading the pages or the API.

## Goals

- People sign in with a name and a password.
- Passwords are stored in the database, only as salted hashes.
- A signed-in person can act only as themselves, on the pages and on the API.
- Nothing is open to a visitor who has not signed in, apart from signing in and out and the health check.

## Non-goals

- Password reset or password change by the user (out of scope in the ticket).
- Sign-up, adding or removing people.
- New rights for managers, or approving requests.
- TLS, two-factor sign-in, single sign-on, API keys.
- Rate limiting and account lockout.

## Design

No new dependency: hashing and random tokens come from `node:crypto`.

### Data

A new migration, `db/migrations/002_sign_in.sql`, adds:

- `people.password_hash TEXT`, empty (NULL) for every existing person. A person without a password cannot sign in.
- a table `sessions` with the SHA-256 of the session token (primary key), `person_id` and `expires_at`.

No password and no hash is committed to the repository.

### Passwords

- Hashed with scrypt (N=2^15, r=8, p=3, with `maxmem` raised to fit), a random 16-byte salt each, stored with the parameters in one string and compared with `timingSafeEqual`. The asynchronous form is used so that a sign-in does not block other requests.
- A password has 8 to 128 characters (Unicode code points) and is used exactly as typed.

### Giving people a password

The person who runs the server uses a new command, `node dist/set-password.js "Asha Verma"`, against `DATABASE_FILE`. It reads the password from standard input (not from the command line, and without echo on a terminal), stores the hash and ends that person's sessions.

- One trailing line break (LF or CRLF) is not part of the password. Input with any other line break is refused.
- It exits non-zero, changing no password or session, for an unknown name, a password of the wrong length or a database file that does not exist (so a mistyped path does not make a new database).
- It prints which database file it changed.
- It applies pending migrations as the server does. Both set a SQLite busy timeout, so the command can run beside the server.

### Sign-in and sessions

| Route | Behaviour |
|---|---|
| `GET /sign-in` | form with a name field and a password field; 303 to `/` when already signed in |
| `POST /sign-in` | form fields `name` and `password`. Success: 303 to `/` and the session cookie. Failure: 401 with the form, the typed name kept and the message `Wrong name or password` |
| `POST /sign-out` | deletes the session, clears the cookie, 303 to `/sign-in` |

- The name is trimmed and then matched exactly. An unknown name, a person without a password and a wrong password give the same answer, and each does the work of one hash.
- The token is 32 random bytes in a cookie `session` with `Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`. A session ends after 7 days, or on sign-out. Signing in replaces the session the browser already had. Expired rows are deleted at sign-in.
- Sessions are in the database, so they survive a restart.

### Access

- Open without a session: `GET /sign-in`, `POST /sign-in`, `POST /sign-out`, `GET /health`.
- Other known pages and form routes: 303 to `/sign-in`, and nothing is saved.
- Known `/api/*` routes: 401 with `{"error": "Sign in first"}`. API clients sign in with `POST /sign-in` and send the cookie.
- Unknown routes stay 404.
- A `POST` whose `Origin` header is present and does not name the same host and port as the `Host` header gets 403 and changes nothing. A request without `Origin` (such as from curl) is accepted.
- `POST /requests` saves for the signed-in person.
- `POST /api/requests` keeps its `personId` field. The body is first checked as today (400). A body that passes and names anyone else, including an id nobody has, then gets 403 `{"error": "You can only ask for your own leave"}`.
- Every signed-in person still sees all requests and all people, as today. The password hash appears in no page or API answer.
- The sign-in page shows no names of people. All shown text, including a typed name, is HTML-escaped.
- The "Acting as" picker, `POST /act-as` and the `act_as` cookie are removed. The header shows who is signed in and a "Sign out" button.

The README (including the "demo, not security" paragraph, how to set passwords and the route table), `docs/api.md` and the tests are updated to match.

## Alternatives

- Signed cookie without a session table: needs a secret to configure and cannot be ended by sign-out. Rejected.
- The browser's built-in HTTP authentication: it has no real sign-out and sends the credentials with every request. Rejected.
- A first visit where each person chooses their password: anybody could claim any name, which is the problem in the ticket. Rejected.
- Demo passwords seeded by the migration: credentials in the repository. Rejected.
- A library such as bcrypt or argon2: a new runtime dependency when scrypt is built in. Rejected.

## Acceptance criteria

1. With a password set, `POST /sign-in` with the right name and password answers 303 to `/` with a `session` cookie that has `HttpOnly`, `SameSite=Lax`, `Path=/` and `Max-Age=604800`.
2. A wrong password, an unknown name and a person without a password each answer 401 with the same message and set no cookie.
3. The database holds no password and no session token in plain text, and two people with the same password have different stored values.
4. Without a valid session, `GET /`, `GET /requests/new` and `POST /requests` answer 303 to `/sign-in`, and no request is saved.
5. Without a valid session, `GET /api/people`, `GET /api/requests` and `POST /api/requests` answer 401 with a JSON error, and no request is saved.
6. A signed-in person's form submission is saved for that person, whatever other cookies or form fields are sent.
7. `POST /api/requests` with a valid body naming another person answers 403 and saves nothing; naming oneself answers 201.
8. After `POST /sign-out`, the old cookie value is refused.
9. A session older than 7 days is refused.
10. A session still works after the server restarts.
11. `POST /act-as` answers 404, and no page has a picker to choose a person.
12. The set-password command stores a password piped to it, with or without a trailing line break, that then works on the sign-in form, and ends that person's earlier sessions.
13. The set-password command exits non-zero and changes no password or session for an unknown name, a password shorter than 8 or longer than 128 characters, or a database file that does not exist.
14. `GET /health` answers 200 without a session.
15. No page or API answer contains a password hash.
16. The sign-in page labels both fields, uses a password input for the password, shows no name of any person and escapes a typed name it shows again.
17. Signing in again from the same browser makes the previous session cookie invalid.
18. A `POST` with an `Origin` of another host or port answers 403 and changes nothing.
19. Every page for a signed-in person shows their name and a "Sign out" button.

## Risks and rollback

- **Breaking change.** After deploy nobody can sign in until the operator sets passwords, and API clients without a session get 401.
- **No TLS.** The app serves plain HTTP, so on any address other than the local one, passwords and cookies can be read on the network. The cookie has no `Secure` flag for the same reason. Put a TLS proxy in front before exposing it. The README will say so.
- **Guessing.** There is no rate limit or lockout; only the cost of scrypt slows guesses, and many sign-ins at once use CPU and memory.
- **Proxy and Origin check.** A proxy in front must pass the `Host` header through, or every browser form is refused.
- **Shared cookies.** Browsers do not separate cookies by port, so other services on the same host receive the session cookie.
- **Migration number.** If another change adds a `002_` migration first, this one must take the next free number before merge; the server does not start with two of the same number.
- **Rollback.** Reverting the whole change would delete the migration file, and the server does not start when an applied migration is missing. Revert the code and keep the migration file; the extra column and table are then unused. Reverting also reopens the open access.
- **Review tools.** The automatic end-to-end review only builds and starts the app, so it may have no password to sign in with; signed-in behaviour is then judged from the tests.

## Assumptions

- The people are the six already in the database (and any added by hand); a name is their `name` column.
- The person who runs the server may set and replace passwords with the command. This is an operator tool, not the password reset the ticket leaves out.
- Seeing everyone's leave requests after sign-in stays as it is.
- The app is used locally or behind a proxy that provides TLS.

## Open questions

- Is a command run by the operator the right way to hand out the first passwords?
- Should this change include a limit on repeated wrong passwords, or is that a later ticket?
- Should a manager be able to add a request for someone else? This spec says no.
