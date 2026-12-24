import { CLOSED_ELSEWHERE, type ClientMessage, type ServerMessage } from '@scoop/protocol';
import { DEFAULT_SETTINGS } from '@scoop/rules';
import { expect, test } from 'vitest';
import { localServer, makeTable, until } from './server.ts';

const server = localServer({ ALLOWED_ORIGINS: 'https://games.example, https://other.example' });
const api = (path: string, init?: RequestInit) => fetch(new URL(`/api/tables${path}`, server.url), init);

/** A bare socket, to send things the real client never would. */
class Raw {
  got: ServerMessage[] = [];
  closed: number | null = null;
  readonly ws: WebSocket;
  constructor(code: string) {
    this.ws = new WebSocket(new URL(`/api/tables/${code}/socket`, server.url).href.replace('http', 'ws'));
    this.ws.onmessage = (e) => this.got.push(JSON.parse(String(e.data)));
    this.ws.onclose = (e) => { this.closed = e.code; };
  }
  say(m: ClientMessage) { this.ws.send(JSON.stringify(m)); }
  async hello(token: string | null = null) {
    await until(() => this.ws.readyState === 1, 'socket to open');
    this.say({ type: 'hello', version: 1, token, name: 'Bia', face: 'bia' });
    await until(() => this.last('table'), 'a seat');
    return this;
  }
  last<T extends ServerMessage['type']>(type: T) { return this.got.findLast((m) => m.type === type) as Extract<ServerMessage, { type: T }> | undefined; }
}

test('makes a table, and shows who is there before you sit down', async () => {
  const code = await makeTable(server.url, { seats: 3, clock: 150 });
  const settings = { ...DEFAULT_SETTINGS, seats: 3, clock: 150 };
  expect(await (await api(`/${code}`)).json()).toEqual({ seats: [], open: 3, phase: 'waiting', host: null, settings });
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
  await new Raw(code).hello();
  expect(await (await api(`/${code.toLowerCase()}`)).json()).toEqual({ seats: [{ name: 'Bia', face: 'bia' }], open: 2, phase: 'waiting', host: { name: 'Bia', face: 'bia' }, settings });
});

test('wrong requests', async () => {
  expect((await api('/ZZZZ')).status).toBe(404);
  expect((await api('/0O1I')).status).toBe(404);
  expect((await api('/ZZZZ/socket')).status).toBe(426);
  expect((await api('/ZZZZ/other')).status).toBe(404);
  expect((await api('')).status).toBe(405);
  expect((await api('', { method: 'POST', body: '{' })).status).toBe(400);
  expect((await api('', { method: 'POST', body: JSON.stringify({ settings: { ...DEFAULT_SETTINGS, rounds: 1000 } }) })).status).toBe(400);
  const ws = new Raw('ZZZZ');
  await until(() => ws.closed, 'the socket to close');
  expect(ws.got).toEqual([{ type: 'error', code: 'no-table' }]);
});

test('only the sites on the list may use it', async () => {
  const from = (Origin: string, method = 'GET') => api('/ZZZZ', { method, headers: { Origin } });
  expect((await from('https://evil.example')).status).toBe(403);
  const ok = await from('https://other.example', 'OPTIONS');
  expect([ok.status, ok.headers.get('Access-Control-Allow-Origin')]).toEqual([204, 'https://other.example']);
  expect((await from(new URL(server.url).origin)).status).toBe(404);
});

test('nonsense gets an error and the table carries on', async () => {
  const code = await makeTable(server.url), a = await new Raw(code).hello(), b = await new Raw(code).hello();
  for (const text of ['', 'null', '{"type":"set"}', 'x'.repeat(100_000), '{"type":"start"}']) b.ws.send(text);
  b.ws.send(new Uint8Array([1, 2, 3]));
  await until(() => b.got.filter((m) => m.type === 'error').length === 6, 'six refusals');
  b.say({ type: 'ready', ready: true });
  await until(() => a.last('table')!.view.seats[1]?.ready, 'the table to go on');
});

test('the same seat opened twice: the newer one plays', async () => {
  const code = await makeTable(server.url), first = await new Raw(code).hello();
  const second = await new Raw(code).hello(first.last('welcome')!.token);
  await until(() => first.closed, 'the first to close');
  expect(first.closed).toBe(CLOSED_ELSEWHERE);
  expect(second.last('table')!.view.seats).toMatchObject([{ connected: true }]);
});

test('someone sending far too much is cut off', async () => {
  const code = await makeTable(server.url), a = await new Raw(code).hello();
  for (let i = 0; i < 200; i++) a.say({ type: 'ping', at: i });
  await until(() => a.closed, 'the socket to close');
  expect(a.closed).toBe(1008);
});

test('leaving closes the socket and frees the seat', async () => {
  const code = await makeTable(server.url), a = await new Raw(code).hello(), b = await new Raw(code).hello();
  a.say({ type: 'leave' });
  await until(() => a.closed && b.last('table')!.view.seats.length === 1, 'the seat to be free');
  expect(b.last('table')!.view.host).toBe(1);
});

// Last: it uses up this address's tries for the next minute.
test('guessing codes is limited, for sockets too', async () => {
  const answers = await Promise.all(Array.from({ length: 80 }, () => api('/ZZZZ')));
  expect(answers.filter((a) => a.status === 429).length).toBeGreaterThan(0);
  const ws = new Raw('ZZZZ');
  await until(() => ws.closed, 'the socket to close');
  expect(ws.got).toEqual([{ type: 'error', code: 'too-many-tries' }]);
});
