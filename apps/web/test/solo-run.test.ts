import { DECK, parseCards, type Card } from 'poker-hands';
import { emptySpots, type Spots } from '@scoop/rules';
import { describe, expect, it } from 'vitest';
import { readRun } from '@scoop/player';
import { soloEarned } from '../src/xp/xp.ts';
import { arrange, averageOf, beats, cleanHands, deal, endTurn, finish, gaveUp, giveUp, inFantasy, isLast, keepHand, newRun, NO_RECORDS, OPEN_CARDS, openTurn, paidOf, planOf, streakOf, totalOf, type Records, type Run } from '../src/solo/run.ts';

const GOOD = parseCards('4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd'); // 0 + 12 + 6
const FOUL = parseCards('Ks Kh Kd Ts Th Td 7c 7h 4c 4s 2c Qs Qd');
const second = parseCards('Ac Ad 3h 5c 6d 7s 8c 9d 2h 5h 8h 9h Jh'); // 9 + 4 + 4
const ONE_HAND = { mode: 'one', cards: 13 } as const;
const ID = 'r-1-4c4s2cTs';
const start = (cards: Card[] = GOOD) => deal(newRun(ONE_HAND, 'r'), cards);
const play = (run: Run, records: Records, cards: Card[]) => finish(deal(run, cards), records, [cards]);

describe('one hand', () => {
  it('scores the bonuses and sets the first record without calling it broken', () => {
    const { run, records } = finish(start(), NO_RECORDS, [GOOD]);
    expect(run.done[0]).toMatchObject({ points: 18, bestBefore: null, boards: [{ status: 'played', bonuses: [0, 12, 6] }] });
    expect(records.one).toEqual({ bestHand: 18, bestRun: null });
    expect(beats(18, null)).toBe(false);
    expect(beats(18, 16)).toBe(true);
    expect(beats(16, 16)).toBe(false);
  });
  it('takes any 13 of 17, and never the others twice', () => {
    const extra = parseCards('2d 3d 5s 9c'), run = deal(newRun({ mode: 'one', cards: 17 }, 'r'), [...extra, ...GOOD]);
    expect(run.deal!.dealt).toHaveLength(17);
    expect(finish(run, NO_RECORDS, [GOOD]).run.done[0]).toMatchObject({ points: 18, boards: [{ status: 'played' }] });
    expect(finish(arrange(run, run.deal!.id, [GOOD]), NO_RECORDS, [GOOD]).run.done[0]!.points).toBe(18);
    expect(finish(run, NO_RECORDS, [[...GOOD.slice(0, 12), null]]).run).toBe(run);
  });
  it('gives nothing for a foul', () => {
    const { run } = finish(start(), NO_RECORDS, [FOUL]);
    expect(run.done[0]).toMatchObject({ points: 0, boards: [{ status: 'foul', bonuses: [0, 0, 0] }] });
  });
  it('plays ten hands and keeps the best run', () => {
    let run = newRun(ONE_HAND, 'r'), records: Records = { ...NO_RECORDS, one: { bestHand: 20, bestRun: 100 } };
    for (let i = 0; i < 10; i++) ({ run, records } = play(run, records, i === 3 ? FOUL : GOOD));
    expect([run.done.length, totalOf(run), averageOf(run), cleanHands(run), isLast(run)]).toEqual([10, 162, 16.2, 9, true]);
    expect(run.bestRunBefore).toBe(100);
    expect(records.one).toEqual({ bestHand: 20, bestRun: totalOf(run) });
    expect(deal(run, DECK)).toBe(run);
  });
});

describe('no clock', () => {
  it('puts no time in a run, so nothing can run out', () => {
    const run = keepHand(arrange(start(), ID, [GOOD.map((c, i) => (i < 12 ? c : null))]), ID, { cards: [GOOD[12]!], sort: 'suit' });
    expect(Object.keys(run).sort()).toEqual(['bestRunBefore', 'cards', 'deal', 'done', 'id', 'mode', 'over', 'version']);
    expect(Object.keys(run.deal!).sort()).toEqual(['boards', 'dealt', 'hand', 'id']);
  });
  it('keeps the order of the hand, for this deal only', () => {
    const run = start(), hand = { cards: [...GOOD].reverse(), sort: null };
    expect(keepHand(run, ID, hand).deal!.hand).toEqual(hand);
    expect(keepHand(run, 'r-9', hand)).toBe(run);
  });
});

