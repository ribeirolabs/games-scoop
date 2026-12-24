import { DECK, parseCards, type Card } from 'poker-hands';
import { emptySpots, type Spots } from '@scoop/rules';
import { describe, expect, it } from 'vitest';
import { arrange, averageOf, beats, cleanHands, deal, finish, isLast, keepHand, newRun, NO_RECORDS, totalOf, type Records, type Run } from '../src/solo/run.ts';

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
