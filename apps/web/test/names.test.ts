import { describe, expect, it } from 'vitest';
import { DECK, evaluate, shuffle, type Card } from 'poker-hands';
import { emptySpots, type Spots } from '@scoop/rules';
import { boardNames, rowName } from '../src/table/names.ts';
import { text } from '../src/text/index.ts';

const row = (s: string) => s.split(' ').map((c) => (c === '.' ? null : c)) as (Card | null)[];
const ROWS: [string, string | null][] = [
  ['. . .', null],
  ['Ks . .', null],
  ['Ks Kd .', 'Pair'],
  ['Ks Kd 4c', 'Pair'],
  ['Ks Kd Kc', 'Three of a kind'],
  ['Ks 9d 4c', 'High card'],
  ['5s 6s 7s', 'High card'], // three cards are never a straight or a flush
  ['As Ks Qs Js .', null], // one card short: not a word about it
  ['As . Ad . .', 'Pair'],
  ['As Ad 4c 4d .', 'Two pairs'],
  ['As Ad Ac . .', 'Three of a kind'],
  ['As Ad Ac Ah .', 'Four of a kind'],
  ['As Ad Ac 4h 4c', 'Full house'],
  ['As 2d 3c 4h 5c', 'Straight'],
  ['As 9s 3s 4s 5s', 'Flush'],
  ['8s 9s 7s 6s 5s', 'Straight flush'],
  ['As Ks Qs Js Ts', 'Royal flush'],
  ['As Kd Qs Js 9s', 'High card'],
];

describe('the name of a row', () => {
  it.each(ROWS)('%s', (cards, name) => {
    expect(rowName(row(cards))).toBe(name);
  });
  it('looks at its own cards only, and names every full row', () => {
    let seed = 7;
    const roll = (below: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * below);
    for (let i = 0; i < 2000; i++) {
      const deck = shuffle(DECK, roll), spots: Spots = emptySpots().map((_, s) => (i % 3 && !roll(4) ? null : deck[s]!)), names = boardNames(spots);
      [[0, 3], [3, 8], [8, 13]].forEach(([from, to], r) => {
        const cards = spots.slice(from, to);
        expect(names[r]).toBe(rowName(cards));
        if (cards.every(Boolean)) expect(names[r]).toBe(evaluate(cards as Card[]).royal ? text.cards.royalFlush : text.arrange.made[evaluate(cards as Card[]).kind]);
      });
      // Other cards in the other rows change nothing.
      expect(boardNames(spots.map((c, s) => (s < 3 ? c : null)))).toEqual([names[0], null, null]);
    }
  });
  it('says what, never how good: no points, no bonus, no foul', () => {
    for (const word of [...Object.values(text.arrange.made), text.cards.royalFlush]) expect(word).toMatch(/^[A-Z][a-z]+( [a-z]+)*$/);
  });
});

describe('what a turn of open face asks', () => {
  it('says how many go down and out before the first card', () => {
    const { asks } = text.open;
    expect([asks(3, 5, 5), asks(5, 5, 5), asks(2, 2, 3), asks(2, 3, 3), asks(3, 3, 3), asks(1, 1, 1)])
      .toEqual(['Place 3, 4 or all 5', 'Place all 5', 'Place 2, 1 goes out', 'Place 2 or all 3', 'Place all 3', 'Place it']);
  });
});
