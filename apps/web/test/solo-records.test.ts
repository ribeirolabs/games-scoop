import { parseCards } from 'poker-hands';
import { emptySpots, type Cards } from '@scoop/rules';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  deal: { id: 'old-1', dealt: GOOD, boards: [emptySpots().with(8, 'Ks')], deadline: Date.now() + 60_000 }, ...more,
});
const oldRecords = { one: { bestHand: 40, bestRun: 160 }, two: { bestRound: 77, lastRun: 210 } };

beforeEach(() => {
  kept = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
});

describe('records from before the choice of cards', () => {
  it('belong to 13 cards, and playing with 15 leaves them alone', async () => {
    save('scoop.solo.records', oldRecords);
    const solo = await open();
    expect(solo.readCards()).toBe(15);
    expect(solo.readRecords(13)).toEqual(oldRecords);
    expect(solo.readRecords(15).one.bestHand).toBeNull();

    solo.openRun(one(15));
    const { id, dealt } = solo.readRun(one(15))!.deal!;
    expect(dealt).toHaveLength(15);
    solo.setHand(one(15), id, [dealt.slice(2)]);
    expect(solo.readRecords(15).one.bestHand).not.toBeNull();
    expect(solo.readRecords(13)).toEqual(oldRecords);
    expect(read('scoop.solo.records')).toEqual(oldRecords);
    expect((await open()).readRecords(15)).toEqual(solo.readRecords(15));
  });

  it('go on growing with 13 cards', async () => {
    save('scoop.solo.records', { ...oldRecords, one: { bestHand: 10, bestRun: 160 } });
    save('scoop.solo.run.one', oldRun());
    const solo = await open();
    solo.setHand(one(13), 'old-1', [GOOD]);
    expect(read('scoop.solo.records')).toEqual({ ...oldRecords, one: { bestHand: 18, bestRun: 160 } });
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
