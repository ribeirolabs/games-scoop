import { NOTHING, PLAYER_MESSAGE_MAX, type SyncAnswer } from '@scoop/player';
import { expect, test } from 'vitest';
import { localServer } from './server.ts';

const server = localServer({ ALLOWED_ORIGINS: 'https://games.example' });
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(new URL(`/api/players${path}`, server.url), { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers });
const newCode = async () => ((await (await post('', {})).json()) as { code: string }).code;
const some = { ...NOTHING, hands: { abcd1234: 24 } };

test('a code, a player behind it, and nobody else', async () => {
  const [mine, other] = [await newCode(), await newCode()];
  expect(mine).toMatch(/^[A-HJ-NP-Z2-9]{12}$/);
  expect(mine).not.toBe(other);
  expect((await post('/sync', { code: mine, since: 0, save: some })).status).toBe(200);
  expect(((await (await post('/sync', { code: mine, since: 0, save: null })).json()) as SyncAnswer).save).toEqual(some);
  expect(((await (await post('/sync', { code: other, since: 0, save: null })).json()) as SyncAnswer).save).toEqual(NOTHING);

  expect((await post('/delete', { code: mine })).status).toBe(200);
  const gone = await post('/sync', { code: mine, since: 0, save: some });
  expect([gone.status, await gone.json()]).toEqual([404, { error: 'no-player' }]);
  expect((await post('/sync', { code: other, since: 0, save: null })).status).toBe(200);
});

test('wrong requests', async () => {
  const code = await newCode();
  const status = async (path: string, body: unknown) => (await post(path, body)).status;
  expect(await status('/sync', { code: 'AAAAAAAAAAAA', since: 0, save: some })).toBe(404);
  expect(await status('/delete', { code: 'AAAAAAAAAAAA' })).toBe(404);
  for (const body of ['', '{', 'null', '[]', {}, { code: 'short', since: 0, save: null }, { code: 12, since: 0, save: null }, { code: { toString: 1 }, since: 0, save: null }, { code, since: -1, save: null }, { code, since: '0', save: null }, { code, since: 0 }, { code, since: 0, save: { ...NOTHING, runs: { a: 1 } } }])
    expect(await status('/sync', body), JSON.stringify(body)).toBe(400);
  expect(await status('/sync', { code, since: 0, save: null, more: 'x'.repeat(PLAYER_MESSAGE_MAX) })).toBe(400);
  expect(await status('/other', { code })).toBe(404);
  expect(await status(`/${code}/socket`, {})).toBe(404);
  expect((await fetch(new URL('/api/players', server.url))).status).toBe(405);
});

test('only the sites on the list may use it, and they need not ask first', async () => {
  expect((await post('', {}, { Origin: 'https://evil.example' })).status).toBe(403);
  const ok = await post('', {}, { Origin: 'https://games.example' });
  expect([ok.status, ok.headers.get('Access-Control-Allow-Origin')]).toEqual([201, 'https://games.example']);
});

// Last: it uses up this address's tries for the next minute.
test('guessing is limited, right or wrong, and so is making codes. Tables go on', async () => {
  const code = await newCode(), many = (path: string, body: object, n: number) => Promise.all(Array.from({ length: n }, async () => (await post(path, body)).status));
  expect(await many('/sync', { code: 'AAAAAAAAAAAA', since: 0, save: null }, 80)).toContain(429);
  expect((await post('/sync', { code, since: 0, save: null })).status).toBe(429);
  expect(await many('', {}, 15)).toContain(429);
  expect((await fetch(new URL('/api/tables/ZZZZ', server.url))).status).toBe(404);
});
