import type { LeaveRequest, Person } from '../db/store.js';
import { escapeHtml, page } from './html.js';

function decisionForm(request: LeaveRequest): string {
  const which = `${request.personName}, ${request.startDate} to ${request.endDate}`;
  const button = (value: string, label: string) =>
    `<button type="submit" name="decision" value="${value}" aria-label="${escapeHtml(`${label} ${which}`)}">${label}</button>`;
  return `
<form class="decide" method="post" action="/requests/${request.id}/decision">${button('approved', 'Approve')}${button('declined', 'Decline')}</form>`;
}

export function requestListPage(requests: LeaveRequest[], people: Person[], currentPersonId: number): string {
  const isManager = people.find((person) => person.id === currentPersonId)?.role === 'manager';
  const canAnswer = (request: LeaveRequest) =>
    isManager && request.status === 'pending' && request.personId !== currentPersonId;
  const rows = requests
    .map(
      (request) => `<tr>
<td>${escapeHtml(request.personName)}</td>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span></td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}${canAnswer(request) ? decisionForm(request) : ''}</td>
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
