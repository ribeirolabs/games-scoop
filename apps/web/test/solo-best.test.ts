import { DECK, evaluate, parseCards, shuffle, type Card } from 'poker-hands';
import { isFoul, rowBonus, rowBonuses, type Rows } from '@scoop/rules';
import { describe, expect, it } from 'vitest';
import { bestBoard, bestTwoBoards, type Best } from '../src/solo/best.ts';

const pays = (rows: Rows) => rowBonuses(rows).reduce((a, b) => a + b, 0);
const isSound = (best: Best, dealt: string[]) => {
  const used = best.boards.flat(2);
  expect(best.boards.flat().map((r) => r.length)).toEqual(best.boards.flatMap(() => [3, 5, 5]));
  expect(new Set(used).size).toBe(used.length);
  expect(used.every((c) => dealt.includes(c))).toBe(true);
  expect(best.boards.some(isFoul)).toBe(false);
  expect(best.boards.reduce((sum, b) => sum + pays(b), 0)).toBe(best.points);
};
/** Repeatable, so a failure can be looked at. */
const dice = (seed: number) => (below: number) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed / 2 ** 32) * below);
};

describe('the best one board could do', () => {
  it('finds 25 in the hand from the design', () => {
    const dealt = parseCards('4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd'), best = bestBoard(dealt);
    expect(best.points).toBe(25);
    isSound(best, dealt);
  });
  it('is never a foul, even when nothing pays', () => {
    const dealt = parseCards('2s 3h 4d 5c 7s 8h 9d Tc Qs Kh 2d 3c 4h');
    isSound(bestBoard(dealt), dealt);
  });
});

/** Every way to lay 13 cards out, one after the other, with none of the shortcuts. 72,072 of them. */
function tryAll(cards: Card[]): number {
  const size = 1 << 13, score = new Int32Array(size), pay = [new Int32Array(size), new Int32Array(size), new Int32Array(size)] as const, fives: number[] = [];
  for (let m = 0; m < size; m++) {
    const row = cards.filter((_, i) => m & (1 << i));
    if (row.length !== 3 && row.length !== 5) continue;
    score[m] = evaluate(row).score;
    if (row.length === 3) pay[0][m] = rowBonus(row, 0);
    else { fives.push(m); pay[1][m] = rowBonus(row, 1); pay[2][m] = rowBonus(row, 2); }
  }
  let best = -1;
  for (const b of fives) for (const m of fives) {
    if (b & m) continue;
    const t = (size - 1) ^ b ^ m;
    if (score[t]! <= score[m]! && score[m]! <= score[b]!) best = Math.max(best, pay[0][t]! + pay[1][m]! + pay[2][b]!);
  }
  return best;
}
/** Every way to leave cards out until 13 remain. */
const leaving = (cards: Card[], from = 0): Card[][] => (cards.length === 13 ? [cards] : cards.slice(from).flatMap((_, i) => leaving(cards.filter((_, k) => k !== from + i), from + i)));

describe('the best one board could do with cards to spare', () => {
  it.each([[13, 12], [14, 4], [15, 2], [16, 1]])('with %i cards is what trying everything finds, %i times', (n, times) => {
    const roll = dice(n);
    for (let i = 0; i < times; i++) {
      const dealt = shuffle(DECK, roll).slice(0, n), best = bestBoard(dealt), ways = leaving(dealt);
      isSound(best, dealt);
      expect(ways).toHaveLength([1, 14, 105, 560][n - 13]!);
      expect(best.points, dealt.join(' ')).toBe(Math.max(...ways.map(tryAll)));
    }
  }, 60_000);
  it('with 17 is never less than any 16 of them could do, and is one of those', () => {
    const roll = dice(17);
    for (let i = 0; i < 6; i++) {
      const dealt = shuffle(DECK, roll).slice(0, 17), best = bestBoard(dealt);
      isSound(best, dealt);
      expect(best.points).toBe(Math.max(...dealt.map((c) => bestBoard(dealt.filter((d) => d !== c)).points)));
    }
  }, 30_000);
  it('picks the hand that pays when the cards dealt first do not', () => {
    const dealt = parseCards('2s 3h 5c 9d 4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd'), best = bestBoard(dealt);
    expect(best.points).toBe(25);
    isSound(best, dealt);
  });
});

