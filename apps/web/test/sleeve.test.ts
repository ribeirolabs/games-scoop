import saved from './open-saved.json';
import { DECK, parseCards, type Card } from 'poker-hands';
import { emptySpots, marksFor, type Cards, type Special, type Spots } from '@scoop/rules';
import { readRun, type Sleeve } from '@scoop/player';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { arrange, deal, finish, isPending, keepHand, newRun, NO_RECORDS, settled, totalOf, type Game, type Run } from '../src/solo/run.ts';
import { goOn, keep, marksOf, mustThrow, pick, play, seenIn, swap, tableId, tryAgain, useOf, type Chance } from '../src/solo/sleeve.ts';
import { LIVE_RUN, playOut } from './live-run.ts';

const GOOD = parseCards('4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd'); // pays 18
const FOUL = parseCards('Ks Kh Kd Ts Th Td 7c 7h 4c 4s 2c Qs Qd');
const [X, Y] = parseCards('3h 5d') as [Card, Card], deck = (first: Card[]) => [...first, ...DECK.filter((c) => !first.includes(c))];
const chance = (offered: (Special | null)[], cards = [...GOOD, X, Y]): Chance => ({ offer: () => offered, shuffled: () => deck(cards) });
const NONE = chance([null, null, null]);

/** A run with these in the corner, and the good cards on the table. */
const holding = (held: Special[], cards: Cards = 15, done = 0): Run => {
  let run = newRun({ mode: 'sleeve', cards }, 'r');
  for (let i = 0; i < done; i++) run = finish(deal(run, deck([...GOOD, X, Y])), NO_RECORDS, [FOUL]).run;
  return deal({ ...run, sleeve: { ...run.sleeve!, held } }, deck([...GOOD, X, Y]));
};
const id = (run: Run) => run.deal!.id;
const end = (run: Run, board: Card[] = GOOD) => finish(run, NO_RECORDS, [board]).run;
/** What is kept can always be read back, here and by the server. */
const kept = (run: Run) => { if (run.done.length < 10) expect(readRun(JSON.parse(JSON.stringify(run)))).toEqual({ ...run, over: false }); return run; };

describe('swapping', () => {
  const fresh = parseCards('As Ah Ad Ac 9s 9h') as Card[];
  it.each([['loose', 1], ['change', 3], ['sweep', 5]] as const)('%s takes 1 to %i, from the hand and the table, and new ones come where they were', (card, most) => {
    const start = keepHand(arrange(holding([card, 'look']), 'r-1-4c4s2cTs', [emptySpots().with(4, 'Ks').with(9, 'Qs')]), 'r-1-4c4s2cTs', { cards: [X, Y, ...GOOD.filter((c) => c !== 'Ks' && c !== 'Qs')], sort: 'rank' });
    const gone = (['Ks', X, 'Qs', Y, '4c', '4s'] as Card[]).slice(0, most), run = kept(swap(start, id(start), 0, gone, fresh.slice(0, most)));
    expect(run.sleeve!.held).toEqual(['look']);
    expect(run.deal!.dealt).toHaveLength(15);
    expect(run.deal!.dealt).toEqual(start.deal!.dealt.map((c) => (gone.includes(c) ? fresh[gone.indexOf(c)] : c)));
    expect(run.deal!.boards[0]![4]).toBe('As');
    if (most > 1) expect(run.deal!.hand).toMatchObject({ cards: expect.arrayContaining(['Ah']) as unknown, sort: null });
    expect(run.deal!.hand!.cards).toHaveLength(13);
    expect(run.deal!.out).toEqual(gone);
    // Too many, none at all, one that is not there, one twice.
    for (const odd of [(['Ks', X, 'Qs', Y, '4c', '4s'] as Card[]).slice(0, most + 1), [], ['As'] as Card[], ['4c', '4c'] as Card[]]) expect(swap(start, id(start), 0, odd, fresh.slice(0, odd.length))).toBe(start);
    expect(swap(start, 'other', 0, gone, fresh.slice(0, most))).toBe(start);
    expect(swap(start, id(start), 1, gone, fresh.slice(0, most))).toBe(start); // not a card that swaps
  });
  it('never gives back a card that went, in this hand, not even after Try again', () => {
    let run = holding(['loose', 'loose', 'look']);
    run = swap(run, id(run), 0, [X], ['As']);
    expect(seenIn(run)).toEqual([...run.deal!.dealt, X]);
    expect(swap(run, id(run), 0, [Y], [X])).toBe(run);
    run = kept(tryAgain(kept(end(run)), 1));
    expect(run.deal!.out).toEqual([X]);
    expect(swap(run, id(run), 0, [Y], [X])).toBe(run);
    run = goOn(end(run), NONE);
    expect(run.deal!.out).toBeUndefined();
  });
});

