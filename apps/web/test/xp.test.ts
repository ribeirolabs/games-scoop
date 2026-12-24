import type { TableView } from '@scoop/protocol';
import { DEFAULT_SETTINGS, emptySpots, settle, type Entry, type Rows } from '@scoop/rules';
import { parseCards } from 'poker-hands';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { seat } from '../src/dev/fakeNet.ts';
import { BACKS } from '../src/settings.ts';
import type { BoardResult, Done, Game, Run } from '../src/solo/run.ts';
import { levelOf, matchEarned, opened, roundEarned, soloEarned, UNLOCKS, XP, xpFor } from '../src/xp/xp.ts';

const rows = (t: string) => t.split('|').map(parseCards) as Rows;
const GOOD = rows('4c 4s 2c|Ts Th Td 7c 7h|Ks Kh Kd Qs Qd'), WEAK = rows('2h 3s 5c|4h 4d 8c 9d Jh|As Ah 6d 8s Jc'), FOUL = rows('Ac Ad 3h|5c 6h 7s 9c Tc|2d 5h 8h 9h 3d');
const table = (entries: Entry[], more: Partial<TableView> = {}): TableView => {
  const result = settle(entries);
  return {
    code: 'K7Q2', phase: 'showdown', settings: DEFAULT_SETTINGS, round: 1, you: 0, host: 0, deadline: 1, hand: null, facts: null,
    seats: entries.map((_, i) => seat(i, 'A', 'teo', { total: result.players[i]!.points })),
    showdown: { seats: entries.map((_, i) => i), rows: entries.map((e) => (e.status === 'played' ? e.rows : null)), result, before: entries.map(() => 0) }, ...more,
  };
};
const played = (r: Rows): Entry => ({ status: 'played', rows: r });
const board = (points: number, status: BoardResult['status'] = 'played'): BoardResult => ({ spots: GOOD.flat(), status, bonuses: [0, 0, points], points });
const done = (id: string, ...boards: BoardResult[]): Done => ({ id, dealt: GOOD.flat(), boards, points: boards.reduce((n, b) => n + b.points, 0), bestBefore: null });

let kept: Map<string, string>, blocked: boolean;
let hear: ((e: { key: string | null; newValue: string | null }) => void)[];
const KEY = 'scoop.xp', save = (key: string, value: unknown) => kept.set(key, JSON.stringify(value));
/** A tab as it starts up, with what the device has kept. */
const open = async () => {
  vi.resetModules();
  hear = [];
  const store = await import('../src/xp/store.ts'), solo = await import('../src/solo/records.ts'), settings = await import('../src/settings.ts'), listeners = hear;
  return { ...store, solo, settings, xp: () => store.experience().xp, storage: (key: string | null = KEY) => listeners.forEach((f) => f({ key, newValue: key && (kept.get(key) ?? null) })) };
};
beforeEach(() => {
  kept = new Map();
  blocked = false;
  const mayI = () => { if (blocked) throw new Error('blocked'); };
  vi.stubGlobal('addEventListener', (name: string, f: (typeof hear)[number]) => { if (name === 'storage') hear.push(f); });
  vi.stubGlobal('localStorage', { getItem: (k: string) => { mayI(); return kept.get(k) ?? null; }, setItem: (k: string, v: string) => { mayI(); kept.set(k, v); }, removeItem: (k: string) => kept.delete(k) });
});

