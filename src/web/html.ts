import { createHash } from 'node:crypto';
import type { Person } from '../db/store.js';
import { VERSION } from '../version.js';

export function escapeHtml(value: string | number): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const STYLES = `
  * { box-sizing: border-box; }
  body { margin: 0; font: 16px/1.5 system-ui, sans-serif; color: #1f2933; background: #fff; }
  header, main, footer { max-width: 40rem; margin: 0 auto; padding: 0.75rem; }
  header { border-bottom: 1px solid #d9e0e6; }
  footer { border-top: 1px solid #d9e0e6; }
  h1 { font-size: 1.4rem; overflow-wrap: anywhere; }
  h2 { font-size: 1.15rem; }
  a { color: #0b5cad; }
  .skip:not(:focus) { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); white-space: nowrap; }
  nav { display: flex; flex-wrap: wrap; gap: 1rem; }
  form.picker { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-top: 0.5rem; }
  form.decide { display: flex; flex-wrap: wrap; gap: 0.25rem; margin-top: 0.25rem; }
  input, select, button { font: inherit; max-width: 100%; padding: 0.35rem 0.5rem; }
  .field { display: flex; flex-direction: column; margin-bottom: 0.75rem; }
  .error { border-left: 4px solid #b42318; padding: 0.5rem 0.75rem; background: #fef3f2; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; vertical-align: top; padding: 0.4rem 0.3rem; border-bottom: 1px solid #d9e0e6; }
  td:first-child { overflow-wrap: anywhere; }
  .note { width: 0; min-width: 100%; overflow-wrap: anywhere; }
  .date { white-space: nowrap; }
  .months { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem; }
  .calendar { list-style: none; margin: 0; padding: 0; }
  .day { display: flex; gap: 0.75rem; padding: 0.4rem 0.5rem; border-bottom: 1px solid #d9e0e6; }
  .day-label { flex: none; width: 4rem; font-weight: 600; }
  .names { flex: 1; min-width: 0; list-style: none; margin: 0; padding: 0; }
  .names li { overflow-wrap: anywhere; }
  .weekend { background: #eef1f4; color: #52606d; }
  .day.holiday { border: 3px double #1f2933; }
  .holiday-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .day.today { border: 2px solid #0b5cad; }
  @media (min-width: 40rem), print {
    .calendar { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; }
    .day { flex-direction: column; gap: 0.25rem; min-height: 5rem; padding: 0.3rem; border: 1px solid #d9e0e6; font-size: 0.85rem; }
    .day-label { width: auto; }
    .starts-1 { grid-column-start: 1; }
    .starts-2 { grid-column-start: 2; }
    .starts-3 { grid-column-start: 3; }
    .starts-4 { grid-column-start: 4; }
    .starts-5 { grid-column-start: 5; }
    .starts-6 { grid-column-start: 6; }
    .starts-7 { grid-column-start: 7; }
  }
  @media print {
    .months { display: none; }
    body:has(.calendar) header { display: none; }
    main:has(.calendar), main:has(.calendar) + footer { max-width: none; padding: 0; }
    main:has(.calendar) h1 { margin: 0 0 0.25rem; font-size: 1.2rem; }
    .day { gap: 0; min-height: 3.5rem; padding: 0.2rem; font-size: 0.75rem; line-height: 1.2; break-inside: avoid; }
  }
  .holidays li { overflow-wrap: anywhere; }
  tr.mine { background: #e8f1fb; }
  .you { white-space: nowrap; font-size: 0.85em; font-weight: 600; }
  .status { display: inline-block; padding: 0 0.3em; border-radius: 0.4em; overflow-wrap: anywhere; }
  .status-pending, .status-approved, .status-declined { white-space: nowrap; }
  .status-pending { color: #7a4d00; background: #fdf0c8; }
  .status-approved { color: #14532d; background: #dcfce7; }
  .status-declined { color: #8a1c13; background: #fde2e0; }
  .status-unknown { color: #364152; background: #e4e7eb; }
  .over { color: #8a1c13; font-weight: 600; }
  @media (max-width: 30rem) {
    table { font-size: 0.75rem; }
    th, td { padding: 0.4rem 0.25rem; }
    th:first-child::after { content: ''; display: block; width: 4.5em; }
    .requests { display: block; font-size: 1rem; }
    .requests thead, .requests tbody, .requests tr, .requests td { display: block; }
    .requests tr { padding: 0.4rem 0.25rem; border-bottom: 1px solid #d9e0e6; }
    .requests th, .requests td { padding: 0.1rem 0; border-bottom: 0; }
    .requests td { overflow-wrap: anywhere; }
    .requests td::before { font-weight: 600; }
    .requests td:nth-child(1)::before { content: 'Name: '; }
    .requests td:nth-child(2)::before { content: 'Team: '; }
    .requests td:nth-child(3)::before { content: 'Type: '; }
    .requests td:nth-child(4)::before { content: 'Dates: '; }
    .requests td:nth-child(5)::before { content: 'Days: '; }
    .requests td:nth-child(6)::before { content: 'Status: '; }
    .requests td:nth-child(7)::before { content: 'Asked on: '; }
    .requests thead tr { display: flex; flex-wrap: wrap; column-gap: 1rem; }
    .requests thead tr::before { content: 'Sort by'; }
    .requests th:nth-child(2), .requests th:nth-child(3), .requests th:nth-child(6), .requests th:nth-child(7) { display: none; }
    .requests th:first-child::after { content: none; }
  }
`;

/** The policy source that allows the style element of a page, and no other style. */
export const STYLES_SOURCE = `'sha256-${createHash('sha256').update(STYLES).digest('base64')}'`;

/** A whole page. The title and the people are escaped here; the body must already be safe HTML. */
export function page(title: string, body: string, people: Person[], currentPersonId: number): string {
  const options = people
    .map((person) => {
      const selected = person.id === currentPersonId ? ' selected' : '';
      return `<option value="${person.id}"${selected}>${escapeHtml(person.name)} (${escapeHtml(person.role)})</option>`;
    })
    .join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} - Leave planner</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>${STYLES}</style>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header>
<nav><a href="/">Requests</a> <a href="/requests/new">New request</a> <a href="/calendar">Calendar</a> <a href="/report">Report</a></nav>
<form class="picker" method="post" action="/act-as">
<label for="person">Acting as</label>
<select id="person" name="personId">${options}</select>
<button type="submit">Switch</button>
</form>
</header>
<main id="content" tabindex="-1">
<h1>${escapeHtml(title)}</h1>
${body}
</main>
<footer>Version ${escapeHtml(VERSION)}</footer>
</body>
</html>
`;
}
