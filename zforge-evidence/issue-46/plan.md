# Plan: make the calendar print on one page (issue-46, #46)

Spec: `zforge-evidence/issue-46/spec.md`. Tier: medium.

CSS only, in the `STYLES` string of `src/web/html.ts`. Tests go in `test/calendar-page.test.ts`. No markup, route, data or dependency changes. Commands: `npm ci` once if `node_modules` is missing, then `npm test` and `npm run build`.

One choice to note at approval: the print rules for `main`, `h1` and `footer` are scoped to the calendar page with `:has`, because unscoped rules would give the other pages a print layout (a spec non-goal). A browser without `:has` therefore also keeps the 40rem width cap and normal spacing on paper, in addition to printing the header.

The PR description must state this limit, including that in such a browser a busy six-week month could spill onto a second sheet.

## Task 1: print always uses the seven-column grid (criterion 3)

Files: `test/calendar-page.test.ts`, `src/web/html.ts`.

1. Failing test, added inside `describe('calendar page')`:

```ts
  const stylesOf = async (path: string) => /<style>([\s\S]*)<\/style>/.exec((await get(path)).html)![1]!;

  it('uses the grid on paper at any width', async () => {
    const styles = await stylesOf('/calendar?month=2027-01');
    expect(styles).toContain('@media (min-width: 40rem), print {');
  });
```

2. Run `npm test`. Expected: the new test fails, all others pass.
3. In `src/web/html.ts` change `@media (min-width: 40rem) {` to `@media (min-width: 40rem), print {`. Leave the rules inside unchanged.
4. Run `npm test`: passes, including the existing Monday-first grid test. Run `npm run build`: passes.
5. Commit: `Use the calendar grid when printing (#46)`.

## Task 2: hide the header and month links on paper (criteria 1, 2, 5, 6)

Files: `test/calendar-page.test.ts`, `src/web/html.ts`.

1. Failing tests:

```ts
  const printBlock = /@media print \{[\s\S]*?\n  \}/;

  it('hides the month links and the calendar page header on paper only', async () => {
    const styles = await stylesOf('/calendar?month=2027-01');
    const print = printBlock.exec(styles)?.[0] ?? '';
    expect(print).toContain('.months { display: none; }');
    expect(print).toContain('body:has(.calendar) header { display: none; }');
    expect(styles.indexOf('@media print {')).toBeGreaterThan(styles.indexOf('@media (min-width: 40rem), print {'));
    const screen = styles.replace(printBlock, '');
    expect(screen).not.toContain('display: none');
    expect(screen).not.toContain(':has(');
  });

  it('leaves the header of other pages on paper', async () => {
    for (const path of ['/', '/requests/new', '/calendar?month=bad']) {
      expect((await get(path)).html).not.toContain('class="calendar"');
    }
  });
```

The second test guards the condition the `:has` rule depends on and passes from the start.

2. Run `npm test`. Expected: the first new test fails, the rest pass.
3. In `src/web/html.ts`, directly after the closing brace of the grid media block and before `.holidays li`, add (two separate rules, so a browser without `:has` still hides the month links):

```css
  @media print {
    .months { display: none; }
    body:has(.calendar) header { display: none; }
  }
```

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Hide the header and month links on the printed calendar (#46)`.

## Task 3: fit one sheet (criteria 4, 5, 6)

Files: `test/calendar-page.test.ts`, `src/web/html.ts`.

1. Failing test:

```ts
  it('makes the printed month compact and as wide as the paper', async () => {
    const styles = await stylesOf('/calendar?month=2027-01');
    const print = printBlock.exec(styles)?.[0] ?? '';
    expect(print).toContain('main:has(.calendar), main:has(.calendar) + footer { max-width: none; padding: 0; }');
    expect(print).toContain('main:has(.calendar) h1 { margin: 0 0 0.25rem; font-size: 1.2rem; }');
    expect(print).toContain(
      '.day { gap: 0; min-height: 3.5rem; padding: 0.2rem; font-size: 0.75rem; line-height: 1.2; break-inside: avoid; }',
    );
  });
```

2. Run `npm test`. Expected: the new test fails, the rest pass.
3. Append inside the `@media print` block from task 2:

```css
    main:has(.calendar), main:has(.calendar) + footer { max-width: none; padding: 0; }
    main:has(.calendar) h1 { margin: 0 0 0.25rem; font-size: 1.2rem; }
    .day { gap: 0; min-height: 3.5rem; padding: 0.2rem; font-size: 0.75rem; line-height: 1.2; break-inside: avoid; }
```

The `.day` rule follows the grid block, so it wins over that block's `.day` on paper with equal specificity.

4. Run `npm test`: passes. Run `npm run build`: passes.
5. Commit: `Make the printed calendar fit one sheet (#46)`.

## Checking the paper result (criterion 4)

The tests check the style rules, not the paper. In verify, or by a person before merge, use print preview on `/calendar?month=2027-08` with three people, names of 20 characters, away on every weekday: one sheet on A4 and Letter, portrait and landscape, default margins, 100% scale. A4 landscape is the tightest case (about 190 mm of height); if names wrap there, check it first. If no tool can emulate print, list criterion 4 as unverified in the PR description; do not claim it from the tests.

## Criteria map

| Criterion | Task |
|---|---|
| 1 header hidden | 2 |
| 2 month links hidden | 2 |
| 3 seven columns, Monday first | 1 |
| 4 one sheet | 3, plus the print preview check |
| 5 screen unchanged | 2 (test), 3 (all new rules are in the print block) |
| 6 other pages keep their header | 2 |
