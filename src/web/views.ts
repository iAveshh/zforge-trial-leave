import type { LeaveRequest, Person } from '../db/store.js';
import { escapeHtml, page } from './html.js';

const date = (value: string) => `<span class="date">${escapeHtml(value)}</span>`;

function period(request: LeaveRequest): string {
  if (request.dayPart !== null) return `${date(request.startDate)}, ${escapeHtml(request.dayPart)}`;
  return `${date(request.startDate)} to ${date(request.endDate)}`;
}

export function requestListPage(requests: LeaveRequest[], people: Person[], currentPersonId: number): string {
  const rows = requests
    .map(
      (request) => `<tr>
<td>${escapeHtml(request.personName)}</td>
<td>${period(request)}</td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`,
    )
    .join('\n');
  const body =
    requests.length === 0
      ? '<p>No leave requests yet.</p>'
      : `<table>
<thead><tr><th>Name</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  return page('Leave requests', body, people, currentPersonId);
}

const DAY_PART_CHOICES = [
  ['', 'Whole day'],
  ['morning', 'Morning'],
  ['afternoon', 'Afternoon'],
] as const;

export function newRequestPage(
  people: Person[],
  currentPersonId: number,
  form: { startDate: string; endDate: string; dayPart: string; error?: string } = {
    startDate: '',
    endDate: '',
    dayPart: '',
  },
): string {
  const name = people.find((person) => person.id === currentPersonId)?.name ?? '';
  const error = form.error ? `<p class="error" role="alert">${escapeHtml(form.error)}</p>\n` : '';
  const dayParts = DAY_PART_CHOICES.map(([value, label]) => {
    const selected = value === form.dayPart ? ' selected' : '';
    return `<option value="${value}"${selected}>${label}</option>`;
  }).join('');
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
<div class="field">
<label for="dayPart">Part of the day</label>
<select id="dayPart" name="dayPart">${dayParts}</select>
</div>
<button type="submit">Send request</button>
</form>`;
  return page('New request', body, people, currentPersonId);
}
