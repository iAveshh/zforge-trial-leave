# Plan: Put people in teams (issue-27, #27)

Spec: `zforge-evidence/issue-27/spec.md`. Tier: medium. Two tasks, in order. Each leaves the tree green.

Commands used: `npm test` and `npm run build` (`npm ci` first only if `node_modules` is missing). `npm test` does not type-check, and `npm run build` compiles only `src/`.

## Task 1: Store every person's team and return it from the API

Covers acceptance criteria 1, 2, 3, 4.

Files:
- Create `db/migrations/002_add_team.sql` (if `002` is taken at build time, use the next free three-digit number)
- Modify `src/db/store.ts`
- Test `test/store.test.ts`, `test/migrate.test.ts`, `test/app.test.ts`

### 1.1 Failing tests

`test/store.test.ts`, inside `describe('LeaveStore')`:

```ts
  it('puts three people in Maple and three in Cedar', () => {
    const teams = newStore().listPeople().map((person) => [person.id, person.team]);
    expect(teams).toEqual([
      [1, 'Maple'],
      [2, 'Maple'],
      [3, 'Maple'],
      [4, 'Cedar'],
      [5, 'Cedar'],
      [6, 'Cedar'],
    ]);
    expect(newStore().getPerson(4)?.team).toBe('Cedar');
  });

  it.each([
    [null, /NOT NULL/],
    ['', /CHECK/],
  ])('refuses a person whose team is %j', (team, message) => {
    const { db } = openDatabase(':memory:', migrations);
    const insert = db.prepare("INSERT INTO people (id, name, role, team) VALUES (7, 'Gus Lind', 'employee', ?)");
    expect(() => insert.run(team)).toThrow(message);
  });
```

`test/migrate.test.ts`: add `readFileSync` to the `node:fs` import, then inside `describe('openDatabase')`:

```ts
  it('gives the people of a database with only 001 their teams and keeps its request', () => {
    const file = join(tempFolder(), 'leave.db');
    const onlyFirst = tempFolder({ '001_first.sql': readFileSync(join(migrations, '001_first.sql'), 'utf8') });
    const first = openDatabase(file, onlyFirst);
    first.db.exec("INSERT INTO leave_requests (person_id, start_date, end_date) VALUES (4, '2027-01-04', '2027-01-08')");
    const people = first.db.prepare('SELECT id, name, role FROM people ORDER BY id').all();
    const requests = first.db.prepare('SELECT * FROM leave_requests').all();
    first.db.close();

    const second = openDatabase(file, migrations);
    expect(second.applied).toEqual(readdirSync(migrations).sort().slice(1));
    expect(second.db.prepare('SELECT id, name, role FROM people ORDER BY id').all()).toEqual(people);
    expect(second.db.prepare('SELECT * FROM leave_requests').all()).toEqual(requests);
    expect(second.db.prepare('SELECT team FROM people ORDER BY id').all().map((row) => row.team)).toEqual([
      'Maple',
      'Maple',
      'Maple',
      'Cedar',
      'Cedar',
      'Cedar',
    ]);
    second.db.close();
  });
```

`test/app.test.ts`, inside `describe('API')`:

```ts
  it('gives every person a team next to id, name and role', async () => {
    const people = await (await request('/api/people')).json();
    expect(people).toHaveLength(6);
    expect(people[0]).toEqual({ id: 1, name: 'Asha Verma', role: 'employee', team: 'Maple' });
    expect(people[5]).toEqual({ id: 6, name: 'Farid Haddad', role: 'manager', team: 'Cedar' });
    expect(people.map((person: { team: string }) => person.team)).toEqual([
      'Maple',
      'Maple',
      'Maple',
      'Cedar',
      'Cedar',
      'Cedar',
    ]);
  });
```

Run `npm test`. Expected: fails. The new tests find no `team` (and no `team` column); the existing tests pass.

### 1.2 Implementation

`db/migrations/002_add_team.sql` (no `BEGIN` or `COMMIT`; do not edit `001_first.sql`):

```sql
-- Every person belongs to one team. The default is needed to add a NOT NULL column.
ALTER TABLE people ADD COLUMN team TEXT NOT NULL DEFAULT 'Maple' CHECK (team <> '');

UPDATE people SET team = 'Cedar' WHERE id IN (4, 5, 6);
```

