# Put people in teams

## Why

All people are in one list, and nothing says which team a person belongs to.

## What changed

- A new migration, 002_add_team.sql, adds a required team to each person. Asha Verma, Ben Okafor and Carla Mendes are in Maple; Dmitri Sokolov, Elin Haugen and Farid Haddad are in Cedar. Both teams are made up.
- GET /api/people returns each person's team.
- The request list has a Team column after Name. On narrow screens the table uses smaller text and less padding.
- The README says that each person belongs to a team, and its migration example now uses number 003.
- The API description in docs/api.md lists the team field and shows it in the example.

## How verified

npm test and npm run build were run after the last change: both passed, 112 of 112 tests.

- AC1: test/store.test.ts "puts three people in Maple and three in Cedar" - passed
- AC2: test/migrate.test.ts "gives the people of a database with only 001 their teams and keeps its request" - passed
- AC3: test/store.test.ts "refuses a person whose team is %j" (null and empty string) - passed
- AC4: test/app.test.ts "gives every person a team next to id, name and role" - passed
- AC5: test/app.test.ts "shows the team of each request next to the name" - passed
- AC6: test/app.test.ts "shows a team holding HTML as text" - passed

The AI review's end to end check, made before the merge from the default branch, saw the teams from GET /api/people and the Team column on the list page at desktop width.

The code was reviewed with no correctness findings. The security review was done by reading the diff and found no defect; the security-review skill was not permitted, and no automated scanner or dependency audit was run.

Not verified: the list page was not viewed at 375 px width. That it does not scroll sideways there was judged from the CSS, and the test for it only checks that the narrow-screen style is served.

## Risk and rollback

Each named person's team is visible to anyone who can reach the server, through GET /api/people and the list page, and the app has no real sign-in. The recorded answer on the pull request is to accept this for a demo with made-up people.

The migration changes the database schema. The server does not start if an applied migration file is missing, so roll back by reverting the code and keeping 002_add_team.sql, or restore the database from before the upgrade. Before merge, check that number 002 is still free on the default branch and renumber the file if it is not. A person added later without a team lands in Maple; nothing in the app adds people today.

## Out of scope

Editing teams, team pages, filtering or grouping by team, and the team in the requests API or the person picker.
