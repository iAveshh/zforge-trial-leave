# Plan: Add a link to skip to the content (issue-51)

Spec: `zforge-evidence/issue-51/spec.md`. Tier: medium.

All production changes are in `src/web/html.ts`. No view, route, database, configuration or dependency change.

Commands used: `npm test`, `npm run build` (and `npm ci` only if `node_modules` is missing).

## Task 1: the skip link and its target (criteria 1, 2, 3, 6)

Files: `test/app.test.ts`, `src/web/html.ts`.

1. Write the failing test. In `test/app.test.ts`, add this block just before `describe('escapeHtml', ...)`:

```ts
describe('skip link', () => {
  const link = '<a class="skip" href="#content">Skip to content</a>';

  it.each([
    ['the list', () => request('/'), 200],
    ['the filter error', () => request('/?personId=abc'), 400],
    ['a page past the last', () => request('/?page=2'), 200],
    ['the new request form', () => request('/requests/new'), 200],
    ['the new request form with an error', () => postForm('/requests', { startDate: '2027-01-08', endDate: '2027-01-04' }), 400],
    ['the calendar', () => request('/calendar'), 200],
    ['the calendar error', () => request('/calendar?month=bad'), 400],
    ['a person', () => request('/people/2'), 200],
    ['person not found', () => request('/people/99'), 404],
  ] as const)('is the first link of %s and leads to main', async (_name, load, status) => {
    const response = await load();
    expect(response.status).toBe(status);
    const html = await response.text();
    expect(/<a\b[^>]*>[^<]*<\/a>/.exec(html)?.[0]).toBe(link);
    expect(html).toContain(`<body>\n${link}\n<header>`);
    expect(html.match(/\sid="content"/g)).toHaveLength(1);
    expect(html).toContain('<main id="content" tabindex="-1">');
    expect(html.match(/<main\b/g)).toHaveLength(1);
  });
});
```

The exact link text in the test also proves the link has no `hidden` or `style` attribute.

2. In the same file, update the helper `mainOf` so it accepts attributes on `main` (it matches the exact text `<main>` today):

```ts
const mainOf = (html: string) => /<main\b[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1] ?? '';
```

3. Run `npm test`. Expected: the nine new "skip link" cases fail; every other test passes.
4. Implement. In `page()` in `src/web/html.ts`, replace

```
<body>
<header>
```

with

```
<body>
<a class="skip" href="#content">Skip to content</a>
<header>
```

and replace the line `<main>` with `<main id="content" tabindex="-1">`.

5. Run `npm test`. Expected: all tests pass.
6. Run `npm run build`. Expected: passes.
7. Commit: `feat: add a skip to content link on every page (issue-51)`

## Task 2: show the link only while it has the focus (criteria 4, 5, 6)

Files: `test/app.test.ts`, `src/web/html.ts`.

1. Write the failing test. Inside `describe('skip link', ...)`, after the `it.each`, add:

```ts
  it('is clipped out of view only while it does not have the focus', async () => {
    const html = await (await request('/')).text();
    expect(html).toContain(
      '.skip:not(:focus) { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); white-space: nowrap; }',
    );
    // No other .skip rule exists, so with the focus the link shows as an ordinary link.
    expect(html.match(/\.skip\b/g)).toHaveLength(1);
    // Either of these would take the link out of the tab order.
    expect(html).not.toMatch(/display: *none|visibility: *hidden/);
  });
```

2. Run `npm test`. Expected: only this new test fails.
3. Implement. In `STYLES` in `src/web/html.ts`, add this line directly after the rule `a { color: #0b5cad; }`:

```
  .skip:not(:focus) { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); white-space: nowrap; }
```

Add no `overflow` declaration: the test "makes the table fit a narrow screen without cutting text" rejects it, and that test stays unchanged.

4. Run `npm test`. Expected: all tests pass.
5. Run `npm run build`. Expected: passes.
6. Commit: `feat: hide the skip link until it has the focus (issue-51)`

## Acceptance criteria to tasks

| Criterion | Task | Test |
| --- | --- | --- |
| 1. First link on every HTML page, before the header | 1 | `is the first link of %s and leads to main` |
| 2. Points to `#content`, one element with that id, the `main` | 1 | same |
| 3. `main` has `tabindex="-1"` | 1 | same |
| 4. Not visible without the focus | 2 | `is clipped out of view only while it does not have the focus` |
| 5. Visible with the focus | 2 | same |
| 6. Stays in the tab order | 1, 2 | exact link markup; no `display: none` or `visibility: hidden` |

## Manual check

The automated tests check the HTML and the style rule, not a browser. With the keyboard in a browser: the first Tab on a page shows the link, the next Tab hides it again, and following the link moves the focus to the main part (criteria 4 and 5 and the focus move). If no browser is available during verification, record this check as not done.
