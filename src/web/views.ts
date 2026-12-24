import type { LeaveRequest, Person } from '../db/store.js';
import { type CalendarDay, formatMonth, type Month, nextMonth, previousMonth } from '../leave/calendar.js';
import { isWeekend } from '../leave/days.js';
import { escapeHtml, page } from './html.js';

export function requestListPage(requests: LeaveRequest[], people: Person[], currentPersonId: number): string {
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

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthLink(month: Month | undefined, text: string): string {
  return month ? `<a href="/calendar?month=${formatMonth(month)}">${text}</a>` : '';
}

function dayItem(day: CalendarDay, index: number): string {
  const classes = ['day'];
  if (isWeekend(day.weekday)) classes.push('weekend');
  // The column of the first day in a week that starts on Monday: 1 to 7.
  if (index === 0) classes.push(`starts-${((day.weekday + 6) % 7) + 1}`);
  const names = day.names.map((name) => `<li>${escapeHtml(name)}</li>`).join('');
  const list = names ? `<ul class="names">${names}</ul>` : '';
  return `<li class="${classes.join(' ')}"><span class="day-label">${WEEKDAY_NAMES[day.weekday]} ${day.day}</span>${list}</li>`;
}

export function calendarPage(
  month: Month,
  days: CalendarDay[],
  people: Person[],
  currentPersonId: number,
): string {
  const title = `${MONTH_NAMES[month.month - 1]} ${formatMonth(month).slice(0, 4)}`;
  const body = `<p class="months">${monthLink(previousMonth(month), 'Previous month')} ${monthLink(nextMonth(month), 'Next month')}</p>
<ol class="calendar">
${days.map(dayItem).join('\n')}
</ol>`;
  return page(title, body, people, currentPersonId);
}

export function calendarErrorPage(current: Month, people: Person[], currentPersonId: number): string {
  const body = `<p class="error" role="alert">Month must be a real month as YYYY-MM, for example 2027-01</p>
<p>${monthLink(current, 'Show the current month')}</p>`;
  return page('Calendar', body, people, currentPersonId);
}
