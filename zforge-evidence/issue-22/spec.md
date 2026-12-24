# Let a person cancel their own pending request (issue-22, #22)

## Problem

A person who no longer needs leave cannot take the request back. It stays `pending`, shows them as away on the calendar and stops them from asking again for any of the same days.

## Goals

- A person can cancel their own pending request from the list page.
- A cancelled request keeps its row, with the status `cancelled`.
- Cancelling somebody else's request or a request that is not pending is refused (403 and 409).

## Non-goals

- Cancelling approved (or declined) leave.
- Undoing a cancellation, deleting or editing a request.
- Recording when a request was cancelled, or giving a reason.
- Notifying anyone.
- Changing how declined requests are treated (they stay on the calendar, as today).
- Real sign-in or CSRF protection; the sign-in stays a demo.

## Design

### Rule

All rules live in one new store method, `cancelRequest(requestId, actorId)`, next to `answerRequest` in `src/db/store.ts`. Checks run in this order, and a refusal is thrown as the existing `DecisionError`:

| Check | Status | Message |
|---|---|---|
| `actorId` is a positive whole number | 400 | `actorId must be a positive whole number` |
| the request exists | 404 | `No such request` |
| the request belongs to `actorId` | 403 | `You can only cancel your own request` |
| the request is `pending` | 409 | `Only a pending request can be cancelled` |

The change itself is one conditional update (`... WHERE id = ? AND status = 'pending'`), so an answer and a cancellation cannot both succeed. The role does not matter: a manager can cancel their own request and nobody else's. An `actorId` that no person has owns no request and gets 403.

### Routes

- `POST /requests/<id>/cancel`, for the button. The actor is the person acted as, never a form field. Success redirects (303) to `/`; a refusal is plain text with its status; an id that is not a positive whole number is 404.
- `POST /api/requests/<id>/cancel` with `{"actorId": 1}`, matching the decision route: the same order of checks for body size (413), content type `application/json` (415), path id (404) and body (400), then the rules above. Success is 200 with the updated request object.

### List page

In the status cell, a form with one Cancel button appears when the request is `pending` and belongs to the person acted as (the person shown in the header, also before anyone has been picked). Its accessible name says which request it cancels, as the Approve and Decline buttons do. It works without client-side script.

### What a cancelled request affects

- Overlap check: a cancelled request no longer blocks a new request for the same days (excluded together with `declined`).
- Calendar: a cancelled request no longer shows the person as away. Every other status still does.
- List page, `GET /api/requests`, `GET /api/requests/<id>` and CSV export: the request stays and shows `cancelled`.
- Decision routes: a cancelled request cannot be answered (409, as for any request that is not pending). Their message stays `The request is already answered`.

No migration is needed: `status` is a text column with no constraint on its values.

### Documentation

`README.md` (route table, overlap rule, what managers and people can do, calendar) and `docs/api.md` (status values, error table, overlap cause, the new route).

## Alternatives

- Delete the request: rejected, the ticket says it stays in the list.
- Add `cancelled` to the decision route: rejected, that route is for managers and refuses a person's own request.
- Page route only, no JSON route: smaller, but every other action on a request has both.
- Keep cancelled requests on the calendar and in the overlap check: rejected, the person would still look away and could not ask for those days again.

## Acceptance criteria

1. The list page shows a Cancel button on each pending request of the person acted as, and on no other request (not another person's, and not an approved, declined or cancelled one).
2. Using the button sets the request's status to `cancelled` and returns to `/`, where the request is still listed with that status.
3. `POST /api/requests/<id>/cancel` with the owner's `actorId`, for a pending request, returns 200 with the request object with status `cancelled`; `GET /api/requests/<id>` then shows the same status.
4. Cancelling another person's request returns 403 on both routes, also for a manager, and leaves the request unchanged.
5. Cancelling one's own request that is approved, declined or already cancelled returns 409 on both routes and leaves it unchanged.
6. Cancelling a request id that does not exist returns 404 on both routes.
7. The JSON cancel route returns 415 without the content type `application/json`, and 400 for a body that is not a JSON object or lacks a positive whole number `actorId`; the request stays unchanged.
8. Answering a cancelled request through either decision route returns 409 and leaves it `cancelled`.
9. A new request for days of a cancelled request is accepted, provided no other request of that person that is neither declined nor cancelled shares a day with it.
10. The calendar does not show a person as away for a day covered only by a cancelled request.
11. `README.md` and `docs/api.md` describe the cancel routes, the status `cancelled` and its effect on the overlap rule.

## Risks and rollback

- The sign-in is a demo: anyone can act as anyone and so cancel any pending request. A POST without the cookie counts as the first person, as on the existing form routes, so another website could make a visitor's browser cancel that person's pending requests. Accepted for this demo; no new protection is added to the page route.
- A cancellation cannot be undone and the button asks for no confirmation. The person can send the same request again.
- Rollback: revert the change. Rows already `cancelled` stay in the database; the old code lists them, lets them block overlapping requests again and shows them on the calendar. It does not let them be answered. If that matters, delete those rows or set their status to `declined` (which only frees the days for new requests).

## Assumptions

- A cancelled request should free its days and leave the calendar; the ticket says neither.
- A JSON route is wanted alongside the button, so that 403 and 409 apply to the API too.
- "Their own" means the person currently acted as.
- A pending request whose dates are in the past can be cancelled too.

## Open questions

- Should declined requests also leave the calendar? Not changed here.
