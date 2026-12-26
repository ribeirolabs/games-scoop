import { DECK, secureRandomInt, shuffle, type Card, type RandomInt } from 'poker-hands';
import { CARDS_OPTIONS, type Cards } from './config.ts';

/**
 * "Up your sleeve": special cards in a run played alone. A game with them is a mode of its own, next to the plain one, with
 * its own cards, marks and records. To give another game some: its mode here, its cards in `SPECIALS`, `RARITY` and
 * `CARDS_OF`, and its marks. The mode's name goes into the names of records: small letters only.
 */
export const SPECIAL_MODES = ['sleeve', 'opensleeve'] as const;
export type SpecialMode = (typeof SPECIAL_MODES)[number];
export const hasSpecials = (mode: string): mode is SpecialMode => (SPECIAL_MODES as readonly string[]).includes(mode);

export const SPECIALS = ['doubt', 'loose', 'change', 'more', 'look', 'sweep', 'double', 'slip', 'found', 'fresh', 'rewind'] as const;
export type Special = (typeof SPECIALS)[number];
export type Rarity = 'common' | 'medium' | 'rare';

/** Every number to tune, in one place. */
export const SLEEVE = {
  /**
   * Points of the run at which you pick a card, for each number of cards: more cards make more points. For someone who plays
   * well the first falls around hand 3, the second around 6, and the third around 8 or 9, or not at all. From a simulation:
   * design/sleeve/marks.ts. A run keeps the marks it began with, so these can change at any time.
   */
  marks: {
    sleeve: { 13: [20, 45, 80], 15: [35, 80, 140], 17: [50, 120, 200] },
    // Open face, streak included. From a simulation: see design/sleeve/README.md.
    opensleeve: { 17: [10, 25, 40] },
  } as Record<SpecialMode, Partial<Record<Cards, readonly number[]>>>,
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

export const RARITY: Readonly<Record<Special, Rarity>> = { doubt: 'common', loose: 'common', change: 'medium', more: 'medium', look: 'rare', sweep: 'rare', double: 'rare', slip: 'common', found: 'medium', fresh: 'medium', rewind: 'rare' };
/** The cards that can come up in each game. */
export const CARDS_OF: Readonly<Record<SpecialMode, readonly Special[]>> = { sleeve: ['doubt', 'loose', 'change', 'more', 'look', 'sweep', 'double'], opensleeve: ['slip', 'found', 'fresh', 'rewind'] };
export const marksFor = (mode: SpecialMode, cards: Cards): readonly number[] => SLEEVE.marks[mode][cards] ?? [];
/** The marks of runs from before they kept their own. Never to be changed. */
const FIRST_MARKS: typeof SLEEVE.marks = { sleeve: { 13: [12, 28, 45], 15: [20, 45, 75], 17: [30, 70, 120] }, opensleeve: { 17: [10, 25, 40] } };
export const firstMarksFor = (mode: SpecialMode, cards: Cards): readonly number[] => FIRST_MARKS[mode][cards] ?? [];
/** How many cards each of these swaps at most. */
export const SWAPS: Readonly<Partial<Record<Special, number>>> = { loose: 1, change: 3, sweep: 5 };

/** Cards in the hand after Two more. No more than `most`, so with 17 it would do nothing. */
export const withMore = (cards: Cards): number => Math.min(cards + SLEEVE.more, SLEEVE.most);
/** The cards that can come up in a run with this many. */
export const specialsFor = (mode: SpecialMode, cards: Cards): Special[] => CARDS_OF[mode].filter((s) => s !== 'more' || withMore(cards) > cards);

/** The cards on the table to pick from, face down. null is a blank. Never the same one twice. */
export function offer(mode: SpecialMode, cards: Cards, randomInt: RandomInt = secureRandomInt): (Special | null)[] {
  const left = specialsFor(mode, cards), out: (Special | null)[] = Array(SLEEVE.blanks).fill(null);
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
