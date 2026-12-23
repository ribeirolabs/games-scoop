import { isFoul, rowBonuses, rowsFromSpots } from '@scoop/rules';
import { DECK, parseCards, shuffle } from 'poker-hands';
import { expect, test } from 'vitest';
import { arrangeForBot } from '../src/index.ts';
import { seeded } from './harness.ts';

test('the computer always plays its own 13 cards and never fouls', () => {
  const random = seeded(7);
  for (let i = 0; i < 300; i++) {
    const dealt = shuffle(DECK, random).slice(0, 13);
    const spots = arrangeForBot(dealt, i % 2 === 0);
    expect([...spots].sort()).toEqual([...dealt].sort());
    expect(isFoul(rowsFromSpots(spots)!)).toBe(false);
  }
});

test.each([
  ['nothing at all', '2s 3h 4d 5c 7s 8h 9d Tc Qs Kh Ad 2h 3d'],
  ['three of a kind it could foul with', 'As Ah Ad 2c 3s 4h 6d 7c 8s 9h Jd Qc Ks'],
  ['four of a kind three times', '2s 2h 2d 2c 3s 3h 3d 3c 4s 4h 4d 4c 5s'],
])('plays %s without a foul', (_, cards) => {
  expect(isFoul(rowsFromSpots(arrangeForBot(parseCards(cards), true))!)).toBe(false);
});

test('takes an obvious bonus', () => {
  const spots = arrangeForBot(parseCards('As Ah 7d 2h 5h 8h Jh Kh 3c 3d 3s 9c 9d'), true);
  expect(rowBonuses(rowsFromSpots(spots)!).reduce((a, b) => a + b)).toBeGreaterThanOrEqual(18);
});
