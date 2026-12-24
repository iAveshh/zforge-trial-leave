import type { LeaveRequest, Person } from '../db/store.js';
import type { SortKey } from '../leave/sort.js';
import { holidaysFrom } from '../leave/holidays.js';
import { escapeHtml, page } from './html.js';

export function requestListPage(
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  sort: SortKey,
  chosenPersonId: number | undefined,
): string {
  const column = (key: SortKey, title: string) =>
    `<th${key === sort ? ' aria-sort="ascending"' : ''}><a href="/?sort=${key}">${title}</a></th>`;
  const rows = requests
    .map((request) => {
      const mine = request.personId === chosenPersonId;
      return `<tr${mine ? ' class="mine"' : ''}>
<td>${escapeHtml(request.personName)}${mine ? ' <span class="you">you</span>' : ''}</td>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span></td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
<td><span class="date">${escapeHtml(request.createdAt.slice(0, 10))}</span></td>
</tr>`;
    })
    .join('\n');
  const body =
    requests.length === 0
      ? '<p>No leave requests yet. <a href="/requests/new">Add a new request</a>.</p>'
      : `<table>
<thead><tr>${column('name', 'Name')}${column('start', 'Dates')}${column('days', 'Days')}<th>Status</th><th>Asked on</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  return page('Leave requests', body, people, currentPersonId);
}

function comingHolidays(today: string): string {
  const items = holidaysFrom(today)
    .map((holiday) => `<li><span class="date">${escapeHtml(holiday.date)}</span> ${escapeHtml(holiday.name)}</li>`)
    .join('\n');
  const list = items ? `<ul class="holidays">\n${items}\n</ul>` : '<p>No coming holidays are listed.</p>';
  return `<h2>Coming public holidays</h2>\n${list}`;
}

export function newRequestPage(
  people: Person[],
  currentPersonId: number,
  today: string,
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
</form>
${comingHolidays(today)}`;
  return page('New request', body, people, currentPersonId);
}
