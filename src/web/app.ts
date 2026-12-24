import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { LeaveRequest, LeaveStore, Person } from '../db/store.js';
import { currentMonth, daysOfMonth, namesAway, parseMonth } from '../leave/calendar.js';
import { toCalendar } from '../leave/feed.js';
import { holidayName } from '../leave/holidays.js';
import { leaveReport, parseYear } from '../leave/report.js';
import { checkPeriod, DecisionError, ValidationError } from '../leave/rules.js';
import { isSortKey, sortRequests } from '../leave/sort.js';
import { VERSION } from '../version.js';
import { requestsCsv } from './csv.js';
import { FAVICON_SVG } from './favicon.js';
import { STYLES_SOURCE } from './html.js';
import {
  calendarErrorPage,
  calendarPage,
  filterErrorPage,
  newRequestPage,
  PAGE_SIZE,
  personNotFoundPage,
  personPage,
  reportErrorPage,
  reportPage,
  requestListPage,
} from './views.js';

const MAX_BODY_BYTES = 16 * 1024;

class BodyTooLarge extends Error {}

/** Reads the whole body. One that is too large is read to its end but not kept. */
async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) throw new BodyTooLarge();
  return Buffer.concat(chunks).toString('utf8');
}

const readForm = async (req: IncomingMessage) => new URLSearchParams(await readBody(req));

/** No scripts or other resources, only the page's own styles and icon, and forms that post to this app. */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  `style-src ${STYLES_SOURCE}`,
  "img-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join('; ');

/** Sent with every HTML page, and only with those. */
const HTML_HEADERS = {
  'content-security-policy': CONTENT_SECURITY_POLICY,
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'same-origin',
};

function send(
  res: ServerResponse,
  status: number,
  type: string,
  body: string,
  headers: Record<string, string> = {},
): void {
  res.writeHead(status, { 'content-type': `${type}; charset=utf-8`, ...headers });
  res.end(body);
}

const sendHtml = (res: ServerResponse, status: number, html: string) =>
  send(res, status, 'text/html', html, HTML_HEADERS);
const sendText = (res: ServerResponse, status: number, text: string) => send(res, status, 'text/plain', text);
const sendJson = (res: ServerResponse, status: number, value: unknown) =>
  send(res, status, 'application/json', JSON.stringify(value));

function redirect(res: ServerResponse, location: string, headers: Record<string, string> = {}): void {
  res.writeHead(303, { location, ...headers });
  res.end();
}

/** A positive whole number written in digits, or NaN. */
const toId = (text: string) => (/^[1-9]\d*$/.test(text) ? Number(text) : NaN);

/** The request target up to the first `?`. Routing and the log both use it. */
const pathOf = (req: IncomingMessage) => (req.url ?? '').split('?', 1)[0]!;

/** Writes one line when the response closes. Only the method and the path are read from the request. */
function logRequest(req: IncomingMessage, res: ServerResponse, log: (line: string) => void): void {
  const path = pathOf(req);
  const { method } = req;
  if (method === 'GET' && path === '/health') return;
  const time = new Date().toISOString();
  const started = performance.now();
  res.once('close', () => {
    // statusCode is 200 until something else is set, so it says nothing if no response was started.
    const status = res.headersSent ? res.statusCode : '-';
    log(`${time} ${method} ${path} ${status} ${Math.round(performance.now() - started)}ms`);
  });
}

/** The ISO date of a moment, or of the present, in UTC. */
const todayUtc = (at: Date = new Date()) => at.toISOString().slice(0, 10);

/** The year of a moment in UTC, as four digits. */
const yearUtc = (at: Date) => todayUtc(at).slice(0, 4);