const SPARE: [string, number][] = [
  ['3c Qh 8c 6c Qc 6s 7d Jd Jc 5c 9c 3h Ts Ac 2s Kd Ad 5h Td Ah 7c 4c As 4h Th Jh 9s 4s', 72],
  ['3d 7h 3s 9c 5c Jc Ks 4h Tc Td Jh 9d Qc 5d 6h Qd Th 6d 6s 7d Ac 2c Ad 2d 8d 3c 6c Js', 71],
  ['8s 7d 6c 5h Ks 7s Tc Kd 2d 6h 5s Qc 4s Qd 3d As 7h Ac 4d Kc Ts Kh 8d 3h Td 5c Th 7c', 74],
  ['As 9c Ks 3c Ah 3s 2c 7s 3d Kd Th Kh 5c Js Jd 4d 5s Jh Qh 9d 7c 4h 6h 2h 7d 4c Td 2d Ts 8s', 78],
  ['Tc 8d 3d 5d 8h Kc 4d Js 9s 5s 7c 6d 3c Kh Td 9h 8c Ah Jh Th 4s 2d Ac As 3s Jd 6c 5h 8s Kd', 96],
];

describe('the best two boards could do', () => {
  // Checked by trying all 5,200,300 ways to split each deal, with a separate program.
  const checked: [string, number][] = [
    ['3d 7h Td 5s 6c 4s Qd Kd 3c Js 3s 8h 2d 2c Ah 8s Jc 5d 9h 9d 9s 5c 7s 7c Kc Jd', 58],
    ['2d 5d 3c 5c 8d 7c 4s 6c Qs 4d 6d 9c 3s Ad 5s Jc Qd Ac Ks 2h 2c Jh 9s Th Kd Kh', 56],
    ['Kh Js 8c 5d 4d Jh 6s 2d 4s 2c Kc 3d 7s Ah Tc Qd 7h 2s Th 4h 3s 3c 5s Ad 9s 6c', 65],
    ['9h Ts Ah Kc 5s 2h Jh 3d As 9d Td Qd 6d 4h 8d 8h 5d 4d Jd Ks 7d 2c Jc 3s 6h 7h', 70],
    ['Ah 7c 3d Kc Ac 5c 6h Ks Qh 3s 7s 8c 5d 3c 4h Ad Tc Js Kd 7h Qc Jh Kh Qs 7d Th', 79],
    ['5h Th Ac Td As 8c 5c Jh Tc 3h 7s 4h Ad 6c 9h 7c Jc 5d 2c Ts 4d 9c Ah 8h 3s Js', 84],
  ];
  it.each(checked)('%s', (cards, points) => {
    const dealt = parseCards(cards), best = bestTwoBoards(dealt);
    expect(best).toMatchObject({ points, exact: true });
    isSound(best, dealt);
  });
  it('is at least as good as any split we try', () => {
    const roll = dice(5);
    for (let i = 0; i < 6; i++) {
      const dealt = shuffle(DECK, roll).slice(0, 26), best = bestTwoBoards(dealt);
      isSound(best, dealt);
      for (let k = 0; k < 6; k++) {
        const split = shuffle(dealt, roll);
        expect(bestBoard(split.slice(0, 13)).points + bestBoard(split.slice(13)).points).toBeLessThanOrEqual(best.points);
      }
    }
  }, 30_000);
  // Checked with a separate program that tries every board worth enough against every other.
  it.each(SPARE)('%s', (cards, points) => {
    const dealt = parseCards(cards), best = bestTwoBoards(dealt);
    expect(best).toMatchObject({ points, exact: true });
    isSound(best, dealt);
  });
  it('is at least as good as any split of 30 or 34 that we try, and loses nothing with more cards', () => {
    const roll = dice(9);
    for (let i = 0; i < 3; i++) {
      const deck = shuffle(DECK, roll), found = [26, 30, 34].map((n) => bestTwoBoards(deck.slice(0, n)));
      found.forEach((best, k) => isSound(best, deck.slice(0, 26 + 4 * k)));
      expect(found.map((b) => b.points)).toEqual(found.map((b) => b.points).sort((a, b) => a - b));
      for (const [n, best] of [[30, found[1]!], [34, found[2]!]] as const) for (let k = 0; k < 6; k++) {
        const split = shuffle(deck.slice(0, n), roll);
        expect(bestBoard(split.slice(0, n / 2)).points + bestBoard(split.slice(n / 2)).points).toBeLessThanOrEqual(best.points);
      }
    }
  }, 60_000);
});