describe('Two more', () => {
  it.each([[13, 15], [15, 17]] as const)('with %i cards the next hand has %i, still 13 placed, and the one after it is as before', (cards, more) => {
    const start = holding(['more', 'more'], cards);
    let run = kept(play(start, id(start), 0));
    expect(run.sleeve).toMatchObject({ held: ['more'], more: true });
    expect(run.deal!.dealt).toHaveLength(cards);
    expect(useOf(run, 'more')).toBe('next-hand'); // one at a time
    expect(play(run, id(run), 0)).toBe(run);
    run = kept(goOn(end(run, FOUL), NONE));
    expect(run.deal!.dealt).toHaveLength(more);
    expect(run.sleeve!.more).toBe(false);
    run = kept(end(run, FOUL));
    expect(run.done[1]!.dealt).toHaveLength(more); // the most possible counts them all
    expect(goOn(run, NONE).deal!.dealt).toHaveLength(cards);
  });
  it('is no use in the last hand', () => {
    const run = holding(['more'], 15, 9);
    expect(useOf(run, 'more')).toBe('too-late');
    expect(play(run, id(run), 0)).toBe(run);
  });
});

describe('Double or nothing', () => {
  it('counts the hand twice, and a foul costs 10', () => {
    const start = holding(['double']), run = kept(play(start, id(start), 0));
    expect(kept(end(run)).done[0]).toMatchObject({ points: 36, double: true, boards: [{ points: 18, bonuses: [0, 12, 6] }] });
    expect(kept(end(run, FOUL)).done[0]).toMatchObject({ points: -10, boards: [{ status: 'foul', points: 0 }] });
    expect(finish(run, NO_RECORDS, [GOOD]).records.sleeve.bestHand).toBe(36);
    expect(finish(run, NO_RECORDS, [FOUL]).records.sleeve.bestHand).toBe(0);
  });
  it('only before the first card is placed, and once', () => {
    const start = holding(['double', 'double']), placed = arrange(start, id(start), [emptySpots().with(0, X)]);
    expect(useOf(placed, 'double')).toBe('next-hand');
    expect(play(placed, id(placed), 0)).toBe(placed);
    const once = play(start, id(start), 0);
    expect(play(once, id(once), 0)).toBe(once);
  });
});

describe('Try again', () => {
  it('Second look: after any result, the same cards, and the new result replaces the old one, also when it is worse', () => {
    const first = end(holding(['look']));
    expect([useOf(first, 'look'), isPending(first), settled(first)]).toEqual(['again', true, []]);
    const again = kept(tryAgain(first, 0));
    expect(again).toMatchObject({ done: [], sleeve: { held: [] }, deal: { dealt: first.done[0]!.dealt, boards: [emptySpots()], again: 1 } });
    expect(again.deal!.hand).toBeUndefined(); // dealt again
    expect(tableId(again)).not.toBe(first.done[0]!.id);
    const worse = kept(end(again, FOUL));
    expect([totalOf(worse), worse.done.length, worse.done[0]!.id]).toEqual([0, 1, first.done[0]!.id]);
    expect(worse.sleeve!.step).toBeGreaterThan(first.sleeve!.step);
  });
  it('Benefit of the doubt: only after a foul', () => {
    const good = end(holding(['doubt'])), foul = end(holding(['doubt']), FOUL);
    expect([useOf(good, 'doubt'), isPending(good), tryAgain(good, 0)]).toEqual(['after-foul', false, good]);
    expect([useOf(foul, 'doubt'), isPending(foul)]).toEqual(['again', true]);
    expect(end(tryAgain(foul, 0)).done).toMatchObject([{ points: 18 }]);
  });
  it('keeps the hand doubled, and larger', () => {
    let run = holding(['double', 'look']);
    run = kept(tryAgain(kept(end(play(run, id(run), 0), FOUL)), 0));
    expect(run.deal!.double).toBe(true);
    expect(end(run).done[0]!.points).toBe(36);
  });
  it('works after the last hand, but no longer at the end of the run', () => {
    const run = end(holding(['look'], 15, 9));
    expect(run.done).toHaveLength(10);
    expect(isPending(run)).toBe(true);
    expect(tryAgain({ ...run, over: true }, 0)).toEqual({ ...run, over: true });
    expect(tryAgain(run, 0)).toMatchObject({ done: { length: 9 }, bestRunBefore: null });
  });
});

