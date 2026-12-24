# Let managers approve or decline a request (issue-10, #10)

## Problem

Every leave request is created as `pending` and nothing can change that. There is no page control and no API route to answer a request.

## Goals

- A manager can approve or decline a pending request from the list page.
- The same is possible through the JSON API.
- The answer shows as the request's status on the page and in the API.

## Non-goals

- Notifications.
- Comments on a decision.
- Changing or undoing a decision.
- Recording or showing who answered a request, and when.
- Real sign-in. The person picker stays a demo.

## Design

### Storage and rules

No migration: `leave_requests.status` is already a text column that defaults to `pending`. The store gets one method that answers a request, given the request id, the decision and the actor's id. It is the only place that holds the decision rules, so the page and the API behave the same. It changes the row only where the status is still `pending`, in one conditional `UPDATE`, so two answers cannot both win.

Checks, in this order; the first one that fails decides the answer:

| Check | API and page status |
|---|---|
| The decision is `approved` or `declined`, and the actor id is a positive whole number | 400 |
| The actor exists and has the role `manager` | 403 |
| The request exists | 404 |
| The request is not the actor's own | 403 |
| The request is still `pending` | 409 |

### API

`POST /api/requests/<id>/decision` with `{"decision": "approved" | "declined", "actorId": <id>}`. Success is 200 with the updated request, in the same shape as the list. Errors are `{"error": "..."}` with the status above. The request must be sent with the content type `application/json` (parameters such as a charset are allowed), else 415. This stops another website from posting a decision through a visitor's browser without a CORS preflight. A body that is not JSON, or not an object, is 400. The route checks in this order: body over 16 KB (413), content type (415), path id that is not a positive whole number (404), body (400), then the rest of the table.

### Page

On `GET /`, when the person acted as is a manager, each pending request of another person has an Approve and a Decline button. They are a small form that posts `decision` as `application/x-www-form-urlencoded` to `POST /requests/<id>/decision`. The actor is the person acted as, taken from the cookie, never from a form field. Success redirects (303) to `/`. A refusal returns the status above with the message as plain text, as `POST /act-as` does today.

Employees see no buttons and no extra column. Answered requests have no buttons. The buttons wrap within the table so the page stays usable 375 pixels wide, and each has an accessible name that says which request it answers.

### Documentation

The README gets the new routes and says that managers answer requests.

## Alternatives

- One route per action (`/approve`, `/decline`): rejected, the ticket names a single decision route.
- A migration adding who answered and when: rejected, the ticket does not ask for it. It can be added later, but answers given before then would have no such record.
- Rules in the route handlers: rejected, the page and the API could drift apart.

## Acceptance criteria

1. Acting as a manager, the list page shows Approve and Decline buttons next to each pending request of another person.
2. Acting as an employee, the list page shows no Approve or Decline button.
3. An answered request shows no buttons.
4. A manager sees no buttons next to their own request.
5. Using a button gives the request the status `approved` or `declined`, shown on the list page and returned by `GET /api/requests`.
6. `POST /api/requests/<id>/decision` with a manager as `actorId` sets the status to `approved` or `declined` and returns 200 with the updated request.
7. A decision by an actor who is not a manager, or who does not exist, returns 403 and leaves the request unchanged.
8. A decision on an unknown request by a manager returns 404.
9. A decision on an already answered request returns 409 and keeps the first answer.
10. A manager's decision on their own request returns 403 and leaves it `pending`, through the API and through the page route.
11. A body that is not a JSON object, has a decision other than `approved` or `declined`, or lacks a positive whole number `actorId`, returns 400 and leaves the request unchanged.
12. The page route takes the actor from the person acted as: posted as an employee it returns 403, whatever else the form holds.
13. The API decision route returns 415 for a content type other than `application/json` and leaves the request unchanged.
14. A path id that is not a positive whole number returns 404, and a body over 16 KB returns 413.
15. A refused decision on the page route returns the same status as the check table (400, 403, 404 or 409) with a plain-text message.
16. Each Approve and Decline button has an accessible name that includes the requester and the dates.
17. The list page stays usable 375 pixels wide: the buttons wrap inside the table.
18. The README lists both decision routes and says that managers answer requests.

## Risks and rollback

- **No real authorisation.** Anyone who can reach the server can act as a manager, through the picker or by sending `actorId`. The role check guards against mistakes, not against attackers. This is the existing demo sign-in, but answering requests raises what it allows.
- **Forged requests.** The `SameSite=Lax` cookie keeps other sites from posting the page form as a manager. The API trusts `actorId`; requiring `application/json` keeps other sites from using a visitor's browser to call it, but does not stop anyone who can reach the server directly. The existing `POST /api/requests` is left as it is.
- **Decisions are final.** A wrong click cannot be undone in the app, and changing a decision is out of scope.
- **Rollback:** revert the pull request. There is no schema change. Statuses already set stay in the database, and the old code shows them as text.
- Risk tier: medium, as given. No migration, dependency or configuration change.

## Assumptions

- `actorId: 1` in the ticket shows the shape of the body only. In the seed data person 1 is an employee and would get 403; the manager is person 6.
- An actor id that matches no person is "not a manager" (403).
- The actor is checked before the request, so a non-manager gets 403 even for an unknown request.
- A manager answering their own request gets 403, also when it is already answered.

## Open questions

- There is one manager in the seed data, so that manager's own requests stay `pending` until a second manager exists. Is that acceptable for now? This spec assumes yes.
