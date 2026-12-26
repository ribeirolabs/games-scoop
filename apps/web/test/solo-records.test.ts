import { parseCards } from 'poker-hands';
import { emptySpots, type Cards } from '@scoop/rules';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game, Run } from '../src/solo/run.ts';

const GOOD = parseCards('4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd'); // pays 18
let kept: Map<string, string>;
/** The game as it starts up, with what the device has kept. */
const open = () => { vi.resetModules(); return import('../src/solo/records.ts'); };
const save = (key: string, value: unknown) => kept.set(key, JSON.stringify(value));
const read = (key: string) => JSON.parse(kept.get(key) ?? 'null') as unknown;
const one = (cards: Cards): Game => ({ mode: 'one', cards });
/** What the game kept before there was a choice: no number of cards anywhere. */
const oldRun = (more: Partial<Run> = {}) => ({
  version: 1, id: 'old', mode: 'one', done: [], bestRunBefore: null, over: false, seen: Date.now(),
  deal: { id: 'old-1', dealt: GOOD, boards: [emptySpots().with(8, 'Ks')], deadline: Date.now() + 60_000 } as Run['deal'], ...more,
});
const oldRecords = { one: { bestHand: 40, bestRun: 160 }, two: { bestRound: 77, lastRun: 210 } };
/** As read now, with open face, which nobody had played. */
const oldRead = { ...oldRecords, open: { bestHand: null, bestRun: null }, sleeve: { bestHand: null, bestRun: null }, opensleeve: { bestHand: null, bestRun: null } };

/** Hears what the browser says when another tab saves. */
let storage: (e: { key: string | null }) => void;
beforeEach(() => {
  kept = new Map();
  vi.stubGlobal('addEventListener', (name: string, f: typeof storage) => { if (name === 'storage') storage = f; });
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
});

describe('records from before the choice of cards', () => {
  it('belong to 13 cards, and playing with 15 leaves them alone', async () => {
    save('scoop.solo.records', oldRecords);
    const solo = await open();
    expect(solo.readCards()).toBe(15);
    expect(solo.readRecords(13)).toEqual(oldRead);
    expect(solo.readRecords(15).one.bestHand).toBeNull();

    solo.openRun(one(15));
    const { id, dealt } = solo.readRun(one(15))!.deal!;
    expect(dealt).toHaveLength(15);
    solo.setHand(one(15), id, [dealt.slice(2)]);
    expect(solo.readRecords(15).one.bestHand).not.toBeNull();
    expect(solo.readRecords(13)).toEqual(oldRead);
    expect(read('scoop.solo.records')).toEqual(oldRecords);
    expect((await open()).readRecords(15)).toEqual(solo.readRecords(15));
  });

  it('go on growing with 13 cards', async () => {
    save('scoop.solo.records', { ...oldRecords, one: { bestHand: 10, bestRun: 160 } });
    save('scoop.solo.run.one', oldRun());
    const solo = await open();
    solo.setHand(one(13), 'old-1', [GOOD]);
    const { sleeve: _, opensleeve: __, ...written } = oldRead; // those have a name of their own
    expect(read('scoop.solo.records')).toEqual({ ...written, one: { bestHand: 18, bestRun: 160 } });
  });
});

describe('a run saved half way before the choice of cards', () => {
  it('opens as it was, at the address it always had', async () => {
    save('scoop.solo.run.one', oldRun());
    const solo = await open();
    expect(solo.cardsFor('one')).toBe(13);
    expect(solo.cardsFor('two')).toBe(15);
    solo.openRun(one(13));
    expect(solo.readRun(one(13))).toMatchObject({ id: 'old', cards: 13, deal: { id: 'old-1', dealt: GOOD, boards: [emptySpots().with(8, 'Ks')] } });
  });

  it('stays open next to a run with 15', async () => {
    save('scoop.solo.run.one', oldRun());
    let solo = await open();
    solo.openRun(one(15));
    expect(solo.cardsFor('one')).toBe(15);
    solo = await open();
    expect(solo.runInProgress(one(13))).toEqual({ hand: 1, of: 10 });
    expect(solo.runInProgress(one(15))).toEqual({ hand: 1, of: 10 });
    expect(solo.runInProgress(one(17))).toBeNull();
  });
});

describe('the choice', () => {
  it('is kept, and anything odd means 15', async () => {
    (await open()).chooseCards(17);
    expect((await open()).readCards()).toBe(17);
    for (const odd of [16, '13', null, {}]) { save('scoop.solo.cards', odd); expect((await open()).readCards()).toBe(15); }
  });
  it('deals 17, or 34 for two hands', async () => {
    const solo = await open();
    for (const [mode, cards] of [['one', 17], ['two', 34]] as const) {
      solo.openRun({ mode, cards: 17 });
      expect(new Set(solo.readRun({ mode, cards: 17 })!.deal!.dealt).size).toBe(cards);
    }
  });
});