describe('no second chances', () => {
  it('never deals over a hand that is out', () => {
    const run = start();
    expect(deal(run, second)).toBe(run);
  });
  it('refuses unfinished hands, other cards, repeats and other deals', () => {
    const run = start(), twice = [...GOOD.slice(0, 12), GOOD[0]!];
    for (const board of [emptySpots(), second, twice]) expect(finish(run, NO_RECORDS, [board]).run).toBe(run);
    expect(arrange(run, 'r-9', [GOOD])).toBe(run);
    expect(arrange(run, ID, [second])).toBe(run);
  });
});

describe('two hands', () => {
  const both = [...GOOD, ...second];
  const two = () => deal(newRun({ mode: 'two', cards: 13 }, 't'), both);
  it('adds up both boards', () => {
    const { run, records } = finish(two(), NO_RECORDS, [GOOD, second]);
    expect(run.done[0]!.points).toBe(18 + 17);
    expect(records.two).toEqual({ bestRound: 35, lastRun: null });
  });
  it('keeps the good board when the other fouls', () => {
    expect(finish(two(), NO_RECORDS, [FOUL, second]).run.done[0]!.points).toBe(17);
  });
  it('will not take one card on both boards', () => {
    const run = two();
    expect(finish(run, NO_RECORDS, [GOOD, GOOD]).run).toBe(run);
  });
  it('ends after five rounds', () => {
    let run = newRun({ mode: 'two', cards: 13 }, 't'), records = NO_RECORDS;
    for (let i = 0; i < 5; i++) ({ run, records } = finish(deal(run, both), records, [GOOD, second]));
    expect(isLast(run)).toBe(true);
    expect(records.two).toEqual({ bestRound: 35, lastRun: 175 });
  });
});

