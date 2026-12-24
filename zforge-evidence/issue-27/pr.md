# Put people in teams

## Why

All people are in one list, and nothing says which team a person belongs to.

## What changed

- A new migration, 004_add_team.sql, adds a required team to each person. Asha Verma, Ben Okafor and Carla Mendes are in Maple; Dmitri Sokolov, Elin Haugen and Farid Haddad are in Cedar. Both teams are made up.
- GET /api/people returns each person's team.
- The request list has a Team column after Name.
- The README and docs/api.md describe the team field.
- After the pull request was merged, one more commit (66afe79) was added to the branch only: the README's migration example no longer names a taken number, a test guards that, and a test name no longer claims a fit at 375 px. It is not in main.

## How verified

npm test and npm run build were run on the branch with that commit: both passed, 487 of 487 tests.

- AC1: test/store.test.ts "puts three people in Maple and three in Cedar" - passed
- AC2: test/migrate.test.ts "gives the people of a database with only 001 their teams and keeps its request" - passed
- AC3: test/store.test.ts "refuses a person whose team is %j" (null and empty string) - passed
- AC4: test/app.test.ts "gives every person a team next to id, name and role" - passed
- AC5: test/app.test.ts "shows the team of each request next to the name" - passed
- AC6: test/app.test.ts "shows a team holding HTML as text" - passed

The code and security reviews were done by reading the change and found no security defect. No automated scanner or dependency audit was run.

Not verified: the list page, now six columns wide, was not viewed at 375 px after the merge. The sandbox deploy on record ran before the merge.

Open: main still has the README migration example with number 003, which is taken. A follow-up pull request is needed to bring the fix over.

## Risk and rollback

Each named person's team is visible to anyone who can reach the server, through GET /api/people and the list page, and the app has no real sign-in. The recorded answer on the pull request is to accept this for a demo with made-up people.

The migration changes the database schema. The server does not start if an applied migration file is missing, so roll back by reverting the code and keeping 004_add_team.sql, or restore the database from before the upgrade. A database that ran this branch before the merge has 002_add_team.sql recorded and needs to be restored or recreated. A person added later without a team lands in Maple; nothing in the app adds people today.

## Out of scope

Editing teams, team pages, filtering or grouping by team, and the team in the requests API or the person picker.
