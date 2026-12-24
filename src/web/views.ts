import type { LeaveRequest, Person } from '../db/store.js';
import type { SortKey } from '../leave/sort.js';
import { escapeHtml, page } from './html.js';
import { isIsoDate } from '../leave/days.js';
import { formatDate } from './dates.js';

/** A stored date for the reader, with the exact value kept. Anything else is shown as it is, escaped. */
function dateHtml(value: string): string {
  if (!isIsoDate(value)) return escapeHtml(value);
  return `<time class="date" datetime="${escapeHtml(value)}">${escapeHtml(formatDate(value))}</time>`;
}

/** The first and last day, or the one day when they are the same. */
function datesHtml({ startDate, endDate }: LeaveRequest): string {
  return startDate === endDate ? dateHtml(startDate) : `${dateHtml(startDate)} to ${dateHtml(endDate)}`;
}

export function requestListPage(
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  sort: SortKey,
): string {
  const column = (key: SortKey, title: string) =>
    `<th${key === sort ? ' aria-sort="ascending"' : ''}><a href="/?sort=${key}">${title}</a></th>`;
  const rows = requests
    .map(
      (request) => `<tr>
<td>${escapeHtml(request.personName)}</td>
<td>${datesHtml(request)}</td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`,
    )
    .join('\n');
  const body =
    requests.length === 0
      ? '<p>No leave requests yet.</p>'
      : `<table>
<thead><tr>${column('name', 'Name')}${column('start', 'Dates')}${column('days', 'Days')}<th>Status</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  return page('Leave requests', body, people, currentPersonId);
}

export function newRequestPage(
  people: Person[],
  currentPersonId: number,
  form: { startDate: string; endDate: string; error?: string } = { startDate: '', endDate: '' },
): string {
  const name = people.find((person) => person.id === currentPersonId)?.name ?? '';
  const error = form.error ? `<p class="error" role="alert">${escapeHtml(form.error)}</p>\n` : '';
  const body = `${error}<p>Requesting leave for ${escapeHtml(name)}.</p>
<form method="post" action="/requests">
<div class="field">
<label for="startDate">First day</label>
<input type="date" id="startDate" name="startDate" value="${escapeHtml(form.startDate)}" required>
</div>
<div class="field">
<label for="endDate">Last day</label>
<input type="date" id="endDate" name="endDate" value="${escapeHtml(form.endDate)}" required>
</div>
<button type="submit">Send request</button>
</form>`;
  return page('New request', body, people, currentPersonId);
}
