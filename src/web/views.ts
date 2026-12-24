import type { LeaveRequest, Person } from '../db/store.js';
import { DEFAULT_LEAVE_TYPE, isLeaveType, LEAVE_TYPES } from '../leave/rules.js';
import { type CalendarDay, formatMonth, type Month, nextMonth, previousMonth } from '../leave/calendar.js';
import { isIsoDate, isWeekend } from '../leave/days.js';
import type { SortKey } from '../leave/sort.js';
import { holidaysFrom } from '../leave/holidays.js';
import type { ReportRow } from '../leave/report.js';
import { escapeHtml, page } from './html.js';
import { formatDate } from './dates.js';

/** A stored date for the reader, with the exact value kept. Anything else is shown as it is, escaped. */
function dateHtml(value: string): string {
  if (!isIsoDate(value)) return escapeHtml(value);
  return `<time class="date" datetime="${escapeHtml(value)}">${escapeHtml(formatDate(value))}</time>`;
}

const date = (value: string) => `<span class="date">${escapeHtml(value)}</span>`;

/** The first and last day, or the one day when they are the same, with its half when it is half a day. */
function period({ startDate, endDate, dayPart }: LeaveRequest): string {
  if (dayPart !== null) return `${dateHtml(startDate)}, ${escapeHtml(dayPart)}`;
  return startDate === endDate ? dateHtml(startDate) : `${dateHtml(startDate)} to ${dateHtml(endDate)}`;
}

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

