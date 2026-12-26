import { DECK, shuffle, type Card } from 'poker-hands';
import { drawNew, emptySpots, offer, placedCount, type Special, type Spots } from '@scoop/rules';
import { readRun } from '@scoop/player';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deal, endTurn, finish, giveUp, inFantasy, isLast, newRun, NO_RECORDS, OPEN_CARDS, openTurn, streakOf, totalOf, type Game, type Run } from '../src/solo/run.ts';
import { goOn, keep, lastTurnOf, leftOutOf, mustThrow, pick, playOpen, seenIn, useOf, type Picked } from '../src/solo/sleeve.ts';
import { leftOutXY, layoutTable } from '../src/table/layout.ts';
import { Device, fakeServer } from './devices.ts';

/** The four special cards of open face, in a run. What each does to the cards is tested in packages/rules. */
const GAME: Game = { mode: 'opensleeve', cards: OPEN_CARDS }, ALL: Special[] = ['slip', 'found', 'fresh', 'rewind'];
const dice = (seed: number) => (n: number) => { seed = (seed * 1664525 + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * n); };
const holding = (held: Special[], cards: readonly Card[] = DECK): Run => { const run = newRun(GAME, 'r'); return deal({ ...run, sleeve: { ...run.sleeve!, held } }, cards); };
/** The first `n` cards of the turn go to the first free spots, and nothing else of it lies on the board. */
const down = (run: Run, n: number): Spots => { const { before, now } = openTurn(run)!, spots = [...before]; for (const c of now.slice(0, n)) spots[spots.indexOf(null)] = c; return spots; };
const turns = (run: Run, ...counts: number[]) => counts.reduce((r, n) => { const next = endTurn(r, r.deal!.id, down(r, n)); expect(next).not.toBe(r); return next; }, run);
const use = (run: Run, card: Special, picked: Picked = {}, draw = (n: number) => drawNew(n, seenIn(run))) => playOpen(run, run.deal!.id, run.sleeve!.held.indexOf(card), picked, draw);
const asks = (run: Run) => { const { now, least, place, turn } = openTurn(run)!; return [turn, now.length, least, place]; };
/** What is kept can always be read back, here and by the server. */
const kept = (run: Run): Run => { if (run.done.length < 10 && (run.deal || run.done.length)) expect(readRun(JSON.parse(JSON.stringify(run)))).toEqual({ ...run, over: false }); return run; };

describe('when they work', () => {
  const says = (run: Run) => run.sleeve!.held.map((card) => useOf(run, card));
  it('from the second turn, Fresh deal at once, and Lost and found once something was left out', () => {
    const run = holding(ALL);
    expect(says(run)).toEqual(['later-turn', 'later-turn', 'fresh', 'later-turn']);
    expect(says(turns(run, 5))).toEqual(['slip', 'none-out', 'fresh', 'rewind']);
    expect(says(turns(run, 4))).toEqual(ALL);
    expect(says(turns(run, 5, 2))).toEqual(ALL);
  });
  it('never in Fantasyland, and after a hand they wait for the next one', () => {
    const queens = ['Qs', 'Qd', '2c', 'Ks', 'Kh', 'Kd', '3s', '4s', 'As', 'Ah', 'Ad', '5s', '6s'] as Card[], out = DECK.filter((c) => !queens.includes(c));
    let run = holding(ALL, [...queens.slice(0, 5), ...[5, 7, 9, 11].flatMap((i, k) => [...queens.slice(i, i + 2), out[k]!]), ...out.slice(4)]);
    while (!openTurn(run)!.last) run = turns(run, openTurn(run)!.place);
    run = finish(run, NO_RECORDS, [down(run, 2)]).run;
    expect(run.done).toHaveLength(1);
    expect(says(run)).toEqual(ALL.map(() => 'at-table'));
    run = deal(run, DECK);
    expect(inFantasy(run)).toBe(true);
    expect(says(run)).toEqual(ALL.map(() => 'not-fantasy'));
    for (const card of ALL) expect(use(run, card, { card: DECK[0], spot: 3 })).toBe(run);
  });
});