/** The person named by the act_as cookie, if that person exists. This is a demo sign-in, not security. */
function chosenPersonId(req: IncomingMessage, people: Person[]): number | undefined {
  const cookie = /(?:^|;\s*)act_as=(\d+)(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  return people.find((person) => person.id === Number(cookie))?.id;
}

/** The chosen person, or else the first one. */
function currentPersonId(req: IncomingMessage, people: Person[]): number {
  return chosenPersonId(req, people) ?? people[0]!.id;
}

/** The path shapes with a segment in them. The routes and KNOWN_PATHS both use them. */
const PERSON_PAGE = /^\/people\/([^/]+)$/;
const PAGE_DECISION = /^\/requests\/([^/]*)\/decision$/;
const API_REQUEST = /^\/api\/requests\/([^/]+)$/;
const API_DECISION = /^\/api\/requests\/([^/]*)\/decision$/;
const PAGE_CANCEL = /^\/requests\/([^/]*)\/cancel$/;
const API_CANCEL = /^\/api\/requests\/([^/]*)\/cancel$/;

/**
 * A JSON action on one request. The order of the checks: body size, content type, path id, body, then the store's
 * rules, which `act` applies.
 */
async function actByApi(
  req: IncomingMessage,
  res: ServerResponse,
  idText: string,
  act: (id: number, input: Record<string, unknown>) => LeaveRequest,
): Promise<void> {
  let body: string;
  try {
    body = await readBody(req);
  } catch (error) {
    if (!(error instanceof BodyTooLarge)) throw error;
    return sendJson(res, 413, { error: 'The request body is too large' });
  }
  const type = (req.headers['content-type'] ?? '').split(';')[0]!.trim().toLowerCase();
  // Another website cannot send this type from a visitor's browser without a CORS preflight.
  if (type !== 'application/json') return sendJson(res, 415, { error: 'The content type must be application/json' });
  const id = toId(idText);
  if (Number.isNaN(id)) return sendJson(res, 404, { error: 'No such request' });
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return sendJson(res, 400, { error: 'The body must be JSON' });
  }
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return sendJson(res, 400, { error: 'The body must be a JSON object' });
  }
  try {
    return sendJson(res, 200, act(id, input as Record<string, unknown>));
  } catch (error) {
    if (!(error instanceof DecisionError)) throw error;
    return sendJson(res, error.status, { error: error.message });
  }
}

/** The actor is the person acted as, never a form field. */
async function answerByPage(store: LeaveStore, req: IncomingMessage, res: ServerResponse, idText: string): Promise<void> {
  const form = await readForm(req);
  const id = toId(idText);
  if (Number.isNaN(id)) return sendText(res, 404, 'No such request');
  try {
    store.answerRequest(id, form.get('decision'), currentPersonId(req, store.listPeople()));
  } catch (error) {
    if (!(error instanceof DecisionError)) throw error;
    return sendText(res, error.status, error.message);
  }
  return redirect(res, '/');
}

/** The actor is the person acted as. The form has no fields; the body is read for its size limit. */
async function cancelByPage(store: LeaveStore, req: IncomingMessage, res: ServerResponse, idText: string): Promise<void> {
  await readBody(req);
  const id = toId(idText);
  if (Number.isNaN(id)) return sendText(res, 404, 'No such request');
  try {
    store.cancelRequest(id, currentPersonId(req, store.listPeople()));
  } catch (error) {
    if (!(error instanceof DecisionError)) throw error;
    return sendText(res, error.status, error.message);
  }
  return redirect(res, '/');
}

/** The path shapes the router serves, each with its methods. A new route needs its entry here. */
const KNOWN_PATHS: [RegExp, string][] = [
  [/^\/$/, 'GET'],
  [/^\/calendar$/, 'GET'],
  [/^\/report$/, 'GET'],
  [/^\/requests\/new$/, 'GET'],
  [/^\/requests$/, 'POST'],
  [/^\/act-as$/, 'POST'],
  [/^\/export\.csv$/, 'GET'],
  [/^\/leave\.ics$/, 'GET'],
  [/^\/health$/, 'GET'],
  [/^\/favicon\.(svg|ico)$/, 'GET'],
  [PERSON_PAGE, 'GET'],
  [PAGE_DECISION, 'POST'],
  [PAGE_CANCEL, 'POST'],
  [/^\/api\/people$/, 'GET'],
  [/^\/api\/requests$/, 'GET, POST'],
  [API_REQUEST, 'GET'],
  [API_DECISION, 'POST'],
  [API_CANCEL, 'POST'],
];

/** For a request no route has answered: 405 on a known path, else 404. HEAD and OPTIONS always get 404. */
function answerUnmatched(req: IncomingMessage, res: ServerResponse, path: string): void {
  const allow = KNOWN_PATHS.filter(([shape]) => shape.test(path))
    .map(([, methods]) => methods)
    .join(', ');
  const wrongMethod = allow !== '' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  if (wrongMethod) res.setHeader('allow', allow);
  const status = wrongMethod ? 405 : 404;
  const message = wrongMethod ? 'Method not allowed' : 'Not found';
  if (path.startsWith('/api/')) return sendJson(res, status, { error: message });
  return sendText(res, status, message);
}

