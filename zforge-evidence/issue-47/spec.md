# Answer a wrong method with 405 (issue-47, #47)

## Problem

The app answers 404 when a path exists but the method is wrong, for example `DELETE /api/requests`. The caller reads this as a missing path, although the path is served for `GET` and `POST`. `docs/api.md` states today that there is no 405.

## Goals

- A known path asked with a method it does not serve gets 405 with an `Allow` header naming the methods it does serve.
- Unknown paths keep their 404.

## Non-goals

- `HEAD` and `OPTIONS`: they keep the answers they get today, and `Allow` does not list them.
- Any change to answers for a supported method and path, including their 400, 403, 404, 409, 413 and 415 cases.
- Any other change to routing, such as accepting a trailing slash.

## Design

All changes to behaviour are in `src/web/app.ts`.

### Known paths

| Path | `Allow` |
|---|---|
| `/` | `GET` |
| `/calendar` | `GET` |
| `/requests/new` | `GET` |
| `/requests` | `POST` |
| `/act-as` | `POST` |
| `/export.csv` | `GET` |
| `/health` | `GET` |
| `/people/<segment>` | `GET` |
| `/requests/<segment>/decision` | `POST` |
| `/api/people` | `GET` |
| `/api/requests` | `GET, POST` |
| `/api/requests/<segment>` | `GET` |
| `/api/requests/<segment>/decision` | `POST` |

A path is known when it matches the shape the router already uses, without looking anything up and without checking the id: `DELETE /api/requests/999` and `DELETE /api/requests/abc` get 405, as does `DELETE /people/999`. A segment holds no `/`. It is non-empty, except in the two decision paths, where the router already accepts an empty one. The query string is not part of the path. A path that matches two shapes lists the methods of both (none does today).

### The answer

- When no route has answered, and the method is neither `HEAD` nor `OPTIONS`, and the path is known: status 405 with the `Allow` header.
- Under `/api/` the body is JSON `{"error":"Method not allowed"}`; elsewhere it is plain text `Method not allowed`. This follows the form of the two existing 404 answers.
- Everything else stays as it is, including both 404 forms.
- The request body is not read, as for today's 404. So a wrong method gets 405 whatever the size or type of its body.
- The request log records the 405 like any other status.

### Documentation

`docs/api.md` (the error table and the paragraph under it) and the README paragraph on unmatched requests say that a known path with another method gets 405 with `Allow`, and that `HEAD` and `OPTIONS` still get 404.

### Tests

`test/app.test.ts` covers every row of the table with its `Allow` value and body form. The existing cases that expect 404 for a wrong method on a known path change to 405: `GET /requests`, `POST /`, `POST /people/1`, `DELETE /api/requests`, `DELETE /api/requests/1` and the logged `POST /health`. The cases for unknown paths stay as they are. New cases also check that 404 answers carry no `Allow` header, that `HEAD` and `OPTIONS` on known paths keep their status without `Allow`, and that a wrong-method request changes no data and sets no cookie.

## Alternatives

- Replace the `switch` with one route table that holds both handlers and methods. `Allow` could then never drift from the routes, but it rewrites all of the routing for a small change.
- Answer 405 case by case inside each route. This spreads the method lists across the handler and is easy to miss for a new route.
- Chosen: a small list of path shapes and their methods, consulted only after no route has answered. Tests tie each row to the routes.

## Acceptance criteria

1. `DELETE /api/requests` answers 405 with `Allow: GET, POST` and the JSON body `{"error":"Method not allowed"}`.
2. For every path in the Design table, a method it does not serve, other than `HEAD` and `OPTIONS`, answers 405 with exactly the `Allow` value of that row.
3. A 405 under `/api/` has the content type `application/json; charset=utf-8` and the body `{"error":"Method not allowed"}`; any other 405 has `text/plain; charset=utf-8` and the body `Method not allowed`.
4. An unknown path, including a known path with an added trailing slash such as `/api/people/`, answers 404 with the same body as today and no `Allow` header, whatever the method.
5. `HEAD` and `OPTIONS` requests get the same status as today and no `Allow` header.
6. A request with a supported method and path is answered as before.
7. A wrong-method request changes no stored data and sets no cookie.
8. `docs/api.md` and the README describe the 405 answer and no longer say that there is none.

## Risks and rollback

- A client that relied on 404 for a wrong method now gets 405. This is the change the ticket asks for.
- The list of methods can drift from the routes when a route is added. The tests cover the current routes, not future ones.
- 405 without `HEAD` support is short of the HTTP standard for `GET` paths; the ticket leaves `HEAD` out.
- No database, migration, dependency or configuration change. Rollback is reverting the pull request.

## Assumptions

- "Known path" covers the HTML pages and form routes as well as the API.
- "A known path" means the path's shape, not whether the person or request it names exists.
- "Out of scope: HEAD and OPTIONS" means they behave as today.
- The body texts above are acceptable; the ticket names only the status and the header.

## Open questions

None
