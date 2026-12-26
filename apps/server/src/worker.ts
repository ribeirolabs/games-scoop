import { readSettings } from '@scoop/engine';
import { CODE_ALPHABET, CODE_LENGTH, type CreateTableResponse, type ErrorCode, type ServerMessage } from '@scoop/protocol';
import { secureRandomInt } from 'poker-hands';
import type { PlayerObject } from './player-object.ts';
import { players } from './players.ts';
import type { TableObject } from './table-object.ts';

export { PlayerObject } from './player-object.ts';
export { TableObject } from './table-object.ts';

export interface Env {
  TABLES: DurableObjectNamespace<TableObject>;
  PLAYERS: DurableObjectNamespace<PlayerObject>;
  LOOKUPS: RateLimit;
  CREATES: RateLimit;
  ALLOWED_ORIGINS: string;
  /** 'test' lets the browser tests open a table that nobody else can yet: see the constant of that name in packages/rules. Never set where people play. */
  OPEN_WITH_FRIENDS?: string;
}

/** Finds the right table or player and checks who may ask. Players are in players.ts. The table itself lives in table-object.ts, the game in packages/engine. */
export default {
  async fetch(request, env): Promise<Response> {
    const origin = request.headers.get('Origin');
    if (origin && !mayUse(origin, request.url, env)) return new Response('Not allowed from this site', { status: 403 });
    const answer = request.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await route(request, env);
    if (!origin || answer.webSocket) return answer;
    const headers = new Headers(answer.headers);
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
    headers.set('Access-Control-Max-Age', '86400');
    headers.set('Vary', 'Origin');
    return new Response(answer.body, { status: answer.status, headers });
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env): Promise<Response> {
  const [, api, tables, rawCode, socket, extra] = new URL(request.url).pathname.split('/');
  if (api === 'api' && tables === 'players' && socket === undefined) return players(request, env, rawCode, addressOf(request));
  if (api !== 'api' || tables !== 'tables' || extra !== undefined || (socket !== undefined && socket !== 'socket')) return new Response('Not found', { status: 404 });
  if (rawCode === undefined) return request.method === 'POST' ? create(request, env) : new Response('Use POST', { status: 405 });
  if (request.method !== 'GET') return new Response('Use GET', { status: 405 });
  const isSocket = socket !== undefined;
  if (isSocket && request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket only', { status: 426 });
  // A browser cannot see why a socket was refused, so sockets are let in just long enough to be told.
  const refuse = (status: number, code: ErrorCode) => (isSocket ? refusedSocket(code) : Response.json({ error: code }, { status }));

  // Counted right or wrong. Otherwise a guesser would still learn which codes are right.
  if (!(await env.LOOKUPS.limit({ key: addressOf(request) })).success) return refuse(429, 'too-many-tries');
  const code = rawCode.toUpperCase();
  if (code.length !== CODE_LENGTH || [...code].some((c) => !CODE_ALPHABET.includes(c))) return refuse(404, 'no-table');

  const table = env.TABLES.getByName(code);
  if (isSocket) {
    const answer = await table.fetch(request);
    return answer.webSocket ? answer : refuse(404, answer.status === 404 ? 'no-table' : 'full');
  }
  const seen = await table.peek();
  return seen ? Response.json(seen) : refuse(404, 'no-table');
}

async function create(request: Request, env: Env): Promise<Response> {
  if (!(await env.CREATES.limit({ key: addressOf(request) })).success) return Response.json({ error: 'too-many-tries' }, { status: 429 });
  const body = (await request.json().catch(() => null)) as { settings?: unknown } | null;
  const settings = readSettings(body?.settings, env.OPEN_WITH_FRIENDS === 'test' || undefined);
  if (!settings) return Response.json({ error: 'bad-message' }, { status: 400 });
  for (let i = 0; i < 20; i++) {
    const code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[secureRandomInt(CODE_ALPHABET.length)]).join('');
    if (await env.TABLES.getByName(code).create(code, settings)) return Response.json({ code } satisfies CreateTableResponse, { status: 201 });
  }
  return new Response('No free code', { status: 503 });
}

function refusedSocket(code: ErrorCode): Response {
  const { 0: theirs, 1: ours } = new WebSocketPair();
  ours.accept();
  ours.send(JSON.stringify({ type: 'error', code } satisfies ServerMessage));
  ours.close(1000, code);
  return new Response(null, { status: 101, webSocket: theirs });
}

function mayUse(origin: string, url: string, env: Env): boolean {
  if (origin === new URL(url).origin) return true;
  const allowed = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());
  return allowed.includes('*') || allowed.includes(origin);
}

/** One IPv6 household has many addresses that share the first half. */
function addressOf(request: Request): string {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
}
