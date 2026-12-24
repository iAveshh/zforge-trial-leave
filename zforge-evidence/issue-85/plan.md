# Plan: fit the list page on a phone screen (issue-85)

Spec: `zforge-evidence/issue-85/spec.md`. Tier: medium. No database, API or configuration change. No new dependency.

Up to 30rem each request of the list is a stacked block with labelled values. Two tasks, in order; each leaves the tree green. Commands: `npm ci` (once, if `node_modules` is missing), `npm test`, `npm run build`.

## Task 1: mark the list table

Files: `test/app.test.ts`, `src/web/views.ts`.

1. Failing test. In `test/app.test.ts`:
   - In "shows the table and no empty-state text when there is a request", replace `expect(main).toContain('<table>');` with `expect(main).toContain('<table class="requests">');`.
   - In `expectErrorPage` (in "the list filtered by person") and in "with %i requests, shows page %s as empty with a link back", replace `not.toContain('<table>')` with `not.toContain('<table')`.
   - In "shows a manager's role and says when there are no requests" (person page), also use `not.toContain('<table')`.
   - Add to `describe('person page')`:

```ts
  it('keeps the plain table', async () => {
    add(2, '2027-01-04');
    const html = await (await request('/people/2')).text();
    expect(html).toContain('<table>');
    expect(html).not.toContain('class="requests"');
  });
```

2. Run `npm test`. Expected: one failure, the `<table class="requests">` assertion.
3. Implement. In `requestListPage` in `src/web/views.ts`, change `` `<table> `` to `` `<table class="requests"> ``. Do not change `personPage`.
4. Run `npm test` (passes), then `npm run build` (passes).
5. Commit: `feat: mark the list table for narrow screens (issue-85)`.

## Task 2: stack each request on a phone

Files: `test/app.test.ts`, `src/web/html.ts`.

1. Failing test. Add to `describe('pages')` in `test/app.test.ts`:

```ts
  it('shows each request as a labelled block on a phone', async () => {
    store.addRequest({ personId: 2, ...week, note: 'Moving house' });
    store.addRequest({ personId: 3, startDate: '2027-01-04', endDate: '2027-01-04', dayPart: 'morning' });
    store.addRequest({ personId: 4, ...week });
    const html = await (await request('/', { headers: { cookie: 'act_as=6' } })).text();
    expect(html.match(/name="decision" value="approved"/g)).toHaveLength(3);

    const styles = /<style>([\s\S]*)<\/style>/.exec(html)![1]!;
    const narrow = /@media \(max-width: 30rem\) \{[\s\S]*?\n  \}/.exec(styles)![0];
    expect(styles.replace(narrow, '')).not.toContain('.requests');
    for (const rule of [
      '.requests { display: block; font-size: 1rem; }',
      '.requests thead, .requests tbody, .requests tr, .requests td { display: block; }',
      '.requests tr { padding: 0.4rem 0.25rem; border-bottom: 1px solid #d9e0e6; }',
      '.requests th, .requests td { padding: 0.1rem 0; border-bottom: 0; }',
      '.requests td { overflow-wrap: anywhere; }',
      '.requests td::before { font-weight: 600; }',
      '.requests thead tr { display: flex; flex-wrap: wrap; column-gap: 1rem; }',
      ".requests thead tr::before { content: 'Sort by'; }",
      '.requests th:nth-child(2), .requests th:nth-child(5), .requests th:nth-child(6) { display: none; }',
      '.requests th:first-child::after { content: none; }',
    ]) {
      expect(narrow).toContain(rule);
    }

    // Each value is labelled with the heading of its column; only the headings that sort stay.
    const head = /<thead><tr>(.*)<\/tr><\/thead>/.exec(html)![1]!;
    const headings = [...head.matchAll(/<th[^>]*>(<a [^>]*>)?([^<]+)/g)];
    const labels = [...narrow.matchAll(/\.requests td:nth-child\((\d)\)::before \{ content: '([^']*): '; \}/g)];
    expect(labels.map((label) => [Number(label[1]), label[2]])).toEqual(headings.map((heading, i) => [i + 1, heading[2]]));
    expect(headings.flatMap((heading, i) => (heading[1] ? [] : [i + 1]))).toEqual([2, 5, 6]);
  });
```

2. Run `npm test`. Expected: the new test fails on the first `.requests` rule.
3. Implement. In `STYLES` in `src/web/html.ts`, inside `@media (max-width: 30rem)`, keep the three existing rules and add after them, before the block's closing brace (four-space indent, one rule per line):

```css
    .requests { display: block; font-size: 1rem; }
    .requests thead, .requests tbody, .requests tr, .requests td { display: block; }
    .requests tr { padding: 0.4rem 0.25rem; border-bottom: 1px solid #d9e0e6; }
    .requests th, .requests td { padding: 0.1rem 0; border-bottom: 0; }
    .requests td { overflow-wrap: anywhere; }
    .requests td::before { font-weight: 600; }
    .requests td:nth-child(1)::before { content: 'Name: '; }
    .requests td:nth-child(2)::before { content: 'Team: '; }
    .requests td:nth-child(3)::before { content: 'Dates: '; }
    .requests td:nth-child(4)::before { content: 'Days: '; }
    .requests td:nth-child(5)::before { content: 'Status: '; }
    .requests td:nth-child(6)::before { content: 'Asked on: '; }
    .requests thead tr { display: flex; flex-wrap: wrap; column-gap: 1rem; }
    .requests thead tr::before { content: 'Sort by'; }
    .requests th:nth-child(2), .requests th:nth-child(5), .requests th:nth-child(6) { display: none; }
    .requests th:first-child::after { content: none; }
```

   `.requests thead tr` is more specific than `.requests tr`, so the header row is a flex line. `tr.mine` already colours the row, so the whole block of one's own request stays highlighted.
4. Run `npm test` (all pass, including "makes the table fit a narrow screen without cutting text"), then `npm run build` (passes).
5. Commit: `fix: fit the list page on a phone screen (issue-85)`.

## Acceptance criteria

| # | Criterion | Task |
|---|-----------|------|
| 1 | No wider than 360 pixels with a manager acting and the three requests | 2 |
| 2 | Each value shown with its label, with note and buttons | 2 |
| 3 | No text clipped or truncated; dates on one line | 2 (no overflow rule; `.date` unchanged, checked by the existing test) |
| 4 | Ordering by name, dates and days at 360 pixels | 2 |
| 5 | Unchanged at 900 pixels | 2 (all new rules inside the 30rem block) |
| 6 | Person page table unchanged | 1, 2 (rules scoped to `.requests`) |

## Manual check

The tests check markup and CSS rules, not layout. A person should open the list page at 360 pixels (manager acting; requests with a note, half a day and a whole week) and at 900 pixels. Criteria 1 to 5 are not proven by the tests alone.
