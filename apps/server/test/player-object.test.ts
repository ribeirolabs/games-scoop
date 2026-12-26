import { EMPTY_DAYS, endKey, KEPT_DAYS, LIMITS, NOTHING, type Run, type Save, type SyncAnswer } from '@scoop/player';
import type { Card } from 'poker-hands';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { shelf } from './shelf.ts';

const DAY = 86_400_000;
let box: Awaited<ReturnType<typeof shelf>>;
beforeEach(async () => { vi.useFakeTimers({ now: Date.UTC(2026, 11, 24) }); box = await shelf(); });
afterEach(() => vi.useRealTimers());

const some = (more: Partial<Save>): Save => ({ ...NOTHING, ...more });
const hands = (n: number, from = 0) => Object.fromEntries(Array.from({ length: n }, (_, i) => [((i + from) * 7_919_000_003 % 36 ** 8).toString(36).padStart(8, '0'), 15]));
const sync = (since: number, save: unknown = null) => { const answer = box.object.sync(since, save); return answer.startsWith('{') ? (JSON.parse(answer) as SyncAnswer) : answer; };

test('nobody is there until someone asks for a code, and looking stores nothing', () => {
  expect(sync(0)).toBe('no-player');
  expect(sync(0, some({ hands: hands(1) }))).toBe('no-player');
  expect(box.object.erase()).toBe(false);
  expect([box.kept.size, box.rows.written, box.alarm]).toEqual([0, 0, null]);
  expect([box.object.create(), box.object.create()]).toEqual([true, false]);
});

test('keeps what it is sent, asleep or not, and tells only what is new', () => {
  box.object.create();
  const first = sync(0, some({ hands: hands(40), set: { back: { at: 5, value: 'koi' } } })) as SyncAnswer;
  box.sleep();
  expect((sync(0) as SyncAnswer).save).toMatchObject({ hands: hands(40), set: { back: { value: 'koi' } } });
  expect((sync(first.rev) as SyncAnswer).save).toEqual(NOTHING);
  const second = sync(first.rev, some({ set: { back: { at: 6, value: 'cat' } } })) as SyncAnswer;
  expect(second.save).toEqual(NOTHING); // they sent it, so they know
  box.sleep();
  const other = sync(first.rev, some({ hands: { zzzzzzzz: 20 } })) as SyncAnswer;
  expect(other.save).toMatchObject({ hands: {}, set: { back: { value: 'cat' } } });
  expect((sync(second.rev) as SyncAnswer).save.hands).toMatchObject({ zzzzzzzz: 20 });
});

test('one more hand is a few rows, however many there are, and the same again is none', () => {
  box.object.create();
  for (let i = 0; i < 10; i++) sync(0, some({ hands: hands(3000, i * 3000) }));
  box.rows.written = 0;
  sync(0, some({ hands: { abcdefgh: 20 } }));
  expect(box.rows.written).toBe(2);
  sync(0, some({ hands: { abcdefgh: 20 } }));
  sync(0);
  expect(box.rows.written).toBe(2);
});

test('refuses nonsense whole, and too much', () => {
  box.object.create();
  for (const save of [{}, [], 'x', { ...NOTHING, hands: { abcd1234: -5 } }, { ...NOTHING, set: { back: { at: Date.now() + DAY, value: 'koi' } } }]) expect(sync(0, save)).toBe('bad-message');
  for (let i = 0; i < LIMITS.hands / 3000; i++) sync(0, some({ hands: hands(3000, i * 3000) }));
  expect(sync(0, some({ hands: { abcdefgh: 20 } }))).toBe('full');
  expect(Object.keys((sync(0) as SyncAnswer).save.hands)).toHaveLength(LIMITS.hands);
});

test('so many changes a day and no more, and tomorrow again', () => {
  box.object.create();
  const change = (i: number) => sync(0, some({ told: { back: 2 + i } }));
  for (let i = 0; i < 500; i++) expect(change(i)).toMatchObject({ rev: 2 + i });
  expect(change(500)).toBe('too-many-tries');
  expect(sync(0)).toMatchObject({ save: { told: { back: 501 } } }); // reading still works
  vi.setSystemTime(Date.now() + DAY);
  expect(change(500)).toMatchObject({ save: { told: { back: 502 } } });
});

test('goes after a year with nobody, counted from the last visit', async () => {
  box.object.create();
  sync(0, some({ hands: hands(1) }));
  const start = Date.now();
  vi.setSystemTime(box.alarm!);
  await box.object.alarm();
  expect(box.alarm).toBe(start + KEPT_DAYS * DAY);
  vi.setSystemTime(start + 200 * DAY);
  sync(0);
  vi.setSystemTime(box.alarm!);
  await box.object.alarm();
  expect(sync(0)).toMatchObject({ rev: 2 }); // which also counts as a visit
  expect(box.alarm).toBe(start + (200 + KEPT_DAYS) * DAY);
  vi.setSystemTime(Date.now() + (KEPT_DAYS + 1) * DAY);
  await box.object.alarm();
  expect([sync(0), box.kept.size]).toEqual(['no-player', 0]);
});

test('a code nobody ever used goes after a week', async () => {
  box.object.create();
  expect(box.alarm).toBe(Date.now() + EMPTY_DAYS * DAY);
  vi.setSystemTime(box.alarm!);
  await box.object.alarm();
  expect([sync(0), box.kept.size]).toEqual(['no-player', 0]);
});

test('deleting leaves nothing', () => {
  box.object.create();
  sync(0, some({ hands: hands(40) }));
  expect(box.object.erase()).toBe(true);
  expect([box.kept.size, box.alarm, sync(0)]).toEqual([0, null, 'no-player']);
});

test('runs with special cards are kept apart, told like the rest, and an app from before them takes none away', () => {
  const deck = 'As Ks Qs Js Ts 9s 8s 7s 6s 5s 4s 3s 2s Ah Kh'.split(' ') as Card[];
  const run = { version: 1, id: 'r', mode: 'sleeve', cards: 15, done: [], deal: { id: 'r-1', dealt: deck, boards: [Array(13).fill(null)] }, bestRunBefore: null, over: false, sleeve: { step: 1, held: ['look'], passed: 1, more: false, win: null } } as Run;
  box.object.create();
  const { rev } = sync(0, some({ hands: hands(2), sleeves: { r: { at: 5, run } } })) as SyncAnswer;
  box.sleep();
  expect((sync(0) as SyncAnswer).save.sleeves).toEqual({ r: { at: 5, run } });
  const { sleeves: _, ...old } = some({ hands: { zzzzzzzz: 20 }, set: { back: { at: 5, value: 'koi' } } });
  expect(sync(rev, old)).toMatchObject({ rev: rev + 1 });
  box.sleep();
  expect((sync(0) as SyncAnswer).save).toMatchObject({ sleeves: { r: { run: { sleeve: { held: ['look'] } } } }, set: { back: { value: 'koi' } }, hands: { zzzzzzzz: 20 } });
  // The end of it is among the hands, and takes it away.
  sync(0, some({ hands: { [endKey('r')]: 0 } }));
  expect((sync(0) as SyncAnswer).save.sleeves).toEqual({});
});