describe('winning one', () => {
  /** Between two hands, with this many points. */
  const at = (points: number, held: Special[] = [], passed = 0): Run => {
    const run = end(holding(held));
    return { ...run, sleeve: { ...run.sleeve!, passed }, done: [{ ...run.done[0]!, points }] };
  };
  const [first, second, third] = marksFor('sleeve', 15) as [number, number, number];
  it('at a mark and not before, and never twice', () => {
    expect(goOn(at(first - 1), NONE).sleeve!.win).toBeNull();
    const won = goOn(at(first), chance(['loose', null, 'look']));
    expect(won).toMatchObject({ deal: null, sleeve: { passed: 1, win: { offered: ['loose', null, 'look'], picked: null } } });
    expect(goOn(won, NONE)).toBe(won);
    expect(deal(won, DECK)).toBe(won); // no cards before one is picked
    expect(keep(won, null, NONE)).toBe(won);
    expect(goOn(at(first, [], 1), NONE).deal).not.toBeNull();
    expect(goOn(at(-10, [], 1), NONE).sleeve!.passed).toBe(1); // a passed mark is not taken away
  });
  it('one pick, for good, then the card is yours and the hand comes', () => {
    const won = pick(goOn(at(first), chance(['loose', null, 'look'])), 2);
    expect(pick(won, 0)).toBe(won);
    expect(keep(won, null, NONE)).toMatchObject({ sleeve: { held: ['look'], win: null }, deal: { dealt: { length: 15 } } });
    expect(keep(pick(goOn(at(first), chance(['loose', null, 'look'])), 1), null, NONE)).toMatchObject({ sleeve: { held: [], win: null } });
  });
  it('two marks in one hand: one after the other', () => {
    const one = keep(pick(goOn(at(second), chance(['loose', null, 'look'])), 0), null, chance([null, 'sweep', 'more']));
    expect(one).toMatchObject({ deal: null, sleeve: { held: ['loose'], passed: 2, win: { picked: null } } });
    expect(keep(pick(one, 1), null, NONE)).toMatchObject({ sleeve: { held: ['loose', 'sweep'], win: null } });
    expect(third).toBeGreaterThan(second);
  });
  it.each([[0, ['change', 'sweep']], [1, ['doubt', 'sweep']], [2, ['doubt', 'change']]] as const)('a third one: throwing away %i leaves %j, and it cannot be skipped', (away, left) => {
    const won = pick(goOn(at(first, ['doubt', 'change']), chance(['sweep', null, 'look'])), 0);
    expect(mustThrow(won.sleeve!)).toBe(true);
    for (const no of [null, 3, -1]) expect(keep(won, no, NONE)).toBe(won);
    expect(keep(won, away, NONE).sleeve!.held).toEqual(left);
  });
  it('a blank with two in the corner: nothing to choose', () => {
    const won = pick(goOn(at(first, ['doubt', 'change']), chance(['sweep', null, 'look'])), 1);
    expect(mustThrow(won.sleeve!)).toBe(false);
    expect(keep(won, null, NONE).sleeve!.held).toEqual(['doubt', 'change']);
  });
});