describe('no clock', () => {
  afterEach(() => { vi.useRealTimers(); });
  const second = parseCards('Ac Ad 3h 5c 6d 7s 8c 9d 2h 5h 8h 9h Jh'); // pays 17
  const MODES = [['one', 'scoop.solo.run.one', GOOD, [GOOD], 18], ['two', 'scoop.solo.run.two', [...GOOD, ...second], [GOOD, second], 35]] as const;
  const DAY = 86_400_000;

  for (const [mode, key, dealt, full, points] of MODES) {
    const game: Game = { mode, cards: 13 }, some = full.map((b, i) => b.map((c, spot) => (spot > 6 + i ? c : null)));
    const withClock = (left: number, boards: unknown = some) => oldRun({ mode, deal: { id: 'old-1', dealt, boards, deadline: Date.now() + left } as never });

    it.each([['long past', -30 * DAY], ['just past', -1], ['to come', 60_000]])(`opens an old saved hand as it was, with a deadline %s, and it can still be set: ${mode}`, async (_, left) => {
      save(key, withClock(left));
      const solo = await open();
      solo.openRun(game);
      const { deal, done } = solo.readRun(game)!;
      expect(done).toEqual([]);
      expect(deal).toEqual({ id: 'old-1', dealt, boards: some });
      expect(solo.runInProgress(game)).toEqual({ hand: 1, of: mode === 'one' ? 10 : 5 });
      solo.setHand(game, 'old-1', full.map((b) => [...b]));
      expect(solo.readRun(game)!.done[0]).toMatchObject({ points, boards: full.map(() => ({ status: 'played' })) });
    });

    it(`leaves a full old hand on the table too, until the player sets it: ${mode}`, async () => {
      save(key, withClock(-DAY, full));
      const solo = await open();
      solo.openRun(game);
      expect(solo.readRun(game)).toMatchObject({ done: [], deal: { boards: full } });
      expect(read('scoop.solo.records')).toBeNull();
    });

    it(`waits for days, open or closed: ${mode}`, async () => {
      vi.useFakeTimers();
      let solo = await open();
      solo.openRun(game);
      const { id, dealt: cards } = solo.readRun(game)!.deal!, boards = some.map(() => emptySpots().with(8, cards[0]!)).map((b, i) => (i ? emptySpots() : b));
      solo.moveCards(game, id, boards);
      const hand = { cards: cards.slice(1).reverse(), sort: null };
      solo.moveHand(game, id, hand);
      const was = solo.readRun(game);
      expect(vi.getTimerCount()).toBe(0);
      vi.advanceTimersByTime(3 * DAY);
      expect(solo.readRun(game)).toBe(was);
      solo = await open();
      solo.openRun(game);
      expect(solo.readRun(game)).toEqual(was);
      solo.moveCards(game, id, some.map(() => emptySpots()));
      expect(solo.readRun(game)!.deal!.boards).toEqual(some.map(() => emptySpots()));
    });

    it(`agrees in two tabs, also when the other one still has the clock: ${mode}`, async () => {
      save(key, withClock(-DAY));
      const a = await open(), hearA = storage;
      a.openRun(game);
      const b = await open(), hearB = storage;
      b.openRun(game);
      a.moveCards(game, 'old-1', full.map((x) => [...x]));
      hearB({ key });
      expect(b.readRun(game)!.deal!.boards).toEqual(full);
      save(key, withClock(-1)); // a tab from before this version
      hearA({ key });
      expect(a.readRun(game)).toMatchObject({ done: [], deal: { boards: some } });
      expect(a.readRun(game)!.deal).not.toHaveProperty('deadline');
      b.setHand(game, 'old-1', full.map((x) => [...x]));
      hearA({ key });
      expect(a.readRun(game)).toMatchObject({ deal: null, done: [{ points }] });
      a.setHand(game, 'old-1', full.map((x) => [...x])); // too late: not twice
      expect(a.readRun(game)!.done).toHaveLength(1);
    });
  }

  it('keeps hands that ran out of time, and the records', async () => {
    const late = { id: 'old-1', dealt: GOOD, boards: [{ spots: emptySpots(), status: 'out-of-time', bonuses: [0, 0, 0], points: 0 }], points: 0, bestBefore: 40 };
    save('scoop.solo.run.one', oldRun({ done: [late as never], deal: null }));
    save('scoop.solo.records', oldRecords);
    const solo = await open();
    solo.openRun(one(13));
    expect(solo.readRun(one(13))!.done).toEqual([late]);
    expect(solo.readRecords(13)).toEqual(oldRead);
    solo.nextHand(one(13));
    expect(solo.readRun(one(13))).toMatchObject({ done: [late], deal: { id: expect.stringMatching(/^old-2-/) } });
  });
});