describe('what a hand gives', () => {
  it('alone: for playing, for no foul, and half the points', () => {
    expect(soloEarned(done('a', board(18)))!.xp).toBe(24);
    expect(soloEarned(done('a', board(7)))!.xp).toBe(19); // rounded up
    expect(soloEarned(done('a', board(0)))!.xp).toBe(15);
    expect(soloEarned(done('a', board(0, 'foul')))!.xp).toBe(10);
    expect(soloEarned(done('a', board(18), board(0, 'foul')))!.xp).toBe(34);
    expect(soloEarned(done('a', board(0, 'out-of-time')))).toBeNull();
  });
  it('with friends: losing takes nothing away', () => {
    const won = roundEarned(table([played(GOOD), played(WEAK)]))!, points = settle([played(GOOD), played(WEAK)]).players[0]!.points;
    expect(points).toBeGreaterThan(0);
    expect(won.xp).toBe(15 + Math.ceil(points / 2));
    expect(roundEarned(table([played(GOOD), played(WEAK)], { you: 1 }))!.xp).toBe(15);
    expect(roundEarned(table([played(FOUL), played(WEAK)]))!.xp).toBe(10);
  });
  it('with friends: nothing for a hand that was not finished, or not dealt', () => {
    expect(roundEarned(table([{ status: 'out-of-time' }, played(WEAK)]))).toBeNull();
    expect(roundEarned(table([{ status: 'sat-out' }, played(WEAK)]))).toBeNull();
    expect(roundEarned(table([played(GOOD), played(WEAK)], { you: 3 }))).toBeNull();
    expect(roundEarned(table([played(GOOD)], { showdown: null }))).toBeNull();
  });
  it('for first place, shared or not, once the match is over', () => {
    const end = (totals: number[], more: Partial<TableView> = {}) => matchEarned(table([played(GOOD), played(WEAK)], { phase: 'finished', seats: totals.map((total, i) => seat(i, 'A', 'teo', { total })), ...more }));
    expect(end([5, -5])!.xp).toBe(XP.match);
    expect(end([5, 5, -10])!.xp).toBe(XP.match);
    expect(end([-5, 5])).toBeNull();
    expect(end([0, 0])).toBeNull();
    expect(end([5, -5], { phase: 'standings' })).toBeNull();
    expect(end([5, -5], { showdown: null })!.xp).toBe(XP.match);
  });
});

describe('levels', () => {
  it('start at 1 and turn over exactly at their number', () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, of: 150 });
    expect(levelOf(149).level).toBe(1);
    expect(levelOf(150)).toEqual({ level: 2, into: 0, of: 225 });
    for (let n = 2; n < 60; n++) { expect(levelOf(xpFor(n)).level).toBe(n); expect(levelOf(xpFor(n) - 1).level).toBe(n - 1); }
  });
  it('open every back once, the first three from the start', () => {
    expect(UNLOCKS.map((u) => u.id).sort()).toEqual([...BACKS].sort());
    expect(opened(0, 1).map((u) => u.id)).toEqual(['lattice', 'moon', 'palm']);
    expect(opened(1, 1)).toEqual([]);
    expect(opened(1, 2).map((u) => u.id)).toEqual(['harlequin']);
    expect(opened(2, 5).map((u) => u.id)).toEqual(['pinstripe', 'bricks']);
    expect(opened(15, 99)).toEqual([]);
  });
});

describe('counting', () => {
  const game: Game = { mode: 'one', cards: 13 };
  const run = (...hands: Done[]): Run => ({ version: 1, id: 'r', mode: 'one', cards: 13, done: hands, deal: null, bestRunBefore: null, over: false });
  const round = table([played(GOOD), played(WEAK)]), worth = roundEarned(round)!.xp;

  it('a solo hand once, however often it is set, opened or looked at', async () => {
    save('scoop.solo.run.one', { ...run(), deal: { id: 'r-1', dealt: GOOD.flat(), boards: [emptySpots()] } });
    let tab = await open();
    expect(tab.xp()).toBe(0);
    tab.solo.setHand(game, 'r-1', [GOOD.flat()]);
    tab.solo.setHand(game, 'r-1', [GOOD.flat()]);
    expect(tab.xp()).toBe(24);
    tab = await open();
    expect(tab.xp()).toBe(24);
    tab.solo.nextHand(game);
    tab.solo.endRun(game);
    expect((await open()).xp()).toBe(24);
  });
  it('a round once: in the showdown, the standings, on a later visit and with a friend gone', async () => {
    let tab = await open();
    for (const phase of ['showdown', 'standings', 'standings'] as const) tab.countTable({ ...structuredClone(round), phase });
    tab = await open();
    tab.countTable({ ...structuredClone(round), phase: 'standings', seats: round.seats.map((s) => ({ ...s, connected: false })) });
    expect(tab.xp()).toBe(worth);
  });
  it('the same round number again when it has other cards, as in the next match', async () => {
    const tab = await open();
    tab.countTable(round);
    tab.countTable(table([played(WEAK), played(GOOD)]));
    expect(tab.xp()).toBe(worth + 15);
  });
  it('the end of a match once, and the last round only once with it', async () => {
    const tab = await open(), end = { ...round, phase: 'finished' as const };
    tab.countTable(round);
    tab.countTable(end);
    tab.countTable({ ...end, seats: end.seats.map((s) => ({ ...s, away: true })) });
    expect(tab.xp()).toBe(worth + XP.match);
  });
  it('hands from before there was experience, as far as they are still on the device', async () => {
    save('scoop.solo.run.one', run(done('r-1', board(18)), done('r-2', board(0, 'foul'))));
    save('scoop.solo.records', { one: { bestHand: 40, bestRun: 160 } });
    expect((await open()).xp()).toBe(34);
    expect((await open()).xp()).toBe(34);
  });
  it('stays when the solo records are reset', async () => {
    save('scoop.solo.run.one', run(done('r-1', board(18))));
    save('scoop.solo.records', { one: { bestHand: 40, bestRun: 160 } });
    const tab = await open();
    tab.solo.resetRecords();
    expect(tab.xp()).toBe(24);
    expect((await open()).xp()).toBe(24);
  });
});

