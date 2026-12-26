import { DECK, parseCards, shuffle, type Card } from 'poker-hands';
import { describe, expect, it } from 'vitest';
import {
  dealtIn, earnsFantasy, earnsFantasyFrom, emptySpots, FANTASYLAND, finishTurn, isLegalTurn, OPEN_TURNS, openForm, placedCount, SPOT_COUNT, toPlace, turnNow, turnsOf, type Rows, type Spots, type TurnNow,
} from '../src/index.ts';

const rows = (...text: string[]) => text.map(parseCards) as Rows;
const cards = parseCards;

describe('open face, the turns', () => {
  it('places 13 in either form, in and out of Fantasyland', () => {
    for (const turns of [...Object.values(OPEN_TURNS), ...Object.values(FANTASYLAND)]) expect(turns.reduce((n, t) => n + t.place, 0)).toBe(SPOT_COUNT);
    expect([dealtIn(OPEN_TURNS.pineapple), dealtIn(OPEN_TURNS.standard), dealtIn(FANTASYLAND.pineapple), dealtIn(FANTASYLAND.standard)]).toEqual([17, 13, 14, 13]);
    expect([OPEN_TURNS.pineapple.length, OPEN_TURNS.standard.length]).toEqual([5, 9]);
    expect([dealtIn(OPEN_TURNS.pineapple, 0, 2), dealtIn(OPEN_TURNS.pineapple, 1, 2)]).toEqual([8, 3]);
  });
  it('never needs more than one deck', () => {
    for (const players of [1, 2, 3, 4]) for (const fantasy of [true, false]) expect(players * dealtIn(turnsOf(openForm(players), fantasy))).toBeLessThanOrEqual(DECK.length);
    expect([1, 2, 3, 4].map(openForm)).toEqual(['pineapple', 'pineapple', 'pineapple', 'standard']);
  });
});

