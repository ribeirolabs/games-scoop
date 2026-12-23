import { DECK, parseCards, type Card } from 'poker-hands';
import { emptySpots, SOLO_CLOCK, type Spots } from '@scoop/rules';
import { describe, expect, it } from 'vitest';
import { arrange, averageOf, beats, cleanHands, deal, finish, isLast, newRun, NO_RECORDS, resume, totalOf, type Records, type Run } from '../src/solo/run.ts';

const GOOD = parseCards('4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd'); // 0 + 12 + 6
const FOUL = parseCards('Ks Kh Kd Ts Th Td 7c 7h 4c 4s 2c Qs Qd');
const second = parseCards('Ac Ad 3h 5c 6d 7s 8c 9d 2h 5h 8h 9h Jh'); // 9 + 4 + 4
const ONE_HAND = { mode: 'one', cards: 13 } as const;
const T0 = 1_000_000, ONE = SOLO_CLOCK.one * 1000;
const start = (cards: Card[] = GOOD) => deal(newRun(ONE_HAND, 'r', T0), cards, T0);
const play = (run: Run, records: Records, cards: Card[]) => finish(deal(run, cards, T0), records, T0 + 5, [cards]);

describe('one hand', () => {
  it('scores the bonuses and sets the first record without calling it broken', () => {
    const { run, records } = finish(start(), NO_RECORDS, T0 + 10, [GOOD]);
    expect(run.done[0]).toMatchObject({ points: 18, bestBefore: null, boards: [{ status: 'played', bonuses: [0, 12, 6] }] });
    expect(records.one).toEqual({ bestHand: 18, bestRun: null });
    expect(beats(18, null)).toBe(false);
    expect(beats(18, 16)).toBe(true);
    expect(beats(16, 16)).toBe(false);
  });
  it('takes any 13 of 17, on time or when the clock ends, and never the others twice', () => {
    const extra = parseCards('2d 3d 5s 9c'), run = deal(newRun({ mode: 'one', cards: 17 }, 'r', T0), [...extra, ...GOOD], T0);
    expect(run.deal!.dealt).toHaveLength(17);
    expect(finish(run, NO_RECORDS, T0 + 10, [GOOD]).run.done[0]).toMatchObject({ points: 18, boards: [{ status: 'played' }] });
    expect(finish(arrange(run, 'r-1', [GOOD], T0 + 10), NO_RECORDS, T0 + ONE).run.done[0]!.points).toBe(18);
    expect(finish(run, NO_RECORDS, T0 + 10, [[...GOOD.slice(0, 12), null]]).run).toBe(run);
  });
  it('gives nothing for a foul', () => {
    const { run } = finish(start(), NO_RECORDS, T0 + 10, [FOUL]);
    expect(run.done[0]).toMatchObject({ points: 0, boards: [{ status: 'foul', bonuses: [0, 0, 0] }] });
  });
  it('plays ten hands and keeps the best run', () => {
    let run = newRun(ONE_HAND, 'r', T0), records: Records = { ...NO_RECORDS, one: { bestHand: 20, bestRun: 100 } };
    for (let i = 0; i < 10; i++) ({ run, records } = play(run, records, i === 3 ? FOUL : GOOD));
    expect([run.done.length, totalOf(run), averageOf(run), cleanHands(run), isLast(run)]).toEqual([10, 162, 16.2, 9, true]);
    expect(run.bestRunBefore).toBe(100);
    expect(records.one).toEqual({ bestHand: 20, bestRun: totalOf(run) });
    expect(deal(run, DECK, T0)).toBe(run);
  });
});

describe('the clock', () => {
  const partly = (n: number): Spots => GOOD.map((c, i) => (i < n ? c : null));
  it('counts a full board and nothing less', () => {
    const full = arrange(start(), 'r-1', [GOOD], T0 + 1), short = arrange(start(), 'r-1', [partly(12)], T0 + 1);
    expect(finish(full, NO_RECORDS, T0 + ONE).run.done[0]!.points).toBe(18);
    expect(finish(short, NO_RECORDS, T0 + ONE).run.done[0]!.boards[0]!.status).toBe('out-of-time');
  });
  it('does not end early, and takes nothing late', () => {
    const run = arrange(start(), 'r-1', [partly(12)], T0 + 1);
    expect(finish(run, NO_RECORDS, T0 + ONE - 1).run).toBe(run);
    expect(arrange(run, 'r-1', [GOOD], T0 + ONE)).toBe(run);
    expect(finish(run, NO_RECORDS, T0 + ONE, [GOOD]).run.done[0]!.points).toBe(0);
  });
  it('keeps running while the app is closed', () => {
    const later = resume(JSON.parse(JSON.stringify(start())) as Run, T0 + 60_000);
    expect(later.deal!.deadline - (T0 + 60_000)).toBe(ONE - 60_000);
  });
  it('gives no time back when the device clock is set back', () => {
    const run = arrange(start(), 'r-1', [partly(3)], T0 + 80_000), back = resume(run, T0 - 500_000);
    expect(back.deal!.deadline - (T0 - 500_000)).toBe(ONE - 80_000);
  });
});

describe('no second chances', () => {
  it('never deals over a hand that is out', () => {
    const run = start();
    expect(deal(run, second, T0 + 5)).toBe(run);
    expect(resume(run, T0 + 5).deal!.dealt).toEqual(GOOD);
  });
  it('refuses unfinished hands, other cards, repeats and other deals', () => {
    const run = start(), twice = [...GOOD.slice(0, 12), GOOD[0]!];
    for (const board of [emptySpots(), second, twice]) expect(finish(run, NO_RECORDS, T0 + 1, [board]).run).toBe(run);
    expect(arrange(run, 'r-9', [GOOD], T0 + 1)).toBe(run);
    expect(arrange(run, 'r-1', [second], T0 + 1)).toBe(run);
  });
});

describe('two hands', () => {
  const both = [...GOOD, ...second];
  const two = () => deal(newRun({ mode: 'two', cards: 13 }, 't', T0), both, T0);
  it('adds up both boards', () => {
    const { run, records } = finish(two(), NO_RECORDS, T0 + 1, [GOOD, second]);
    expect(run.done[0]!.points).toBe(18 + 17);
    expect(records.two).toEqual({ bestRound: 35, lastRun: null });
  });
  it('keeps the good board when the other fouls or runs out of time', () => {
    expect(finish(two(), NO_RECORDS, T0 + 1, [FOUL, second]).run.done[0]!.points).toBe(17);
    const run = arrange(two(), 't-1', [GOOD, emptySpots()], T0 + 1);
    expect(finish(run, NO_RECORDS, T0 + SOLO_CLOCK.two * 1000).run.done[0]!.points).toBe(18);
  });
  it('will not take one card on both boards', () => {
    const run = two();
    expect(finish(run, NO_RECORDS, T0 + 1, [GOOD, GOOD]).run).toBe(run);
  });
  it('ends after five rounds', () => {
    let run = newRun({ mode: 'two', cards: 13 }, 't', T0), records = NO_RECORDS;
    for (let i = 0; i < 5; i++) ({ run, records } = finish(deal(run, both, T0), records, T0 + 1, [GOOD, second]));
    expect(isLast(run)).toBe(true);
    expect(records.two).toEqual({ bestRound: 35, lastRun: 175 });
  });
});
