import { describe, expect, it } from 'vitest';
import { DECK, parseCards } from 'poker-hands';
import { cases } from '../show/standings/samples.ts';
import { deal, finish, newRun, NO_RECORDS, type Done, type Mode, type Records } from '../solo/run.ts';
import { sharedHand, sharedRound } from './words.ts';

const GOOD = '4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd', JACKS = 'Jc Jd 3h 5c 6d 7s 8c 9d 2h 5h 8h 9h Jh', FOUL = 'Ks Kh Kd Ts Th Td 7c 7h 4c 4s 2c Qs Qd';
/** Played through the real run, against an old best. */
function played(mode: Mode, hands: string[], best: number | null): Done {
  const boards = hands.map(parseCards), used = boards.flat(), records: Records = { one: { bestHand: best, bestRun: null }, sleeve: { bestHand: null, bestRun: null }, opensleeve: { bestHand: null, bestRun: null }, open: { bestHand: null, bestRun: null }, two: { bestRound: best, lastRun: null } };
  const { run } = finish(deal(newRun({ mode, cards: 15 }, 'test'), [...used, ...DECK.filter((c) => !used.includes(c))]), best === null ? NO_RECORDS : records, boards);
  return run.done[0]!;
}

describe('a picture of a hand alone', () => {
  it('has the rows, their names, what they pay and the points', () => {
    const it = sharedHand('one', played('one', [GOOD], 30));
    expect(it).toMatchObject({ label: 'points', points: '18', boards: [{ mark: null, points: '18' }] });
    expect(it.boards[0]!.rows.map((r) => [r.cards.join(' '), r.hand, r.bonus])).toEqual([['4c 4s 2c', 'Pair of fours', ''], ['Ts Th Td 7c 7h', 'Full house', '+12'], ['Ks Kh Kd Qs Qd', 'Full house', '+6']]);
  });
  it('says a new best only when there was one to beat, and it was beaten', () => {
    const label = (best: number | null) => sharedHand('one', played('one', [GOOD], best)).label;
    expect([null, 17, 18, 19].map(label)).toEqual(['points', 'A new best hand', 'points', 'points']);
    expect(sharedHand('two', played('two', [GOOD, JACKS], 27)).label).toBe('A new best round');
  });
  it('shows a foul as it was', () => {
    const it = sharedHand('one', played('one', [FOUL], 30));
    expect(it).toMatchObject({ label: 'Foul', points: '0', boards: [{ mark: 'Foul' }] });
    expect(it.boards[0]!.rows.map((r) => [r.hand, r.bonus])).toEqual([['Three kings', ''], ['Full house', ''], ['Two pairs', '']]);
  });
  it('has both of two hands, and a foul in one is not a foul of the round', () => {
    expect(sharedHand('two', played('two', [GOOD, JACKS], 60))).toMatchObject({ label: 'points', points: '32', boards: [{ points: '18' }, { points: '14' }] });
    expect(sharedHand('two', played('two', [FOUL, JACKS], 60))).toMatchObject({ label: 'points', points: '14', boards: [{ mark: 'Foul' }, { mark: null, points: '14' }] });
  });
  it('can show a hand from when there was a clock', () => {
    const spots = parseCards(GOOD).map((c, i) => (i === 4 ? null : c));
    const it = sharedHand('one', { id: 'old', dealt: [], points: 0, bestBefore: 9, boards: [{ spots, status: 'out-of-time', bonuses: [0, 0, 0], points: 0 }] });
    expect(it.label).toBe('Time’s up');
    expect(it.boards[0]!.rows.map((r) => [r.cards.length, r.hand])).toEqual([[3, ''], [5, ''], [5, '']]);
  });
});

describe('a picture of a round with friends', () => {
  const at = (name: string, you = 0) => sharedRound(cases[name]!.showdown, you);
  it('has your points and hand', () => {
    const it = at('The round in the rules')!;
    expect(it).toMatchObject({ label: 'Round won', points: '+40' });
    expect(it.boards[0]!.rows.map((r) => [r.hand, r.bonus])).toEqual([['Pair of queens', '+7 each'], ['Straight', '+4 each'], ['Flush', '+4 each']]);
    expect(at('Hands: two players, a scoop')!.boards[0]!.rows.some((r) => r.bonus.includes('each'))).toBe(false);
  });
  it('says foul, and what it cost', () => expect(at('The round in the rules', 3)).toMatchObject({ label: 'Foul', points: '−47', boards: [{ mark: 'Foul' }] }));
  it('has nobody else in it', () => {
    for (const { showdown, seats, you } of Object.values(cases)) {
      const it = JSON.stringify(sharedRound(showdown, you)), mine = showdown.rows[showdown.seats.indexOf(you)]?.flat() ?? [];
      for (const s of seats) expect(it).not.toContain(s.name);
      for (const card of showdown.rows.flatMap((r) => r?.flat() ?? [])) if (!mine.includes(card)) expect(it).not.toContain(`"${card}"`);
    }
  });
  it('is not there for whoever sat out, was away or ran out of time', () => {
    expect([at('Hands: time’s up and sat out', 1), at('Hands: time’s up and sat out', 2), at('You are away')]).toEqual([null, null, null]);
  });
});