People 1 to 3 get `Maple` from the default.

`src/db/store.ts`:

```ts
export interface Person {
  id: number;
  name: string;
  role: 'employee' | 'manager';
  team: string;
}

function toPerson(row: Record<string, SQLOutputValue>): Person {
  return { id: Number(row.id), name: String(row.name), role: row.role as Person['role'], team: String(row.team) };
}
```

In `listPeople`: `'SELECT id, name, role, team FROM people ORDER BY id'`. In `getPerson`: `'SELECT id, name, role, team FROM people WHERE id = ?'`. No route change: `GET /api/people` returns the store's people. `LeaveRequest` and `/api/requests` stay as they are.

Run `npm test`. Expected: passes. Run `npm run build`. Expected: passes.

Commit: `Store each person's team and return it from the people API`

## Task 2: Show the team on the list page and document it

Covers acceptance criteria 5, 6.

Files:
- Modify `src/web/views.ts`, `src/web/html.ts`, `README.md`
- Test `test/app.test.ts`

### 2.1 Failing tests

`test/app.test.ts`, inside `describe('pages')`:

```ts
  it('shows the team of each request next to the name', async () => {
    store.addRequest({ personId: 2, ...week });
    store.addRequest({ personId: 4, ...week });
    const html = await (await request('/')).text();
    expect(html).toContain('<th>Name</th><th>Team</th><th>Dates</th>');
    expect(html).toContain('<td>Ben Okafor</td>\n<td>Maple</td>');
    expect(html).toContain('<td>Dmitri Sokolov</td>\n<td>Cedar</td>');
  });

  it('shows a team holding HTML as text', async () => {
    db.prepare('UPDATE people SET team = ? WHERE id = 2').run('<script>alert(1)</script>');
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/')).text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('<td>&lt;script&gt;alert(1)&lt;/script&gt;</td>');
  });

  it('makes the table smaller on a narrow screen so five columns fit 375 px', async () => {
    const html = await (await request('/')).text();
    expect(html).toContain('@media (max-width: 30rem)');
  });
```

Run `npm test`. Expected: the three new tests fail, the rest pass.

### 2.2 Implementation

`src/web/views.ts`, in `requestListPage`: look up each row's team by `personId` and add the cell directly after the name; add the heading.

```ts
  const teams = new Map(people.map((person) => [person.id, person.team]));
  const rows = requests
    .map(
      (request) => `<tr>
<td>${escapeHtml(request.personName)}</td>
<td>${escapeHtml(teams.get(request.personId) ?? '')}</td>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span></td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`,
    )
    .join('\n');
```

```html
<thead><tr><th>Name</th><th>Team</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead>
```

The "acting as" picker and the new request page are not changed.

`src/web/html.ts`, in `STYLES` after the `.date` rule. It gives the name column room at 375 px, so that with the extra column names are not broken inside a word:

```css
  @media (max-width: 30rem) {
    table { font-size: 0.875rem; }
    th, td { padding-left: 0.2rem; padding-right: 0.2rem; }
  }
```

The test only shows the rule is served. The fit at 375 px is judged from the CSS: the name cell keeps `overflow-wrap: anywhere`, dates wrap between the two `.date` spans, and the team names are the short words Maple and Cedar.

`README.md`:
- After the first paragraph's text "everyone sees the list of requests." add the sentence: `Each person belongs to one team.`
- Change the API table row to: `| \`GET /api/people\` | the people, each with their team |`

Run `npm test`. Expected: passes. Run `npm run build`. Expected: passes.

Commit: `Show the team on the list page`

## Acceptance criteria map

| Criterion | Task |
|---|---|
| 1 teams stored, 1-3 Maple, 4-6 Cedar | 1 |
| 2 upgrade from 001 keeps people and request | 1 |
| 3 NULL or empty team refused | 1 |
| 4 `team` in `GET /api/people` | 1 |
| 5 "Team" column after "Name" | 2 |
| 6 HTML in a team shown as text | 2 |

## Before merge

If `002` is taken on the default branch, renumber the new migration file. The tests do not name it.
