# Sign in with a password

## Why

Anybody can act as anybody: a header picker decides who a visitor is and the API accepts any person.

## What changed

Planned:

- People sign in with a name and a password; passwords are stored as salted scrypt hashes.
- Sessions are kept in the database, with sign-out and a 7 day lifetime.
- Pages and API need a session, and a person can ask only for their own leave.
- A new command lets the person who runs the server set passwords.
- A form or API post sent from another origin is refused.
- The person picker is removed.
- A new database migration, and updated README and API description.

## How verified

Not built yet. The plan is tests for sign-in, refused access, sessions, the password command and restart, then the test suite and the build.

## Risk and rollback

High. Nobody can sign in until passwords are set, and API clients without a session are refused. The app has no TLS and no limit on wrong passwords. To roll back, revert the code but keep the new migration file, or the server will not start.

## Out of scope

Password reset and change by the user, sign-up, manager rights, TLS, two-factor sign-in, rate limiting.