describe('open face', () => {
  const QUEENS = parseCards('Qc Qs 2c 5h 5d 8c 9d 9h Ks Kh Kd 4s 4d'), ACES = parseCards('Ac Ad Ah 9s 9c 9h 9d 2c Ts Js Qs Ks As');
  const fresh = () => newRun({ mode: 'open', cards: OPEN_CARDS }, 'o');
  /** A deal that lets `board` be placed from its last spot to its first. */
  const orderFor = (run: Run, board: Card[]) => {
    const to = [...board], out = DECK.filter((c) => !board.includes(c));
    return planOf(run)!.flatMap(({ deal: n, place }) => [...to.splice(-place), ...out.splice(0, n - place)]);
  };
  const withNow = (run: Run, board: Card[]) => { const { before, now } = openTurn(run)!; return before.map((c, i) => c ?? (now.includes(board[i]!) ? board[i]! : null)); };
  function playOpen(run: Run, records: Records, board: Card[]) {
    run = deal(run, orderFor(run, board));
    while (openTurn(run)!.turn + 1 < openTurn(run)!.turns) {
      const next = endTurn(run, run.deal!.id, withNow(run, board));
      expect(next).not.toBe(run);
      expect(readRun(JSON.parse(JSON.stringify(next)))).toEqual(next);
      run = next;
    }
    return finish(run, records, [board]);
  }

  it('takes five turns, and scores into records of its own', () => {
    const { run, records } = playOpen(fresh(), NO_RECORDS, GOOD);
    expect(run.done[0]).toMatchObject({ points: 18, dealt: { length: 17 }, boards: [{ status: 'played' }] });
    expect(records).toEqual({ ...NO_RECORDS, open: { bestHand: 18, bestRun: null } });
    expect(inFantasy(run)).toBe(false);
  });
  it('never takes back a placed card, and ends a turn only with the right number down', () => {
    let run = deal(fresh(), orderFor(fresh(), GOOD));
    const id = run.deal!.id, first = withNow(run, GOOD);
    expect(endTurn(run, id, first.map((c, i) => (i > 10 ? c : null)))).toBe(run); // two of the five
    expect(finish(run, NO_RECORDS, [GOOD]).run).toBe(run); // cards still to come
    run = endTurn(run, id, first);
    expect(openTurn(run)).toMatchObject({ turn: 1, place: 2, now: { length: 3 }, before: first });
    expect(endTurn(run, id, first)).toBe(run);
    expect(arrange(run, id, [first.with(12, null)])).toBe(run);
    expect(arrange(run, id, [first.with(12, first[11]!).with(11, first[12]!)])).toBe(run);
    expect(arrange(run, id, [first.with(7, run.deal!.dealt[8]!)])).toBe(run); // a card of the next turn
    const all = first.with(7, openTurn(run)!.now[0]!).with(6, openTurn(run)!.now[1]!).with(5, openTurn(run)!.now[2]!);
    expect(arrange(run, id, [all]).deal!.boards).toEqual([all]);
    expect(endTurn(run, id, all)).toBe(run);
  });
  it('throws away two of the first five, and makes up for them later', () => {
    let run = deal(fresh(), DECK);
    const id = run.deal!.id, put = (n: number) => { const { before, now } = openTurn(run)!, rest = now.slice(0, n); return before.map((c) => c ?? rest.shift() ?? null); };
    const next = (n: number) => { const was = run; run = endTurn(run, id, put(n)); if (run !== was) expect(readRun(JSON.parse(JSON.stringify(run)))).toEqual(run); return run !== was; };
    expect(next(2)).toBe(false);
    expect(next(3)).toBe(true);
    expect(openTurn(run)).toMatchObject({ turn: 1, least: 2, place: 3 });
    expect([next(2), next(3), next(2)]).toEqual([true, true, true]);
    expect(openTurn(run)).toMatchObject({ last: true, least: 3, place: 3 });
    expect(finish(run, NO_RECORDS, [put(2)]).run).toBe(run);
    expect(finish(run, NO_RECORDS, [put(3)]).run.done).toHaveLength(1);
    // A board that says less was placed than can be made up for is not let in.
    const bad = { ...run, deal: { ...run.deal!, boards: [run.deal!.boards[0]!.map((c, i) => (i > 8 ? null : c))] } };
    expect(readRun(bad)).toBeNull();
  });
  it('goes on with a run left open by the first version, where all five always went down', () => {
    const dealt = DECK.slice(0, 17), spots = (n: number) => [...dealt.slice(0, 5), ...dealt.slice(5, 7), ...dealt.slice(8, 10)].slice(0, n).concat(Array(13).fill(null) as never[]).slice(0, 13);
    // Written out as that version saved it: the fourth turn, with one of its cards down.
    const old = JSON.parse(JSON.stringify({ version: 1, id: 'old', mode: 'open', cards: 17, done: [], deal: { id: 'old-1', dealt, boards: [spots(9).with(9, dealt[11]!)], turn: 3, hand: { cards: [dealt[12], dealt[13]], sort: 'rank' } }, bestRunBefore: null, over: false })) as Run;
    let run = readRun(old)!;
    expect(run).toEqual(old);
    while (!openTurn(run)!.last) { const { before, now } = openTurn(run)!, two = now.slice(0, 2), was = run; run = endTurn(run, 'old-1', before.map((c) => c ?? two.shift() ?? null)); expect(run).not.toBe(was); }
    const { before, now } = openTurn(run)!, two = now.slice(0, 2);
    expect(finish(run, NO_RECORDS, [before.map((c) => c ?? two.shift() ?? null)]).run.done).toHaveLength(1);
  });
  it('can be given up, which is a foul that counts as a hand and gives no experience', () => {
    let run = deal(fresh(), orderFor(fresh(), GOOD));
    const id = run.deal!.id, first = withNow(run, GOOD);
    run = arrange(endTurn(run, id, first), id, [first.with(0, null)]);
    expect(giveUp(run, NO_RECORDS, 'other').run).toBe(run);
    const over = giveUp(run, NO_RECORDS, id).run;
    expect(over).toMatchObject({ deal: null, done: [{ points: 0, boards: [{ spots: first, status: 'foul' }] }] });
    expect([gaveUp(over.done[0]!.boards[0]!), inFantasy(over), soloEarned(over.done[0]!)]).toEqual([true, false, null]);
    const next = deal(over, DECK);
    expect(readRun(JSON.parse(JSON.stringify(next)))).toEqual(next);
    const closed = deal(newRun({ mode: 'one', cards: 17 }, 'c'), DECK);
    expect(giveUp(closed, NO_RECORDS, closed.deal!.id).run).toBe(closed);
  });
  it('goes to Fantasyland and stays there, and not after the last hand', () => {
    let { run, records } = playOpen(fresh(), NO_RECORDS, QUEENS);
    expect(inFantasy(run)).toBe(true);
    ({ run, records } = playOpen(run, records, ACES));
    expect(run.done[1]!.dealt).toHaveLength(14);
    expect(inFantasy(run)).toBe(true);
    ({ run, records } = playOpen(run, records, QUEENS)); // enough to get in, not to stay
    expect(inFantasy(run)).toBe(false);
    while (!isLast(run)) ({ run, records } = playOpen(run, records, QUEENS));
    expect(run.done).toHaveLength(10);
    expect(inFantasy(run)).toBe(false);
    expect(records.open).toEqual({ bestHand: run.done[1]!.points, bestRun: totalOf(run) });
  });
  it('is only let in from elsewhere when every card is accounted for', () => {
    const { run } = playOpen(fresh(), NO_RECORDS, QUEENS), now = deal(run, orderFor(run, ACES)), good = JSON.parse(JSON.stringify(now)) as Run;
    expect(readRun(good)).toEqual(now);
    expect(readRun({ ...good, cards: 15 })).toBeNull();
    expect(readRun({ ...good, deal: { ...good.deal, turn: 1 } })).toBeNull();
    expect(readRun({ ...good, deal: { ...good.deal, turn: undefined } })).toBeNull();
    expect(readRun({ ...good, done: [{ ...good.done[0], boards: [{ ...good.done[0]!.boards[0], spots: [{}, ...QUEENS.slice(1)] }] }] })).toBeNull();
    const start = deal(fresh(), orderFor(fresh(), GOOD)), turned = endTurn(start, start.deal!.id, withNow(start, GOOD));
    for (const board of [turned.deal!.boards[0]!.map((c, i) => (i > 9 ? null : c)), turned.deal!.boards[0]!.with(0, turned.deal!.dealt.at(-1)!)]) expect(readRun({ ...turned, deal: { ...turned.deal!, boards: [board] } })).toBeNull();
  });
});