describe('open face, a turn', () => {
  const before = emptySpots().with(8, 'As').with(3, 'Kd').with(0, '2c') as Spots, now = cards('Ah Kh 3c'), plan = OPEN_TURNS.pineapple;
  const turn = (more: Partial<TurnNow> = {}): TurnNow => ({ now, place: 2, least: 2, ...more });
  const down = (...at: [number, Card][]) => at.reduce((b, [i, c]) => b.with(i, c), before) as Spots;
  it('takes new cards in free places, any number until the end of the turn', () => {
    for (const b of [before, down([9, 'Ah']), down([9, 'Ah'], [4, 'Kh'], [1, '3c'])]) expect([isLegalTurn(b, before, turn()), isLegalTurn(b, before, turn(), true)]).toEqual([true, false]);
    expect(isLegalTurn(down([9, 'Ah'], [4, 'Kh']), before, turn(), true)).toBe(true);
    expect([before, down([9, 'Ah']), down([9, 'Ah'], [4, 'Kh']), down([9, 'Ah'], [4, 'Kh'], [1, '3c'])].map((b) => toPlace(b, turn()))).toEqual([2, 1, 0, -1]);
  });
  it('lets up to two of the first five go, and has later turns make up for them', () => {
    const asks = (n: number, placed: number) => { const { place, least } = turnNow(plan, n, placed, []); return [least, place]; };
    expect(asks(0, 0)).toEqual([3, 5]);
    expect([1, 2, 3, 4].map((n) => asks(n, 5 + (n - 1) * 2))).toEqual([[2, 2], [2, 2], [2, 2], [2, 2]]); // all five down: two of three, as ever
    // Two thrown away: twice all three. When is up to the player, until just enough turns are left.
    expect([asks(1, 3), asks(2, 5), asks(3, 7), asks(4, 10)]).toEqual([[2, 3], [2, 3], [3, 3], [3, 3]]);
    expect([asks(2, 6), asks(3, 9), asks(4, 11)]).toEqual([[2, 3], [2, 2], [2, 2]]); // made up early
    expect([asks(1, 4), asks(4, 10)]).toEqual([[2, 3], [3, 3]]); // one thrown away
  });
  it('needs all five where the deck has nothing to spare, and all but one in Fantasyland', () => {
    expect(turnNow(OPEN_TURNS.standard, 0, 0, [])).toMatchObject({ least: 5, place: 5 });
    expect(turnNow(FANTASYLAND.pineapple, 0, 0, [])).toMatchObject({ least: 13, place: 13 });
    expect(turnNow(OPEN_TURNS.standard, 3, 7, [])).toMatchObject({ least: 1, place: 1 });
  });
  it('never lets a placed card move, go away or make way', () => {
    for (const b of [before.with(8, null).with(9, 'As'), before.with(8, null), before.with(8, 'Ah'), before.with(8, 'Kd').with(3, 'As')]) expect(isLegalTurn(b, before, turn())).toBe(false);
  });
  it('refuses cards from anywhere else, copies and nonsense', () => {
    for (const b of [down([9, 'Qh']), down([9, 'Ah'], [10, 'Ah']), down([9, 'As']), null, {}, [], before.slice(1)]) expect(isLegalTurn(b, before, turn())).toBe(false);
  });

  it('finishes a turn whose clock ran out, from any state, always legally', () => {
    let seed = 5;
    const dice = (below: number) => { seed = (seed * 1664525 + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * below); };
    for (let game = 0; game < 300; game++) for (const turns of [...Object.values(OPEN_TURNS), ...Object.values(FANTASYLAND)]) {
      const deck = shuffle(DECK, dice);
      let board = emptySpots();
      turns.forEach(({ deal }, i) => {
        const t = turnNow(turns, i, placedCount(board), deck.splice(0, deal)), touched = [...board];
        for (const card of t.now) if (dice(2)) {
          const free = touched.flatMap((c, k) => (c ? [] : [k]));
          if (free.length) touched[free[dice(free.length)]!] = card;
        }
        // Now and then they end it themselves, with fewer than they may.
        const missing = toPlace(touched, t), next = missing === 0 && dice(2) ? touched : finishTurn(touched, t);
        if (!isLegalTurn(next, board, t, true)) throw new Error(JSON.stringify({ touched, board, t, next }));
        board = next;
      });
      expect(placedCount(board)).toBe(SPOT_COUNT); // always, whatever was thrown away
    }
  });
  it('puts them bottom first, in the order they were dealt', () => {
    expect(finishTurn(emptySpots(), turnNow(plan, 0, 0, cards('2c 3c 4c 5c 6c'))).slice(8)).toEqual(cards('2c 3c 4c 5c 6c'));
    expect(finishTurn(before, turn())).toEqual(down([9, 'Ah'], [10, 'Kh']));
    expect(finishTurn(down([1, 'Kh']), turn())).toEqual(down([1, 'Kh'], [9, 'Ah']));
    expect(finishTurn(down([1, 'Kh'], [2, '3c'], [4, 'Ah']), turn())).toEqual(down([1, 'Kh'], [4, 'Ah']));
  });
});

describe('Fantasyland', () => {
  const middle = '3s 3d 3h 7c 8d', bottom = '9s 9d 9h Tc Td', quads = '9s 9d 9h 9c Td', low = '4s 5s 6s 7s 8s';
  it.each([
    ['Qs Qd 2c', bottom, true, false], ['As Ad 2c', bottom, true, false], ['Js Jd 2c', bottom, false, false], ['2s 2d 2c', bottom, true, true],
    ['Js Jd 2c', quads, false, true], ['As Kd 2c', quads, false, true], ['As Kd 2c', low, false, true], ['Qs Qd 2c', quads, true, true],
  ])('%s over %s: in %s, stays %s', (top, low, enters, stays) => {
    const hand = rows(top, middle, low);
    expect([earnsFantasy(hand, false), earnsFantasy(hand, true)]).toEqual([enters, stays]);
  });
  it('gives nothing for a foul, whatever is on top', () => {
    const foul = rows('Qs Qd Qc', '3s 3d 4h 7c 8d', quads);
    expect([earnsFantasy(foul, false), earnsFantasy(foul, true)]).toEqual([false, false]);
  });
  it('does not look at the middle', () => {
    expect(earnsFantasy(rows('As Kd 2c', '3s 3d 3h 3c 8d', '9s 9d 9h 9c Td'), true)).toBe(true);
    expect(earnsFantasy(rows('As Kd 2c', '3s 3d 3h 7c 7d', '9s 9d 9h Tc Td'), true)).toBe(false);
  });
  it('needs a full board', () => {
    const board: Spots = [...cards('Qs Qd 2c'), ...cards(middle), ...cards(bottom)] as Card[];
    expect(earnsFantasyFrom(board, false)).toBe(true);
    expect(earnsFantasyFrom(board.with(12, null), false)).toBe(false);
  });
});
