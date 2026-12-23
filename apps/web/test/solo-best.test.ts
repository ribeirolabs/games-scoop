import { DECK, parseCards, shuffle } from 'poker-hands';
import { isFoul, rowBonuses, type Rows } from '@scoop/rules';
import { describe, expect, it } from 'vitest';
import { bestBoard, bestTwoBoards, type Best } from '../src/solo/best.ts';

const pays = (rows: Rows) => rowBonuses(rows).reduce((a, b) => a + b, 0);
const isSound = (best: Best, dealt: string[]) => {
  expect(best.boards.flat(2).sort()).toEqual([...dealt].sort());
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
});
