import { describe, expect, it } from 'vitest';
import { DECK, evaluate, shuffle, type Card } from 'poker-hands';
import { emptySpots, type Spots } from '@scoop/rules';
import { boardNames, rowName, WHEN, type When } from '../src/table/names.ts';
import { text } from '../src/text/index.ts';

const row = (s: string) => s.split(' ').map((c) => (c === '.' ? null : c)) as (Card | null)[];
/** What is in the row, the name as soon as it is made, the name of a full row. */
const ROWS: [string, string | null, string | null][] = [
  ['. . .', null, null],
  ['Ks . .', null, null],
  ['Ks Kd .', 'Pair', null],
  ['Ks Kd 4c', 'Pair', 'Pair'],
  ['Ks Kd Kc', 'Three of a kind', 'Three of a kind'],
  ['Ks 9d 4c', 'High card', 'High card'],
  ['5s 6s 7s', 'High card', 'High card'], // three cards are never a straight or a flush
  ['As Ks Qs Js .', null, null], // one card short: not a word about it
  ['As . Ad . .', 'Pair', null],
  ['As Ad 4c 4d .', 'Two pairs', null],
  ['As Ad Ac . .', 'Three of a kind', null],
  ['As Ad Ac Ah .', 'Four of a kind', null],
  ['As Ad Ac 4h 4c', 'Full house', 'Full house'],
  ['As 2d 3c 4h 5c', 'Straight', 'Straight'],
  ['As 9s 3s 4s 5s', 'Flush', 'Flush'],
  ['8s 9s 7s 6s 5s', 'Straight flush', 'Straight flush'],
  ['As Ks Qs Js Ts', 'Royal flush', 'Royal flush'],
  ['As Kd Qs Js 9s', 'High card', 'High card'],
];

describe('the name of a row', () => {
  it.each(ROWS)('%s', (cards, made, full) => {
    expect([rowName(row(cards), 'made'), rowName(row(cards), 'full'), rowName(row(cards))]).toEqual([made, full, WHEN === 'made' ? made : full]);
  });
  it.each(['made', 'full'] as When[])('looks at its own cards only, and names every full row (%s)', (when) => {
    let seed = 7;
    const roll = (below: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * below);
    for (let i = 0; i < 2000; i++) {
      const deck = shuffle(DECK, roll), spots: Spots = emptySpots().map((_, s) => (i % 3 && !roll(4) ? null : deck[s]!)), names = boardNames(spots, when);
      [[0, 3], [3, 8], [8, 13]].forEach(([from, to], r) => {
        const cards = spots.slice(from, to);
        expect(names[r]).toBe(rowName(cards, when));
        if (cards.every(Boolean)) expect(names[r]).toBe(evaluate(cards as Card[]).royal ? text.cards.royalFlush : text.arrange.made[evaluate(cards as Card[]).kind]);
      });
      // Other cards in the other rows change nothing.
      expect(boardNames(spots.map((c, s) => (s < 3 ? c : null)), when)).toEqual([names[0], null, null]);
    }
  });
  it('says what, never how good: no points, no bonus, no foul', () => {
    for (const word of [...Object.values(text.arrange.made), text.cards.royalFlush]) expect(word).toMatch(/^[A-Z][a-z]+( [a-z]+)*$/);
  });
});
