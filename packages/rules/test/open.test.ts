import { DECK, parseCards, shuffle, type Card } from 'poker-hands';
import { describe, expect, it } from 'vitest';
import {
  dealtIn, earnsFantasy, earnsFantasyFrom, emptySpots, FANTASYLAND, finishTurn, isLegalTurn, OPEN_TURNS, openForm, placedCount, SPOT_COUNT, turnsOf, type Rows, type Spots,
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
  const before = emptySpots().with(8, 'As').with(3, 'Kd').with(0, '2c') as Spots, dealt = cards('Ah Kh 3c');
  it('takes new cards in free places, any number until the end of the turn', () => {
    expect(isLegalTurn(before, before, dealt)).toBe(true);
    expect(isLegalTurn(before.with(9, 'Ah'), before, dealt)).toBe(true);
    expect(isLegalTurn(before.with(9, 'Ah').with(4, 'Kh').with(1, '3c'), before, dealt)).toBe(true);
    expect([1, 2, 3].map((n) => isLegalTurn(before.with(9, 'Ah').with(4, 'Kh'), before, dealt, n))).toEqual([false, true, false]);
  });
  it('never lets a placed card move, go away or make way', () => {
    expect(isLegalTurn(before.with(8, null).with(9, 'As'), before, dealt)).toBe(false);
    expect(isLegalTurn(before.with(8, null), before, dealt)).toBe(false);
    expect(isLegalTurn(before.with(8, 'Ah'), before, dealt)).toBe(false);
    expect(isLegalTurn(before.with(8, 'Kd').with(3, 'As'), before, dealt)).toBe(false);
  });
  it('refuses cards from anywhere else, copies and nonsense', () => {
    expect(isLegalTurn(before.with(9, 'Qh'), before, dealt)).toBe(false);
    expect(isLegalTurn(before.with(9, 'Ah').with(10, 'Ah'), before, dealt)).toBe(false);
    expect(isLegalTurn(before.with(9, 'As'), before, dealt)).toBe(false);
    for (const bad of [null, {}, [], before.slice(1)]) expect(isLegalTurn(bad, before, dealt)).toBe(false);
  });

  it('finishes a turn whose clock ran out, from any state, always legally', () => {
    let seed = 5;
    const dice = (below: number) => { seed = (seed * 1664525 + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * below); };
    for (let game = 0; game < 300; game++) for (const turns of [...Object.values(OPEN_TURNS), ...Object.values(FANTASYLAND)]) {
      const deck = shuffle(DECK, dice);
      let board = emptySpots();
      for (const { deal, place } of turns) {
        const dealt = deck.splice(0, deal), touched = [...board];
        for (const card of dealt) if (dice(2)) {
          const free = touched.flatMap((c, i) => (c ? [] : [i]));
          if (free.length) touched[free[dice(free.length)]!] = card;
        }
        const next = finishTurn(touched, board, dealt, place);
        if (!isLegalTurn(next, board, dealt, place)) throw new Error(JSON.stringify({ touched, board, dealt, place, next }));
        // Whatever was down stays down, unless there were too many.
        if (placedCount(touched) - placedCount(board) <= place) touched.forEach((c, i) => { if (c) expect(next[i]).toBe(c); });
        board = next;
      }
      expect(placedCount(board)).toBe(SPOT_COUNT);
    }
  });
  it('puts them bottom first, in the order they were dealt', () => {
    expect(finishTurn(emptySpots(), emptySpots(), cards('2c 3c 4c 5c 6c'), 5).slice(8)).toEqual(cards('2c 3c 4c 5c 6c'));
    expect(finishTurn(before, before, dealt, 2)).toEqual(before.with(9, 'Ah').with(10, 'Kh'));
    expect(finishTurn(before.with(1, 'Kh'), before, dealt, 2)).toEqual(before.with(1, 'Kh').with(9, 'Ah'));
    expect(finishTurn(before.with(1, 'Kh').with(2, '3c').with(4, 'Ah'), before, dealt, 2)).toEqual(before.with(1, 'Kh').with(4, 'Ah'));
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