async function handle(
  store: LeaveStore,
  schema: number,
  now: () => Date,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const path = pathOf(req);
  const query = (req.url ?? '').slice(path.length + 1);

  const wantedId = req.method === 'GET' ? API_REQUEST.exec(path)?.[1] : undefined;
  if (wantedId !== undefined) {
    const id = toId(wantedId);
    if (Number.isNaN(id)) return sendJson(res, 400, { error: 'id must be a positive whole number' });
    const found = store.getRequest(id);
    if (!found) return sendJson(res, 404, { error: `No request has the id ${wantedId}` });
    return sendJson(res, 200, found);
  }

  const apiDecision = API_DECISION.exec(path);
  if (req.method === 'POST' && apiDecision) {
    return actByApi(req, res, apiDecision[1]!, (id, { decision, actorId }) => store.answerRequest(id, decision, actorId));
  }
  const apiCancel = API_CANCEL.exec(path);
  if (req.method === 'POST' && apiCancel) {
    return actByApi(req, res, apiCancel[1]!, (id, { actorId }) => store.cancelRequest(id, actorId));
  }
  const pageDecision = PAGE_DECISION.exec(path);
  if (req.method === 'POST' && pageDecision) return answerByPage(store, req, res, pageDecision[1]!);
  const pageCancel = PAGE_CANCEL.exec(path);
  if (req.method === 'POST' && pageCancel) return cancelByPage(store, req, res, pageCancel[1]!);

  switch (`${req.method} ${path}`) {
    case 'GET /': {
      const params = new URLSearchParams(query);
      const [sort = 'start', ...repeated] = params.getAll('sort');
      if (repeated.length > 0 || !isSortKey(sort)) return sendText(res, 400, 'Unknown sort order');
      const wantedPage = params.get('page');
      const pageNumber = wantedPage === null ? 1 : toId(wantedPage);
      if (Number.isNaN(pageNumber)) return sendText(res, 400, 'page must be a positive whole number');
      const people = store.listPeople();
      const actingAs = currentPersonId(req, people);
      // An empty value is the form's "Everybody".
      const wanted = params.get('personId') || undefined;
      const personId = wanted === undefined ? undefined : toId(wanted);
      if (Number.isNaN(personId)) {
        return sendHtml(res, 400, filterErrorPage('personId must be a positive whole number', people, actingAs, sort));
      }
      const filtered = people.find((person) => person.id === personId);
      if (wanted !== undefined && !filtered) {
        return sendHtml(res, 404, filterErrorPage(`No person has the id ${wanted}`, people, actingAs, sort));
      }
      const requests = sortRequests(store.listRequests({ personId }), sort);
      const lastPage = Math.max(1, Math.ceil(requests.length / PAGE_SIZE));
      const shown = requests.slice((pageNumber - 1) * PAGE_SIZE, pageNumber * PAGE_SIZE);
      const chosenId = chosenPersonId(req, people);
      const view = { sort, chosenId, filtered, pageNumber, lastPage };
      return sendHtml(res, 200, requestListPage(shown, people, actingAs, view));
    }

    case 'GET /calendar': {
      // get() returns the first value when month is given more than once.
      const wanted = new URLSearchParams(query).get('month');
      // One reading of the clock, so that the month shown and the day marked agree at midnight.
      const at = now();
      const month = wanted === null ? currentMonth(at) : parseMonth(wanted);
      const people = store.listPeople();
      const personId = currentPersonId(req, people);
      if (!month) return sendHtml(res, 400, calendarErrorPage(currentMonth(at), people, personId));
      const days = daysOfMonth(month);
      const requests = store.listRequestsBetween(days[0]!.date, days.at(-1)!.date);
      const filled = days.map((day) => ({ ...day, names: namesAway(day, requests), holiday: holidayName(day.date) }));
      return sendHtml(res, 200, calendarPage(month, filled, people, personId, todayUtc(at)));
    }

    case 'GET /report': {
      // get() returns the first value when year is given more than once.
      const wanted = new URLSearchParams(query).get('year');
      const year = wanted === null ? yearUtc(now()) : parseYear(wanted);
      const people = store.listPeople();
      const personId = currentPersonId(req, people);
      if (year === undefined) return sendHtml(res, 400, reportErrorPage(people, personId));
      const requests = store.listRequestsBetween(`${year}-01-01`, `${year}-12-31`);
      return sendHtml(res, 200, reportPage(year, leaveReport(year, people, requests), people, personId));
    }

    case 'GET /requests/new': {
      const people = store.listPeople();
      return sendHtml(res, 200, newRequestPage(people, currentPersonId(req, people), todayUtc()));
    }

    case 'POST /requests': {
      const form = await readForm(req);
      const personId = currentPersonId(req, store.listPeople());
      const startDate = form.get('startDate') ?? '';
      const endDate = form.get('endDate') ?? '';
      const type = form.get('type') ?? undefined;
      const dayPart = form.get('dayPart') ?? '';
      const note = form.get('note') ?? '';
      try {
        // The empty choice is "Whole day".
        store.addRequest({ personId, startDate, endDate, type, dayPart: dayPart || undefined, note });
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        const filled = { startDate, endDate, type, dayPart, note, error: error.message };
        return sendHtml(res, 400, newRequestPage(store.listPeople(), personId, todayUtc(), filled));
      }
      return redirect(res, '/');
    }

    case 'POST /act-as': {
      const form = await readForm(req);
      const person = store.getPerson(toId(form.get('personId') ?? ''));
      if (!person) return sendText(res, 400, 'Unknown person');
      return redirect(res, '/', { 'set-cookie': `act_as=${person.id}; Path=/; HttpOnly; SameSite=Lax` });
    }

    case 'GET /api/people':
      return sendJson(res, 200, store.listPeople());

    case 'GET /api/requests': {
      // get() returns the first value when a field is given more than once.
      const params = new URLSearchParams(query);
      const wanted = params.get('personId');
      const team = params.get('team') ?? undefined;
      if (wanted === null) return sendJson(res, 200, store.listRequests({ team }));
      const personId = toId(wanted);
      if (Number.isNaN(personId)) return sendJson(res, 400, { error: 'personId must be a positive whole number' });
      return sendJson(res, 200, store.listRequests({ personId, team }));
    }

    case 'POST /api/requests': {
      const body = await readBody(req);
      let input: unknown;
      try {
        input = JSON.parse(body);
      } catch {
        return sendJson(res, 400, { error: 'The body must be JSON' });
      }
      try {
        return sendJson(res, 201, store.addRequest(input));
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        return sendJson(res, 400, { error: error.message });
      }
    }

    case 'GET /leave.ics': {
      // Leave that was refused or withdrawn is not time away.
      const requests = store.listRequests().filter(({ status }) => status !== 'declined' && status !== 'cancelled');
      return send(res, 200, 'text/calendar', toCalendar(requests));
    }

    case 'GET /export.csv': {
      const params = new URLSearchParams(query);
      let period;
      try {
        period = checkPeriod(params.get('from') ?? undefined, params.get('to') ?? undefined);
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        return sendText(res, 400, error.message);
      }
      // Read before the headers go out, so that a failure still answers 500.
      const csv = requestsCsv(store.listRequests(period));
      res.writeHead(200, {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="leave.csv"',
      });
      res.end(csv);
      return;
    }

    case 'GET /favicon.svg':
      return send(res, 200, 'image/svg+xml', FAVICON_SVG);

    case 'GET /favicon.ico':
      return redirect(res, '/favicon.svg');

    case 'GET /health':
      return sendJson(res, 200, { ok: true, version: VERSION, schema });

    default: {
      const segment = req.method === 'GET' ? PERSON_PAGE.exec(path)?.[1] : undefined;
      if (segment === undefined) return answerUnmatched(req, res, path);
      const person = store.getPerson(toId(segment));
      const people = store.listPeople();
      const actingAs = currentPersonId(req, people);
      if (!person) return sendHtml(res, 404, personNotFoundPage(people, actingAs));
      const requests = store.listRequests({ personId: person.id });
      const year = yearUtc(now());
      const asked = leaveReport(year, [person], requests)[0]!.days.holiday;
      return sendHtml(res, 200, personPage(person, requests, people, actingAs, { year, asked }));
    }
  }
}

export function createApp(
  store: LeaveStore,
  log: (line: string) => void = console.log,
  now: () => Date = () => new Date(),
): Server {
  // Read once: the migrations have run by now, and the health check stays free of the database.
  const schema = store.schemaVersion();
  return createServer((req, res) => {
    logRequest(req, res, log);
    handle(store, schema, now, req, res).catch((error: unknown) => {
      if (error instanceof BodyTooLarge) return sendText(res, 413, 'The request body is too large');
      console.error(error);
      if (res.headersSent) res.destroy();
      else sendText(res, 500, 'Something went wrong');
    });
  });
}
