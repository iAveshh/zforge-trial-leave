import type { LeaveRequest, Person } from '../db/store.js';
import { escapeHtml, page } from './html.js';

export function requestListPage(requests: LeaveRequest[], people: Person[], currentPersonId: number): string {
  const rows = requests
    .map(
      (request) => `<tr>
<td><a href="/people/${escapeHtml(request.personId)}">${escapeHtml(request.personName)}</a></td>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span></td>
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

/** One person's leave. The requests come oldest first, as the store lists them, and are shown newest first. */
export function personPage(
  person: Person,
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
): string {
  const rows = [...requests]
    .reverse()
    .map(
      (request) => `<tr>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span></td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`,
    )
    .join('\n');
  const list =
    requests.length === 0
      ? '<p>No leave requests yet.</p>'
      : `<table>
<thead><tr><th>Dates</th><th>Days</th><th>Status</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  return page(person.name, `<p>Role: ${escapeHtml(person.role)}</p>\n${list}`, people, currentPersonId);
}

export function personNotFoundPage(people: Person[], currentPersonId: number): string {
  return page('Person not found', '<p><a href="/">Back to the list</a></p>', people, currentPersonId);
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
