import type { LeaveRequest, Person } from '../db/store.js';
import { escapeHtml, page } from './html.js';

export function requestListPage(requests: LeaveRequest[], people: Person[], currentPersonId: number): string {
  const rows = requests
    .map((request) => {
      const note = request.note === null ? '' : `<div class="note">${escapeHtml(request.note)}</div>`;
      return `<tr>
<td>${escapeHtml(request.personName)}</td>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span>${note}</td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`;
    })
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

export function newRequestPage(
  people: Person[],
  currentPersonId: number,
  form: { startDate: string; endDate: string; note: string; error?: string } = { startDate: '', endDate: '', note: '' },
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
<div class="field">
<label for="note">Note (optional, at most 200 characters)</label>
<input type="text" id="note" name="note" value="${escapeHtml(form.note)}" aria-describedby="note-hint">
<p id="note-hint">Everyone who can use this app can see the note.</p>
</div>
<button type="submit">Send request</button>
</form>`;
  return page('New request', body, people, currentPersonId);
}