describe('two tabs', () => {
  const a1 = table([played(GOOD), played(WEAK)]), b1 = table([played(WEAK), played(GOOD)], { code: 'AAAA' }), all = roundEarned(a1)!.xp + roundEarned(b1)!.xp;
  it('add up, and the same hand in both is one hand', async () => {
    const a = await open(), b = await open();
    a.countTable(a1);
    b.countTable(b1); // has not heard of the other one yet
    b.countTable(a1);
    a.storage();
    expect([a.xp(), b.xp(), (await open()).xp()]).toEqual([all, all, all]);
  });
  it('put back what the other one wrote over', async () => {
    const a = await open(), b = await open(), before = kept.get(KEY);
    a.countTable(a1);
    if (before === undefined) kept.delete(KEY); // b saves at the same moment, from what it knew
    b.countTable(b1);
    a.storage();
    expect(a.xp()).toBe(all);
    b.storage();
    expect(b.xp()).toBe(all);
    expect((await open()).xp()).toBe(all);
  });
  it('both start over when the device is wiped', async () => {
    const a = await open();
    a.countTable(a1);
    kept.clear();
    a.storage(null);
    expect(a.xp()).toBe(0);
  });
});

describe('storage', () => {
  const round = table([played(GOOD), played(WEAK)]), worth = roundEarned(round)!.xp;
  it('blocked: it counts for as long as the page is open', async () => {
    blocked = true;
    const tab = await open();
    tab.countTable(round);
    tab.countTable(round);
    expect(tab.xp()).toBe(worth);
  });
  it('damaged: keeps what makes sense and goes on', async () => {
    for (const odd of ['{', '[]', '7', 'null', '"x"', '{"hands":5}', '{"hands":null}']) {
      kept.set(KEY, odd);
      const tab = await open();
      expect(tab.experience()).toMatchObject({ xp: 0, level: 1, told: 1 });
      tab.countTable(round);
      expect((await open()).xp()).toBe(worth);
    }
    save(KEY, { version: 1, hands: { a: 20, b: -5, c: 'x', d: 1e9, e: 1.5, f: null }, told: 40 });
    expect((await open()).experience()).toMatchObject({ xp: 20, told: 1 });
  });
});

describe('card backs', () => {
  it('open at their level and not before, and are news once', async () => {
    save(KEY, { version: 1, hands: { a: 149 }, told: 1 });
    let tab = await open();
    expect([tab.hasBack('palm', 1), tab.hasBack('harlequin', tab.experience().level)]).toEqual([true, false]);
    save(KEY, { version: 1, hands: { a: 149, b: 1 }, told: 1 });
    tab = await open();
    expect(tab.hasBack('harlequin', tab.experience().level)).toBe(true);
    expect(tab.hasBack('pinstripe', tab.experience().level)).toBe(false);
    expect(tab.experience().told).toBe(1);
    tab.tellUpTo(2);
    expect((await open()).experience().told).toBe(2);
  });
  it('the one in use stays in use, old or new, whatever happens to the rest', async () => {
    for (const back of ['moon', 'koi'] as const) {
      save('scoop.settings', { back, sound: false });
      const tab = await open();
      expect(tab.settings.settings()).toMatchObject({ back, sound: false });
      expect(tab.hasBack(back, 1)).toBe(true);
    }
  });
  it('one nobody knows becomes the first', async () => {
    save('scoop.settings', { back: 'gone', sound: false });
    expect((await open()).settings.settings()).toMatchObject({ back: 'lattice', sound: false });
  });
});
