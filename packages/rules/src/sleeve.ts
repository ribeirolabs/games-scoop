import { DECK, secureRandomInt, shuffle, type Card, type RandomInt } from 'poker-hands';
import { CARDS_OPTIONS, type Cards } from './config.ts';

/** "Up your sleeve": special cards in a run of one hand, played alone. */
export const SPECIALS = ['doubt', 'loose', 'change', 'more', 'look', 'sweep', 'double'] as const;
export type Special = (typeof SPECIALS)[number];
export type Rarity = 'common' | 'medium' | 'rare';

/** Every number to tune, in one place. */
export const SLEEVE = {
  /** Points of the run at which you pick a card, for each number of cards: more cards make more points. */
  marks: { 13: [20, 45, 75], 15: [20, 45, 75], 17: [20, 45, 75] } satisfies Record<Cards, readonly number[]> as Record<Cards, readonly number[]>,
  /** The most you can hold. */
  held: 2,
  /** Face down to pick from, and how many of those are blank. */
  offered: 3,
  blanks: 1,
  /** How often a card of each kind is among them, against each other. */
  often: { common: 6, medium: 4, rare: 2 },
  /** What a foul costs under Double or nothing, and how often the points of any other hand count. */
  foul: 10,
  times: 2,
  /** More cards in the hand after Two more, up to `most`. */
  more: 2,
  most: Math.max(...CARDS_OPTIONS),
} as const;

export const RARITY: Readonly<Record<Special, Rarity>> = { doubt: 'common', loose: 'common', change: 'medium', more: 'medium', look: 'rare', sweep: 'rare', double: 'rare' };
/** How many cards each of these swaps at most. */
export const SWAPS: Readonly<Partial<Record<Special, number>>> = { loose: 1, change: 3, sweep: 5 };

/** Cards in the hand after Two more. No more than `most`, so with 17 it would do nothing. */
export const withMore = (cards: Cards): number => Math.min(cards + SLEEVE.more, SLEEVE.most);
/** The cards that can come up in a run with this many. */
export const specialsFor = (cards: Cards): Special[] => SPECIALS.filter((s) => s !== 'more' || withMore(cards) > cards);

/** The cards on the table to pick from, face down. null is a blank. Never the same one twice. */
export function offer(cards: Cards, randomInt: RandomInt = secureRandomInt): (Special | null)[] {
  const left = specialsFor(cards), out: (Special | null)[] = Array(SLEEVE.blanks).fill(null);
  while (out.length < SLEEVE.offered) {
    const weight = (s: Special) => SLEEVE.often[RARITY[s]];
    let at = randomInt(left.reduce((sum, s) => sum + weight(s), 0));
    const i = left.findIndex((s) => (at -= weight(s)) < 0);
    out.push(...left.splice(i, 1));
  }
  return shuffle(out, randomInt);
}
/** New cards for a swap, from those nobody has seen this hand. */
export const drawNew = (n: number, seen: readonly Card[], randomInt: RandomInt = secureRandomInt): Card[] =>
  shuffle(DECK.filter((c) => !seen.includes(c)), randomInt).slice(0, n);