describe('on the device', () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('addEventListener', () => {});
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  });
  /** Closes the app and opens it again. */
  const open = async () => { vi.resetModules(); return { ...(await import('../src/solo/records.ts')), ...(await import('../src/xp/store.ts')) }; };
  const game: Game = { mode: 'sleeve', cards: 15 }, key = 'scoop.solo.run.sleeve.15';
  const put = (run: Run) => store.set(key, JSON.stringify(run));
  const won = (offered: (Special | null)[], held: Special[] = []): Run => goOn({ ...end(holding(held)), done: [{ ...end(holding(held)).done[0]!, points: marksFor('sleeve', 15)[0]! }] }, chance(offered));

  it('closing the app gives no other cards to pick from, no other pick and no other swap', async () => {
    put(won(['loose', null, 'look']));
    for (let i = 0; i < 5; i++) expect((await open()).readRun(game)!.sleeve!.win).toEqual({ offered: ['loose', null, 'look'], picked: null });
    let app = await open();
    app.pickSpecial(game, 1);
    app = await open();
    app.pickSpecial(game, 0);
    expect(app.readRun(game)!.sleeve!.win!.picked).toBe(1);
    app.keepSpecial(game, null);
    const dealt = app.readRun(game)!.deal!.dealt;
    expect((await open()).readRun(game)!.deal!.dealt).toEqual(dealt);

    put(holding(['change']));
    app = await open();
    app.swapCards(game, 'r-1-4c4s2cTs', 0, [X, Y]);
    const after = app.readRun(game)!;
    expect(after.deal!.dealt).not.toContain(X);
    app = await open();
    expect(app.readRun(game)).toEqual(after);
    app.swapCards(game, 'r-1-4c4s2cTs', 0, ['4c']);
    expect(app.readRun(game)).toEqual(after); // it works once
  });
  it('closing the app with a third card won: the choice waits', async () => {
    put(pick(won(['loose', null, 'look'], ['doubt', 'change']), 0));
    let app = await open();
    app.keepSpecial(game, null);
    expect(app.readRun(game)!.sleeve!.win!.picked).toBe(0);
    app = await open();
    app.keepSpecial(game, 0);
    expect((await open()).readRun(game)).toMatchObject({ sleeve: { held: ['change', 'loose'], win: null }, deal: { dealt: { length: 15 } } });
  });

  it('a run from before the marks were raised goes on with the first ones, and the next run has the new ones', async () => {
    store.set(key, LIVE_RUN);
    let app = await open();
    const { id, dealt } = app.readRun(game)!.deal!;
    app.setHand(game, id, [dealt.slice(0, 13)]);
    app.nextHand(game);
    app = await open();
    const run = app.readRun(game)!;
    expect([marksOf(run), totalOf(run)]).toEqual([[20, 45, 75], 24]);
    expect(run.sleeve).toMatchObject({ passed: 1, win: { picked: null } });
    playOut(app, game);
    app.openRun(game);
    expect(marksOf((await open()).readRun(game)!)).toEqual(marksFor('sleeve', 15));
    expect(marksFor('sleeve', 15)[0]).toBeGreaterThan(24);
  });

  it('a run of open face from before that goes on with its first marks as well', async () => {
    const face: Game = { mode: 'opensleeve', cards: 17 }, old = saved['Lost and found, and four down in one turn'] as unknown as Run;
    store.set('scoop.solo.run.opensleeve.17', JSON.stringify(old));
    const app = await open(), run = app.readRun(face)!;
    expect([run.deal!.id, marksOf(run), readRun(old)]).toEqual([old.deal!.id, [10, 25, 40], old]);
    app.giveUpHand(face, run.deal!.id);
    const ended = app.readRun(face)!, at = (points: number, sleeve: Partial<Sleeve> = {}): Run => goOn({ ...ended, sleeve: { ...ended.sleeve!, ...sleeve }, done: [{ ...ended.done[0]!, points }] }, chance(['slip', null, 'fresh']));
    expect([at(9).sleeve!.win, at(10).sleeve!.passed]).toEqual([null, 1]);
    expect([at(14, { marks: marksFor('opensleeve', 17) }).sleeve!.win, at(15, { marks: marksFor('opensleeve', 17) }).sleeve!.passed]).toEqual([null, 1]);
  });

  const xp = (app: Awaited<ReturnType<typeof open>>) => app.experience().xp;
  it('a result that can still be tried again counts once you go on: nothing twice, and nothing from the first one', async () => {
    put(holding(['look']));
    let app = await open();
    app.setHand(game, 'r-1-4c4s2cTs', [GOOD]);
    app = await open();
    expect([xp(app), app.readRecords(15).sleeve.bestHand]).toEqual([0, null]);
    app.againWith(game, 0);
    app = await open();
    expect(app.readRun(game)!.deal!.again).toBe(1);
    app.setHand(game, 'r-1-4c4s2cTs', [FOUL]);
    // Nothing is left to try again with, so this one counts at once.
    expect([xp(app), app.readRecords(15).sleeve.bestHand]).toEqual([10, 0]);
    app.nextHand(game);
    app = await open();
    expect([xp(app), app.readRecords(15).sleeve.bestHand, app.readRun(game)!.done.length]).toEqual([10, 0, 1]);
  });
  it('and going on without using the card counts it as any other hand', async () => {
    put(holding(['look']));
    const app = await open();
    app.setHand(game, 'r-1-4c4s2cTs', [GOOD]);
    app.nextHand(game);
    expect([xp(app), app.readRecords(15).sleeve.bestHand]).toEqual([24, 18]);
    app.nextHand(game);
    expect(xp(await open())).toBe(24);
  });
  it('the last hand too: the run only ends, for every device, when you go on', async () => {
    put(holding(['look'], 15, 9));
    let app = await open();
    const before = xp(app), { id } = app.readRun(game)!.deal!;
    app.setHand(game, id, [GOOD]);
    app = await open();
    expect([xp(app), app.readRecords(15).sleeve.bestRun, app.readRun(game)!.over]).toEqual([before, null, false]);
    app.againWith(game, 0);
    expect(app.keptSolo().runs).toHaveLength(1);
    app.setHand(game, id, [GOOD]);
    app.endRun(game);
    expect([xp(app), app.readRecords(15).sleeve, app.keptSolo().runs]).toEqual([before + 24, { bestHand: 18, bestRun: 18 }, []]);
  });

  it('has records, an open run and a choice of its own, and today’s stay', async () => {
    store.set('scoop.solo.records.15', JSON.stringify({ one: { bestHand: 40, bestRun: 160 }, two: { bestRound: 77, lastRun: 210 } }));
    let app = await open();
    app.openRun({ mode: 'one', cards: 15 });
    const plain = store.get('scoop.solo.run.one.15'), old = store.get('scoop.solo.records.15');
    app.chooseSpecial('one', true);
    app.openRun(game);
    app.setHand(game, app.readRun(game)!.deal!.id, [app.readRun(game)!.deal!.dealt.slice(0, 13)]);
    expect([store.get('scoop.solo.run.one.15'), store.get('scoop.solo.records.15')]).toEqual([plain, old]);
    app = await open();
    expect(app.readRecords(15).sleeve.bestHand).not.toBeNull();
    expect(app.readRecords(15).one).toEqual({ bestHand: 40, bestRun: 160 });
    // What a tab from before special cards writes over the others takes nothing away here.
    store.set('scoop.solo.records.15', JSON.stringify({ one: { bestHand: 41, bestRun: 160 }, two: { bestRound: 77, lastRun: 210 }, open: { bestHand: null, bestRun: null } }));
    app = await open();
    expect(app.readRecords(15)).toMatchObject({ one: { bestHand: 41 }, sleeve: { bestHand: expect.any(Number) as unknown } });
    app.resetRecords();
    expect(app.hasRecords()).toBe(false);
    expect((await open()).hasRecords()).toBe(false);
  });
});

const spots: Spots = emptySpots();
it('a run without special cards has nothing of them', () => {
  const run = finish(arrange(deal(newRun({ mode: 'one', cards: 13 }, 'r'), GOOD), 'r-1-4c4s2cTs', [spots]), NO_RECORDS, [GOOD]).run;
  expect(Object.keys(run).sort()).toEqual(['bestRunBefore', 'cards', 'deal', 'done', 'id', 'mode', 'over', 'version']);
  expect(Object.keys(run.done[0]!).sort()).toEqual(['bestBefore', 'boards', 'dealt', 'id', 'points']);
  expect(isPending(run)).toBe(false);
});
