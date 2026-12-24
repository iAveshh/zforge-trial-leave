import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { LeaveStore } from '../db/store.js';
import { DecisionError, ValidationError } from '../leave/rules.js';
import { newRequestPage, requestListPage } from './views.js';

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

function send(res: ServerResponse, status: number, type: string, body: string): void {
  res.writeHead(status, { 'content-type': `${type}; charset=utf-8` });
  res.end(body);
}

const sendHtml = (res: ServerResponse, status: number, html: string) => send(res, status, 'text/html', html);
const sendText = (res: ServerResponse, status: number, text: string) => send(res, status, 'text/plain', text);
const sendJson = (res: ServerResponse, status: number, value: unknown) =>
  send(res, status, 'application/json', JSON.stringify(value));

function redirect(res: ServerResponse, location: string, headers: Record<string, string> = {}): void {
  res.writeHead(303, { location, ...headers });
  res.end();
}

/** A positive whole number written in digits, or NaN. */
const toId = (text: string) => (/^[1-9]\d*$/.test(text) ? Number(text) : NaN);

/** The person named by the act_as cookie, or else the first one. This is a demo sign-in, not security. */
function currentPersonId(req: IncomingMessage, store: LeaveStore): number {
  const cookie = /(?:^|;\s*)act_as=(\d+)(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  const people = store.listPeople();
  return (people.find((person) => person.id === Number(cookie)) ?? people[0]!).id;
}

/** The order of the checks: body size, content type, path id, body, then the store's rules. */
async function answerByApi(store: LeaveStore, req: IncomingMessage, res: ServerResponse, idText: string): Promise<void> {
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
  const { decision, actorId } = input as Record<string, unknown>;
  try {
    return sendJson(res, 200, store.answerRequest(id, decision, actorId));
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
    store.answerRequest(id, form.get('decision'), currentPersonId(req, store));
  } catch (error) {
    if (!(error instanceof DecisionError)) throw error;
    return sendText(res, error.status, error.message);
  }
  return redirect(res, '/');
}

async function handle(store: LeaveStore, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const [path = '', ...query] = (req.url ?? '').split('?');

  const apiDecision = /^\/api\/requests\/([^/]*)\/decision$/.exec(path);
  if (req.method === 'POST' && apiDecision) return answerByApi(store, req, res, apiDecision[1]!);
  const pageDecision = /^\/requests\/([^/]*)\/decision$/.exec(path);
  if (req.method === 'POST' && pageDecision) return answerByPage(store, req, res, pageDecision[1]!);

  switch (`${req.method} ${path}`) {
    case 'GET /':
      return sendHtml(res, 200, requestListPage(store.listRequests(), store.listPeople(), currentPersonId(req, store)));

    case 'GET /requests/new':
      return sendHtml(res, 200, newRequestPage(store.listPeople(), currentPersonId(req, store)));

    case 'POST /requests': {
      const form = await readForm(req);
      const personId = currentPersonId(req, store);
      const startDate = form.get('startDate') ?? '';
      const endDate = form.get('endDate') ?? '';
      try {
        store.addRequest({ personId, startDate, endDate });
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        const filled = { startDate, endDate, error: error.message };
        return sendHtml(res, 400, newRequestPage(store.listPeople(), personId, filled));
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
      const wanted = new URLSearchParams(query.join('?')).get('personId');
      if (wanted === null) return sendJson(res, 200, store.listRequests());
      const personId = toId(wanted);
      if (Number.isNaN(personId)) return sendJson(res, 400, { error: 'personId must be a positive whole number' });
      return sendJson(res, 200, store.listRequests({ personId }));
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

    case 'GET /health':
      return sendJson(res, 200, { ok: true });

    default:
      return sendText(res, 404, 'Not found');
  }
}

export function createApp(store: LeaveStore): Server {
  return createServer((req, res) => {
    handle(store, req, res).catch((error: unknown) => {
      if (error instanceof BodyTooLarge) return sendText(res, 413, 'The request body is too large');
      console.error(error);
      if (res.headersSent) res.destroy();
      else sendText(res, 500, 'Something went wrong');
    });
  });
}