describe('what they do to a run', () => {
  it('each works once, is gone after it, and counts as a step', () => {
    const start = turns(holding(ALL), 4, 2);
    for (const [card, picked] of [['slip', { card: start.deal!.boards[0]![0]!, spot: 12 }], ['found', { card: leftOutOf(start)[0] }], ['fresh', {}], ['rewind', {}]] as [Special, Picked][]) {
      const run = kept(use(start, card, picked));
      expect(run.sleeve).toMatchObject({ held: ALL.filter((c) => c !== card), step: start.sleeve!.step + 1 });
      expect(run.deal!.id).toBe(start.deal!.id);
      expect(playOpen(start, 'other', ALL.indexOf(card), picked, () => [])).toBe(start);
    }
    // Not without the choice that belongs to it.
    for (const [card, picked] of [['slip', {}], ['slip', { card: start.deal!.boards[0]![0]! }], ['slip', { card: start.deal!.boards[0]![0]!, spot: 1 }], ['found', {}], ['found', { card: openTurn(start)!.now[0] }]] as [Special, Picked][]) expect(use(start, card, picked)).toBe(start);
  });
  it('Fresh deal: what burned never comes back in this hand, and is not among the cards left out', () => {
    const start = turns(holding(['fresh', 'fresh']), 5), old = openTurn(start)!.now, run = kept(use(start, 'fresh'));
    expect(run.deal!.out).toEqual(old);
    expect(openTurn(run)!.now.some((c) => start.deal!.dealt.includes(c))).toBe(false);
    expect(use(run, 'fresh', {}, () => [...old])).toBe(run);
    expect(leftOutOf(turns(run, 2)).some((c) => old.includes(c))).toBe(false);
  });
  it('Rewind: the same cards again, and after it the ones that were just seen', () => {
    const start = turns(holding(['rewind']), 5, 2), run = kept(use(start, 'rewind'));
    expect(lastTurnOf(start)).toEqual(start.deal!.dealt.slice(5, 7));
    expect(asks(run)).toEqual([1, 3, 2, 2]);
    expect(openTurn(run)!.now).toEqual(start.deal!.dealt.slice(5, 8));
    expect(openTurn(turns(run, 2))!.now).toEqual(openTurn(start)!.now);
  });
  it('Lost and found: one more to choose from, as many to place', () => {
    const start = turns(holding(['found']), 5, 2), run = kept(use(start, 'found', { card: leftOutOf(start)[0] }));
    expect([asks(start), asks(run)]).toEqual([[2, 3, 2, 2], [2, 4, 2, 2]]);
  });
  it('whole runs with everything in any order: always readable, 13 cards in every hand, and the streak in the points', () => {
    const played: Partial<Record<Special, number>> = {};
    for (let seed = 1; seed <= 24; seed++) {
      const d = dice(seed), any = <T>(all: readonly T[]) => all[d(all.length)]!, chance = { offer: () => offer('opensleeve', OPEN_CARDS, d), shuffled: () => shuffle(DECK, d) };
      let run = deal(newRun(GAME, `r${seed}`), shuffle(DECK, d)), step = run.sleeve!.step;
      const go = (next: Run) => { kept(next); expect(next.sleeve!.step).toBeGreaterThan(step); step = next.sleeve!.step; run = next; };
      while (!isLast(run)) {
        if (run.sleeve!.win) {
          if (run.sleeve!.win.picked === null) go(pick(run, d(3)));
          go(keep(run, mustThrow(run.sleeve!) ? d(3) : null, chance));
        } else if (!run.deal) go(goOn(run, chance));
        else {
          // More of them than anyone would win.
          if (run.sleeve!.held.length < 2) run = { ...run, sleeve: { ...run.sleeve!, held: [...run.sleeve!.held, any(ALL)] } };
          const { id, boards } = run.deal!, at = d(2), card = run.sleeve!.held[at]!, open = openTurn(run)!, set = open.before.filter((c) => c !== null), free = boards[0]!.flatMap((c, i) => (c ? [] : [i]));
          if (d(2) && useOf(run, card) === card) {
            played[card] = (played[card] ?? 0) + 1;
            go(playOpen(run, id, at, { card: card === 'slip' ? any(set) : leftOutOf(run)[0], spot: any(free) }, (n) => drawNew(n, seenIn(run), d)));
          } else if (!d(40)) go(giveUp(run, NO_RECORDS, id).run);
          else {
            const spots = down(run, open.least + d(open.place - open.least + 1));
            go(open.last ? finish(run, NO_RECORDS, [spots]).run : endTurn(run, id, spots));
          }
        }
      }
      for (const { boards, points } of run.done) if (points) expect(placedCount(boards[0]!.spots)).toBe(13);
      expect(totalOf(run)).toBeGreaterThanOrEqual(run.done.reduce((n, h) => n + h.points, 0) + Math.max(0, streakOf(run) - 1) * 2);
    }
    for (const card of ALL) expect(played[card]).toBeGreaterThan(20);
  }, 20_000);
});