function filterForm(people: Person[], sort: SortKey, filteredId?: number): string {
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

/** The statuses with their own colour. Only these, and "unknown", ever reach the class attribute. */
const KNOWN_STATUSES = ['pending', 'approved', 'declined'];

function statusLabel(status: string): string {
  const kind = KNOWN_STATUSES.includes(status) ? status : 'unknown';
  return `<span class="status status-${kind}">${escapeHtml(status)}</span>`;
}

/** Says in a button's accessible name which request it acts on. */
function whichRequest(request: LeaveRequest): string {
  const half = request.dayPart === null ? '' : `, ${request.dayPart}`;
  return `${request.personName}, ${request.startDate} to ${request.endDate}${half}`;
}

function cancelForm(request: LeaveRequest): string {
  const label = escapeHtml(`Cancel ${whichRequest(request)}`);
  return `
<form class="decide" method="post" action="/requests/${request.id}/cancel"><button type="submit" aria-label="${label}">Cancel</button></form>`;
}

function decisionForm(request: LeaveRequest): string {
  const which = whichRequest(request);
  const button = (value: string, label: string) =>
    `<button type="submit" name="decision" value="${value}" aria-label="${escapeHtml(`${label} ${which}`)}">${label}</button>`;
  return `
<form class="decide" method="post" action="/requests/${request.id}/decision">${button('approved', 'Approve')}${button('declined', 'Decline')}</form>`;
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
  const isManager = people.find((person) => person.id === currentPersonId)?.role === 'manager';
  const canAnswer = (request: LeaveRequest) =>
    isManager && request.status === 'pending' && request.personId !== currentPersonId;
  const canCancel = (request: LeaveRequest) => request.status === 'pending' && request.personId === currentPersonId;
  const teams = new Map(people.map((person) => [person.id, person.team]));
  const rows = requests
    .map((request) => {
      const note = request.note === null ? '' : `<div class="note">${escapeHtml(request.note)}</div>`;
      const mine = request.personId === chosenId;
      return `<tr${mine ? ' class="mine"' : ''}>
<td><a href="/people/${escapeHtml(request.personId)}">${escapeHtml(request.personName)}</a>${mine ? ' <span class="you">you</span>' : ''}</td>
<td>${escapeHtml(teams.get(request.personId) ?? '')}</td>
<td>${escapeHtml(request.type)}</td>
<td>${period(request)}${note}</td>
<td>${escapeHtml(request.days)}</td>
<td>${statusLabel(request.status)}${canAnswer(request) ? decisionForm(request) : ''}${canCancel(request) ? cancelForm(request) : ''}</td>
<td><span class="date">${escapeHtml(request.createdAt.slice(0, 10))}</span></td>
</tr>`;
    })
    .join('\n');
  const none = filtered ? `${escapeHtml(filtered.name)} has no leave requests.` : 'No leave requests yet. <a href="/requests/new">Add a new request</a>.';
  const body =
    requests.length === 0
      ? `<p>${none}</p>`
      : `<table class="requests">
<thead><tr>${column('name', 'Name')}<th>Team</th><th>Type</th>${column('start', 'Dates')}${column('days', 'Days')}<th>Status</th><th>Asked on</th></tr></thead>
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
export function filterErrorPage(message: string, people: Person[], currentPersonId: number, sort: SortKey): string {
  const body = `<p class="error" role="alert">${escapeHtml(message)}</p>\n${filterForm(people, sort)}`;
  return page('Leave requests', body, people, currentPersonId);
}

/** One year and the holiday days asked for in it. */
export interface Balance {
  year: string;
  asked: number;
}

/** The allowance against the holiday asked for. */
function balanceHtml({ allowanceDays }: Person, { year, asked }: Balance): string {
  const left = allowanceDays - asked;
  // The words carry the mark, so that it does not depend on the colour.
  const shown = left < 0 ? `<span class="over">${left} (over the allowance)</span>` : `${left}`;
  return `<ul class="balance">
<li>Allowance: ${allowanceDays}</li>
<li>Holiday asked for in ${year}: ${asked}</li>
<li>Days left: ${shown}</li>
</ul>
<p>Only holiday counts against the allowance. Sick and other leave do not. Pending and approved requests count, only with their days in ${year}.</p>`;
}

/** One person's leave. The requests come oldest first, as the store lists them, and are shown newest first. */
export function personPage(
  person: Person,
  requests: LeaveRequest[],
  people: Person[],
  currentPersonId: number,
  balance: Balance,
): string {
  const rows = [...requests]
    .reverse()
    .map(
      (request) => `<tr>
<td>${escapeHtml(request.type)}</td>
<td>${period(request)}</td>
<td>${escapeHtml(request.days)}</td>
<td>${escapeHtml(request.status)}</td>
</tr>`,
    )
    .join('\n');
  const list =
    requests.length === 0
      ? '<p>No leave requests yet.</p>'
      : `<table>
<thead><tr><th>Type</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  const body = `<p>Role: ${escapeHtml(person.role)}</p>\n${balanceHtml(person, balance)}\n${list}`;
  return page(person.name, body, people, currentPersonId);
}

export function personNotFoundPage(people: Person[], currentPersonId: number): string {
  return page('Person not found', '<p><a href="/">Back to the list</a></p>', people, currentPersonId);
}

function comingHolidays(today: string): string {
  const items = holidaysFrom(today)
    .map((holiday) => `<li><span class="date">${escapeHtml(holiday.date)}</span> ${escapeHtml(holiday.name)}</li>`)
    .join('\n');
  const list = items ? `<ul class="holidays">\n${items}\n</ul>` : '<p>No coming holidays are listed.</p>';
  return `<h2>Coming public holidays</h2>\n${list}`;
}

const DAY_PART_CHOICES = [
  ['', 'Whole day'],
  ['morning', 'Morning'],
  ['afternoon', 'Afternoon'],
] as const;

export function newRequestPage(
  people: Person[],
  currentPersonId: number,
  today: string,
  form: { startDate: string; endDate: string; type?: string; dayPart: string; note: string; error?: string } = {
    startDate: '',
    endDate: '',
    dayPart: '',
    note: '',
  },
): string {
  const name = people.find((person) => person.id === currentPersonId)?.name ?? '';
  const error = form.error ? `<p class="error" role="alert">${escapeHtml(form.error)}</p>\n` : '';
  const dayParts = DAY_PART_CHOICES.map(([value, label]) => {
    const selected = value === form.dayPart ? ' selected' : '';
    return `<option value="${value}"${selected}>${label}</option>`;
  }).join('');
  const chosen = isLeaveType(form.type) ? form.type : DEFAULT_LEAVE_TYPE;
  const types = LEAVE_TYPES.map(
    (type) => `<option value="${type}"${type === chosen ? ' selected' : ''}>${type}</option>`,
  ).join('');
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
<label for="type">Type</label>
<select id="type" name="type">${types}</select>
</div>
<div class="field">
<label for="dayPart">Part of the day</label>
<select id="dayPart" name="dayPart">${dayParts}</select>
</div>
<div class="field">
<label for="note">Note (optional, at most 200 characters)</label>
<input type="text" id="note" name="note" value="${escapeHtml(form.note)}" aria-describedby="note-hint">
<p id="note-hint">Everyone who can use this app can see the note.</p>
</div>
<button type="submit">Send request</button>
</form>
${comingHolidays(today)}`;
  return page('New request', body, people, currentPersonId);
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthLink(month: Month | undefined, text: string): string {
  return month ? `<a href="/calendar?month=${formatMonth(month)}">${text}</a>` : '';
}

function dayItem(day: CalendarDay, index: number, today: string): string {
  const classes = ['day'];
  if (isWeekend(day.weekday)) classes.push('weekend');
  if (day.holiday !== undefined) classes.push('holiday');
  // The column of the first day in a week that starts on Monday: 1 to 7.
  if (index === 0) classes.push(`starts-${((day.weekday + 6) % 7) + 1}`);
  const isToday = day.date === today;
  if (isToday) classes.push('today');
  const mark = isToday ? '<span class="today-mark">Today</span>' : '';
  const names = day.names.map((name) => `<li>${escapeHtml(name)}</li>`).join('');
  const list = names ? `<ul class="names">${names}</ul>` : '';
  const content = day.holiday === undefined ? list : `<span class="holiday-name">${escapeHtml(day.holiday)}</span>`;
  return `<li class="${classes.join(' ')}"><span class="day-label">${WEEKDAY_NAMES[day.weekday]} ${day.day}</span>${mark}${content}</li>`;
}

export function calendarPage(
  month: Month,
  days: CalendarDay[],
  people: Person[],
  currentPersonId: number,
  today: string,
): string {
  const title = `${MONTH_NAMES[month.month - 1]} ${formatMonth(month).slice(0, 4)}`;
  const body = `<p class="months">${monthLink(previousMonth(month), 'Previous month')} ${monthLink(nextMonth(month), 'Next month')}</p>
<ol class="calendar">
${days.map((day, index) => dayItem(day, index, today)).join('\n')}
</ol>`;
  return page(title, body, people, currentPersonId);
}

export function calendarErrorPage(current: Month, people: Person[], currentPersonId: number): string {
  const body = `<p class="error" role="alert">Month must be a real month as YYYY-MM, for example 2027-01</p>
<p>${monthLink(current, 'Show the current month')}</p>`;
  return page('Calendar', body, people, currentPersonId);
}

export function reportPage(year: string, rows: ReportRow<Person>[], people: Person[], currentPersonId: number): string {
  const head = ['Name', ...LEAVE_TYPES, 'Total'].map((title) => `<th>${title}</th>`).join('');
  const lines = rows
    .map(({ person, days, total }) => {
      const cells = [...LEAVE_TYPES.map((type) => days[type]), total].map((count) => `<td>${count}</td>`).join('');
      return `<tr><td><a href="/people/${person.id}">${escapeHtml(person.name)}</a></td>${cells}</tr>`;
    })
    .join('\n');
  const body = `<p>Pending and approved requests are counted. Declined and cancelled requests are not.</p>
<table>
<thead><tr>${head}</tr></thead>
<tbody>
${lines}
</tbody>
</table>`;
  return page(`Leave report ${year}`, body, people, currentPersonId);
}

export function reportErrorPage(people: Person[], currentPersonId: number): string {
  const body = `<p class="error" role="alert">Year must be four digits, for example 2027</p>
<p><a href="/report">Show the current year</a></p>`;
  return page('Leave report', body, people, currentPersonId);
}
