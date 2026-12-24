import type { LeaveRequest, Person } from '../db/store.js';
import { escapeHtml, page } from './html.js';

function filterForm(people: Person[], filteredId?: number): string {
  const options = people
    .map((person) => {
      const selected = person.id === filteredId ? ' selected' : '';
      return `<option value="${person.id}"${selected}>${escapeHtml(person.name)}</option>`;
    })
    .join('');
  return `<form class="picker" method="get" action="/">
<label for="filter-person">Show requests of</label>
<select id="filter-person" name="personId"><option value="">Everybody</option>${options}</select>
<button type="submit">Show</button>
</form>`;
}

export function requestListPage(
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  filtered?: Person,
): string {
  const rows = requests
    .map(
      (request) => `<tr>
<td>${escapeHtml(request.personName)}</td>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span></td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`,
    )
    .join('\n');
  const none = filtered ? `${escapeHtml(filtered.name)} has no leave requests.` : 'No leave requests yet.';
  const body =
    requests.length === 0
      ? `<p>${none}</p>`
      : `<table>
<thead><tr><th>Name</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  return page('Leave requests', `${filterForm(people, filtered?.id)}\n${body}`, people, currentPersonId);
}

/** The list page for a filter that cannot be applied: the message and the form, no list. */
export function filterErrorPage(message: string, people: Person[], currentPersonId: number): string {
  const body = `<p class="error" role="alert">${escapeHtml(message)}</p>\n${filterForm(people)}`;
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