describe('kept on the device', () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('addEventListener', () => {});
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  });
  const open = async () => { vi.resetModules(); return import('../src/solo/records.ts'); };
  it.each(['fresh', 'rewind', 'found', 'slip'] as const)('closing the app after %s gives no other try', async (card) => {
    const start = turns(holding([card], shuffle(DECK, dice(3))), 5, 2);
    store.set('scoop.solo.run.opensleeve.17', JSON.stringify(start));
    let app = await open();
    app.playOpenSpecial(GAME, start.deal!.id, 0, { card: card === 'slip' ? start.deal!.boards[0]![0]! : leftOutOf(start)[0], spot: 12 });
    const after = app.readRun(GAME)!;
    expect(after.sleeve!.held).toEqual([]);
    app = await open();
    expect(app.readRun(GAME)).toEqual(after);
    app.playOpenSpecial(GAME, start.deal!.id, 0, { card: leftOutOf(start)[0], spot: 11 });
    expect(app.readRun(GAME)).toEqual(after);
  });
  it('has its own run, records and choice beside plain open face', async () => {
    let app = await open();
    app.chooseSpecial('open', true);
    app.openRun(GAME);
    app.openRun({ mode: 'open', cards: OPEN_CARDS });
    app.giveUpHand(GAME, app.readRun(GAME)!.deal!.id);
    app = await open();
    expect(app.readRecords(OPEN_CARDS)).toMatchObject({ open: { bestHand: null }, opensleeve: { bestHand: 0 }, sleeve: { bestHand: null } });
    expect([app.readRun(GAME)!.done.length, app.readRun({ mode: 'open', cards: OPEN_CARDS })!.done.length]).toEqual([1, 0]);
    expect(JSON.parse(store.get('scoop.solo.special')!)).toEqual(['open']);
  });
});

describe('two devices', () => {
  beforeEach(() => { vi.useFakeTimers({ now: Date.UTC(2026, 11, 28) }); });
  afterEach(() => { vi.useRealTimers(); });
  it('a turn that was gone back to wins from the copy that is still further on', async () => {
    const net = fakeServer(), a = await new Device(net.server).open(), b = await new Device(net.server).open(), run = (d: Device) => d.on((g) => g.readRun(GAME));
    const settle = async () => { for (let i = 0; i < 3; i++) for (const d of [a, b]) await d.sync(); };
    const code = await a.on(async (g) => { await g.createCode(); return g.syncState().code!; });
    await b.on(async (g) => g.join(await g.findPlayer(code)));
    await a.on(() => localStorage.setItem('scoop.solo.run.opensleeve.17', JSON.stringify(turns(holding(['rewind']), 5, 2))));
    await a.open();
    await settle();
    expect((await run(b))!.deal!.turn).toBe(2);
    vi.setSystemTime(Date.now() + 1_000);
    await a.on((g) => g.playOpenSpecial(GAME, g.readRun(GAME)!.deal!.id, 0, {}));
    await settle();
    expect(await run(b)).toMatchObject({ deal: { turn: 1 }, sleeve: { held: [] } });
    expect(await run(b)).toEqual(await run(a));
  });
});

it.each([[360, 560], [360, 640], [375, 667], [393, 759], [430, 900], [768, 1024], [740, 360], [1280, 800]])('the cards left out clear the board, the keys and each other: %i by %i', (w, h) => {
  const scale = w >= 730 && h < 560 ? h / 560 : Math.max(w >= 730 && w > h ? 1 : w / 390, 0.6), at = layoutTable({ W: w / scale, H: h / scale, scale, boards: 1, cards: 5, others: 0, waiting: false, clock: false, turns: true, barFrom: 178 });
  for (const n of [1, 2, 3, 4]) {
    const { cards, scale: k, instead } = leftOutXY(at, n), top = cards[0]![1] - 43 * k, board = at.boardY + (93 * 2 + 43) * at.boardScale;
    expect(top).toBeGreaterThan(at.kind === 'tall' ? board : at.bar.y + at.bar.h - 1);
    if (!instead) {
      expect(cards[0]![0] - 29 * k).toBeGreaterThan(at.sorts.rank.x + at.sorts.rank.w);
      expect(cards[0]![1] + 43 * k).toBeLessThanOrEqual(at.hand.y - 43 * at.handScale);
    }
    expect(cards.at(-1)![0] + 29 * k).toBeLessThanOrEqual(w / scale - 8);
    for (let i = 1; i < n; i++) expect(cards[i]![0] - cards[i - 1]![0]).toBeGreaterThanOrEqual(58 * k);
  }
});
