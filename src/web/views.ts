import type { LeaveRequest, Person } from '../db/store.js';
import { escapeHtml, page } from './html.js';

export const PAGE_SIZE = 50;

const pageLink = (to: number, text: string) => `<a href="/?page=${to}">${text}</a>`;

const pagingNav = (links: string[]) =>
  links.length === 0 ? '' : `\n<nav aria-label="Pages">${links.join(' ')}</nav>`;

export function requestListPage(
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  { pageNumber, lastPage }: { pageNumber: number; lastPage: number },
): string {
  if (pageNumber > lastPage) {
    const back = pagingNav([pageLink(lastPage, 'Back to the last page')]);
    return page('Leave requests', `<p>There are no requests on this page.</p>${back}`, people, currentPersonId);
  }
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
  const body =
    requests.length === 0
      ? '<p>No leave requests yet.</p>'
      : `<table>
<thead><tr><th>Name</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  const links: string[] = [];
  if (pageNumber > 1) links.push(pageLink(pageNumber - 1, 'Previous page'));
  if (pageNumber < lastPage) links.push(pageLink(pageNumber + 1, 'Next page'));
  return page('Leave requests', body + pagingNav(links), people, currentPersonId);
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