describe('the streak in open face', () => {
  /** A run of finished hands, each worth 4 points or a foul, as an older version saved it. */
  const run = (hands: string, mode: 'open' | 'one' = 'open'): Run => ({
    ...newRun({ mode, cards: OPEN_CARDS }, 's'),
    done: [...hands].map((h, i) => ({ id: `s-${i}`, dealt: [], points: h === '+' ? 4 : 0, bestBefore: null, boards: [{ spots: emptySpots(), status: h === '+' ? 'played' as const : 'foul' as const, bonuses: [0, 0, h === '+' ? 4 : 0], points: h === '+' ? 4 : 0 }] })),
  });
  it('pays 2, 3, 4 and then 5 for each hand in a row without a foul', () => {
    expect(paidOf(run('+++++++'))).toEqual([4, 6, 7, 8, 9, 9, 9]);
    expect(totalOf(run('+++++++'))).toBe(52);
  });
  it('ends with a foul and starts again from nothing', () => {
    expect(paidOf(run('+++-++'))).toEqual([4, 6, 7, 0, 4, 6]);
    expect(['', '+', '++', '++-', '++-+'].map((h) => streakOf(run(h)))).toEqual([0, 1, 2, 0, 1]);
  });
  it('is not part of the average, nor of any other game', () => {
    expect(averageOf(run('+++-'))).toBe(3);
    expect(paidOf(run('+++', 'one'))).toEqual([4, 4, 4]);
    expect(streakOf(run('+++', 'one'))).toBe(0);
  });
  it('counts for the best run, not for the best hand or XP, and giving up ends it', () => {
    const at = deal(run('++++++++'), DECK), end = giveUp(at, NO_RECORDS, at.deal!.id);
    expect(streakOf(end.run)).toBe(0);
    let now: { run: Run; records: Records } = { run: run('+++++++++'), records: { ...NO_RECORDS, open: { bestHand: 4, bestRun: 60 } } };
    expect(totalOf(now.run)).toBe(70);
    const last = deal(now.run, DECK);
    now = giveUp(last, now.records, last.deal!.id);
    expect(now.records.open).toEqual({ bestHand: 4, bestRun: 70 });
    expect(now.run.bestRunBefore).toBe(60);
    expect(soloEarned({ ...run('++').done[1]!, boards: [{ spots: GOOD, status: 'played', bonuses: [0, 0, 4], points: 4 }] })!.xp).toBe(17);
  });
});
