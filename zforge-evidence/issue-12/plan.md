# Plan: show when a request was made on the list page (issue-12)

Spec: `zforge-evidence/issue-12/spec.md`. Tier: medium. Two tasks, in order; each leaves the tree green.

Commands used: `npm test`, `npm run build`. No migration, store, API or form change.

## Acceptance criteria mapping

| Criterion | Task |
| --- | --- |
| AC1: column headed `Asked on` | 1 |
| AC2: UTC creation date `YYYY-MM-DD`, no time | 1 |
| AC3: fits 375 px, nothing clipped, hidden or truncated | 2 |
| AC4: dates on one line, seeded names not broken mid-word at 375 px | 2 (dates also 1) |

## Task 1: add the `Asked on` column

Files: `test/app.test.ts`, `src/web/views.ts`.

1. Failing test. In `test/app.test.ts`, inside `describe('pages', ...)`, after the test `lists requests with name, dates, days and status`, add:

```ts
  it('shows in the last column the UTC date each request was made, without the time', async () => {
    db.prepare(
      'INSERT INTO leave_requests (person_id, start_date, end_date, created_at) VALUES (?, ?, ?, ?)',
    ).run(2, week.startDate, week.endDate, '2026-11-30T23:59:58Z');
    const html = await (await request('/')).text();
    expect(html).toContain('<th>Status</th><th>Asked on</th></tr>');
    expect(html).toContain('<td>pending</td>\n<td><span class="date">2026-11-30</span></td>\n</tr>');
    expect(html).not.toContain('23:59');
  });
```

2. Run `npm test`. Expected: this one test fails (no `Asked on` heading); all others pass.
3. Implement in `src/web/views.ts`, function `requestListPage`:
   - in the row template, after `<td>${escapeHtml(request.status)}</td>` add a new line:
     `<td><span class="date">${escapeHtml(request.createdAt.slice(0, 10))}</span></td>`
   - change the header row to
     `<thead><tr><th>Name</th><th>Dates</th><th>Days</th><th>Status</th><th>Asked on</th></tr></thead>`
4. Run `npm test`. Expected: all tests pass.
5. Commit: `feat: show when each request was made on the list page`

## Task 2: keep the table readable at 375 px

Files: `test/app.test.ts`, `src/web/html.ts`.

1. Failing test. In `test/app.test.ts`, inside `describe('pages', ...)`, after the test from Task 1, add:

```ts
  it('makes the table fit a narrow screen without cutting text', async () => {
    store.addRequest({ personId: 2, ...week });
    const html = await (await request('/')).text();
    const narrow = /@media \(max-width: 30rem\) \{([\s\S]*?)\n  \}/.exec(html)?.[1] ?? '';
    expect(narrow).toContain('table { font-size: 0.75rem; }');
    expect(narrow).toContain('th, td { padding: 0.4rem 0.25rem; }');
    expect(narrow).toContain("th:first-child::after { content: ''; display: block; width: 4.5em; }");
    expect(html).toContain('.date { white-space: nowrap; }');
    expect(html).not.toMatch(/overflow(-x|-y)?: *(hidden|clip|auto|scroll)|text-overflow/);
  });
```

2. Run `npm test`. Expected: this one test fails (no media rule); all others pass.
3. Implement in `src/web/html.ts`: at the end of `STYLES`, after the `.date { white-space: nowrap; }` line and before the closing backtick, add (two spaces of indent for the `@media` line and its closing brace, four for the rules):

```css
  @media (max-width: 30rem) {
    table { font-size: 0.75rem; }
    th, td { padding: 0.4rem 0.25rem; }
    th:first-child::after { content: ''; display: block; width: 4.5em; }
  }
```

   The block must stay after the base `th, td` rule so that it overrides it. The empty `::after` block gives the `Name` column a minimum width of 4.5em: `td:first-child` uses `overflow-wrap: anywhere`, which otherwise lets the column shrink to about one letter and break names mid-word. Longer words than that can still wrap, so a long name never forces horizontal scrolling.

   Width estimate at 375 px (not measured): 351 px for the table; at 12 px text the minimum column contents are about 54 (name), 70 (date), 31 (days), 58 (status), 70 (date), plus 40 padding, so about 323 px, leaving about 28 px for font differences. The longest seeded word, `Sokolov`, is about 47 px.

4. Run `npm test`. Expected: all tests pass.
5. Run `npm run build`. Expected: passes.
6. Commit: `style: fit the request table on a narrow screen`

## Notes for verification

- The 375 px layout (AC3, AC4) is not checked automatically: the tests check only markup and CSS rules. Record this in the evidence; the person reviewing should look at the list page at 375 px.
- Screens narrower than 375 px are outside the criteria; by the same estimate the table may scroll sideways at about 345 px and below.