describe('reset', () => {
  const KEYS = [13, 15, 17].map((n) => (n === 13 ? 'scoop.solo.records' : `scoop.solo.records.${n}`));
  const NONE = { one: { bestHand: null, bestRun: null }, two: { bestRound: null, lastRun: null }, open: { bestHand: null, bestRun: null }, sleeve: { bestHand: null, bestRun: null }, opensleeve: { bestHand: null, bestRun: null } };
  const done = (points: number, bestBefore: number | null) => ({ id: 'x', dealt: GOOD, boards: [{ spots: GOOD, status: 'played', bonuses: [0, 12, 6], points }], points, bestBefore });

  it('is offered for any one record, and for nothing else', async () => {
    save('scoop.solo.run.one', oldRun());
    expect((await open()).hasRecords()).toBe(false);
    save('scoop.solo.records.17', { two: { bestRound: null, lastRun: 0 } });
    expect((await open()).hasRecords()).toBe(true);
  });

  it('clears every record, here and in another tab, and touches nothing else', async () => {
    for (const key of KEYS) save(key, oldRecords);
    save('scoop.solo.cards', 17);
    save('scoop.settings', { name: 'Igor' });
    const other = await open(), hear = storage, solo = await open();
    solo.resetRecords();
    for (const key of KEYS) hear({ key });
    for (const tab of [solo, other, await open()]) {
      expect(tab.hasRecords()).toBe(false);
      for (const cards of [13, 15, 17] as const) expect(tab.readRecords(cards)).toEqual(NONE);
      expect(tab.readCards()).toBe(17);
    }
    expect([...kept.keys()].sort()).toEqual(['scoop.settings', 'scoop.solo.cards', 'scoop.solo.resets']);
  });

  it('keeps an open run, which then sets the first records', async () => {
    save('scoop.solo.records', oldRecords);
    save('scoop.solo.run.one', oldRun({ done: Array.from({ length: 9 }, () => done(5, 40)) as never }));
    const solo = await open(), was = solo.readRun(one(13))!;
    solo.resetRecords();
    const run = solo.readRun(one(13))!;
    expect(run.deal).toEqual(was.deal);
    expect(run.done).toEqual(was.done.map((d) => ({ ...d, bestBefore: null })));
    solo.setHand(one(13), 'old-1', [GOOD]);
    expect(solo.readRun(one(13))).toMatchObject({ bestRunBefore: null });
    expect(solo.readRun(one(13))!.done.at(-1)).toMatchObject({ points: 18, bestBefore: null });
    expect((await open()).readRecords(13)).toEqual({ ...NONE, one: { bestHand: 18, bestRun: 63 } });
  });

  it('takes the old best out of a run that has just ended', async () => {
    save('scoop.solo.records', oldRecords);
    save('scoop.solo.run.one', oldRun({ deal: null, bestRunBefore: 160, done: Array.from({ length: 10 }, () => done(5, 40)) as never }));
    const solo = await open();
    solo.resetRecords();
    expect(kept.get('scoop.solo.run.one')).not.toMatch(/160|40/);
    expect(solo.readRun(one(13))!.done).toHaveLength(10);
  });
});

describe('the game played last', () => {
  const two = (cards: Cards): Game => ({ mode: 'two', cards });

  it('is nothing before the first game', async () => {
    expect((await open()).lastGame()).toBeNull();
  });

  it('is an open run, before the last game that is over', async () => {
    let solo = await open();
    solo.openRun(one(15));
    solo.openRun(two(17));
    expect(solo.lastGame()).toEqual(two(17));
    solo.openRun(one(15)); // looked at again
    solo = await open();
    expect(solo.lastGame()).toEqual(one(15));
    expect(solo.openGames(['one', 'two', 'sleeve'])).toEqual([one(15), two(17)]);
    solo.endRun(one(15));
    solo.clearRun(one(15));
    expect(solo.lastGame()).toEqual(two(17));
    solo.endRun(two(17));
    expect(solo.lastGame()).toEqual(one(15)); // both are over, and this one was played last
  });

  it('goes by the order they were played in, also when the clock is put back', async () => {
    save('scoop.solo.played', { 'one.15': Date.now() + 9_000_000 });
    const solo = await open();
    solo.openRun(one(15));
    solo.openRun(two(15));
    expect(solo.lastGame()).toEqual(two(15));
  });

  it('for whoever played before it was kept: the open run, or a game with a record', async () => {
    save('scoop.solo.records', oldRecords);
    let solo = await open();
    expect(solo.lastGame()).toEqual(one(13));
    save('scoop.solo.run.two', { ...oldRun(), mode: 'two', deal: { id: 'old-1', dealt: [...GOOD, ...GOOD], boards: [emptySpots(), emptySpots()] } });
    solo = await open();
    expect(solo.lastGame()).toEqual(two(13));
    expect(solo.readRecords(13)).toEqual(oldRead);
    expect(kept.has('scoop.solo.played')).toBe(false);
  });

  it('a run from another device shows up, after those played here', async () => {
    const solo = await open();
    solo.openRun(one(15));
    solo.putSolo({ ...solo.keptSolo(), runs: [...solo.keptSolo().runs, { ...solo.readRun(one(15))!, id: 'there', cards: 17 }] });
    expect(solo.openGames(['one'])).toEqual([one(15), one(17)]);
    solo.endRun(one(15));
    expect(solo.lastGame()).toEqual(one(17));
  });

  it('nonsense on the device is no game', async () => {
    save('scoop.solo.played', { 'one.15': 'x', 'nine.3': 4, 'two.13': -1 });
    expect((await open()).lastGame()).toBeNull();
  });
});
