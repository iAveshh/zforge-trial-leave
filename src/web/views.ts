import type { LeaveRequest, Person } from '../db/store.js';
import type { SortKey } from '../leave/sort.js';
import { holidaysFrom } from '../leave/holidays.js';
import { escapeHtml, page } from './html.js';

export const PAGE_SIZE = 50;

/** The address of the list, with the parts that differ from the default. */
function listLink(sort: SortKey, filtered?: Person): string {
  return `/?sort=${sort}${filtered ? `&amp;personId=${filtered.id}` : ''}`;
}

function pageLink(to: number, text: string, { sort, filtered }: ListView): string {
  const kept = `${sort === 'start' ? '' : `&amp;sort=${sort}`}${filtered ? `&amp;personId=${filtered.id}` : ''}`;
  return `<a href="/?page=${to}${kept}">${text}</a>`;
}

const pagingNav = (links: string[]) =>
  links.length === 0 ? '' : `\n<nav aria-label="Pages">${links.join(' ')}</nav>`;

function filterForm(people: Person[], sort: SortKey = 'start', filteredId?: number): string {
  const options = people
    .map((person) => {
      const selected = person.id === filteredId ? ' selected' : '';
      return `<option value="${person.id}"${selected}>${escapeHtml(person.name)}</option>`;
    })
    .join('');
  const kept = sort === 'start' ? '' : `<input type="hidden" name="sort" value="${sort}">\n`;
  return `<form class="picker" method="get" action="/">
${kept}<label for="filter-person">Show requests of</label>
<select id="filter-person" name="personId"><option value="">Everybody</option>${options}</select>
<button type="submit">Show</button>
</form>`;
}

/** What the list page shows: the order, the person whose rows are marked, and the person it is limited to, and the page. */
export interface ListView {
  sort: SortKey;
  chosenId?: number | undefined;
  filtered?: Person | undefined;
  pageNumber?: number;
  lastPage?: number;
}

export function requestListPage(
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  view: ListView,
): string {
  const { sort, chosenId, filtered, pageNumber = 1, lastPage = 1 } = view;
  if (pageNumber > lastPage) {
    const back = pagingNav([pageLink(lastPage, 'Back to the last page', view)]);
    return page('Leave requests', `<p>There are no requests on this page.</p>${back}`, people, currentPersonId);
  }
  const column = (key: SortKey, title: string) =>
    `<th${key === sort ? ' aria-sort="ascending"' : ''}><a href="${listLink(key, filtered)}">${title}</a></th>`;
  const rows = requests
    .map((request) => {
      const mine = request.personId === chosenId;
      return `<tr${mine ? ' class="mine"' : ''}>
<td>${escapeHtml(request.personName)}${mine ? ' <span class="you">you</span>' : ''}</td>
<td><span class="date">${escapeHtml(request.startDate)}</span> to <span class="date">${escapeHtml(request.endDate)}</span></td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
<td><span class="date">${escapeHtml(request.createdAt.slice(0, 10))}</span></td>
</tr>`;
    })
    .join('\n');
  const none = filtered ? `${escapeHtml(filtered.name)} has no leave requests.` : 'No leave requests yet. <a href="/requests/new">Add a new request</a>.';
  const body =
    requests.length === 0
      ? `<p>${none}</p>`
      : `<table>
<thead><tr>${column('name', 'Name')}${column('start', 'Dates')}${column('days', 'Days')}<th>Status</th><th>Asked on</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  const links: string[] = [];
  if (pageNumber > 1) links.push(pageLink(pageNumber - 1, 'Previous page', view));
  if (pageNumber < lastPage) links.push(pageLink(pageNumber + 1, 'Next page', view));
  const content = `${filterForm(people, sort, filtered?.id)}\n<p><a href="/export.csv">Download CSV</a></p>\n${body}${pagingNav(links)}`;
  return page('Leave requests', content, people, currentPersonId);
}

/** The list page for a filter that cannot be applied: the message and the form, no list. */
export function filterErrorPage(message: string, people: Person[], currentPersonId: number): string {
  const body = `<p class="error" role="alert">${escapeHtml(message)}</p>\n${filterForm(people)}`;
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
