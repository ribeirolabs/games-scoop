import type { Card } from 'poker-hands';
import type { Cards, Move, Special, SpecialMode, Spots } from '@scoop/rules';

/** The shape of a solo run, as kept on a device and shared between them. What can be done to one is in apps/web/src/solo/run.ts. */
export type Mode = 'one' | 'two' | 'open' | SpecialMode;
/** Open face, with or without special cards. */
export const isOpen = (mode: Mode): boolean => mode === 'open' || mode === 'opensleeve';
/** Open face says 17 for its cards: what a hand outside Fantasyland takes when nothing is thrown away early. There is no other choice. */
export const OPEN_CARDS = 17 satisfies Cards;
/** Solo once had a clock. Nothing runs out of time now, but hands that did are still in people's runs. */
export type HandStatus = 'played' | 'foul' | 'out-of-time';

export interface Deal {
  /** Says which cards these are, not only which hand of the run: two devices can each deal hand 3. */
  id: string;
  /** In open face every card of the hand, in the order they come. The player has seen those up to and with this `turn`. The three of an extra turn are drawn when it begins. */
  dealt: Card[];
  boards: Spots[];
  /** Open face only, from 0. Cards of earlier turns are on the board for good, or were discarded. */
  turn?: number;
  /** The cards in the hand as they were left. Not there until the deal begins, nor in runs from before it was kept. */
  hand?: { cards: Card[]; sort: 'rank' | 'suit' | null };
  /** With special cards: swapped away in this hand, so they cannot come back in it. */
  out?: Card[];
  /** Double or nothing lies on it. */
  double?: true;
  /** How often this same hand was tried before. */
  again?: number;
  /** Open face: cards that Lost and found brought to another turn. `dealt` has them where they are now. */
  moves?: Move[];
}
export interface BoardResult {
  /** Full, unless time ran out or the player gave up a hand of open face, which is a foul. */
  spots: Spots;
  status: HandStatus;
  /** Top, middle, bottom. All 0 unless played. */
  bonuses: [number, number, number];
  points: number;
}
/** One hand, or one round of two hands. */
export interface Done {
  id: string;
  /** The cards held at the end. */
  dealt: Card[];
  boards: BoardResult[];
  /** With Double or nothing twice what the board pays, or less than nothing for a foul. */
  points: number;
  /** The best hand (or round) before this one. null when there was none. */
  bestBefore: number | null;
  /** As in `Deal`, for whoever tries it again. */
  out?: Card[];
  double?: true;
  again?: number;
  moves?: Move[];
}
/** The special cards of a run. Each works once. */
export interface Sleeve {
  /** Goes up with everything that is dealt, set, won or played, so that of two copies of a run the further one is known. Trying a hand again takes a hand off `done`. */
  step: number;
  /** As they lie in the corner. */
  held: Special[];
  /** The points at which a card is won, as they were when the run began. Without them it is from before they could change. */
  marks?: readonly number[];
  /** How many marks were passed. None is passed twice. */
  passed: number;
  /** Two more was played: the next hand is larger. */
  more: boolean;
  /** Cards to pick from, before the next hand is dealt. What each one is was settled when they came, and which one was picked before it turned over. */
  win: { offered: (Special | null)[]; picked: number | null } | null;
}
/** When this changes in a way older games would get wrong, raise `version`: they leave such a run alone. */
export interface Run {
  /** 2 is a run with marks of its own: a game that does not know them would go on with others. */
  version: 1 | 2;
  id: string;
  mode: Mode;
  cards: Cards;
  done: Done[];
  /** The hand on the table. null while looking at a result. */
  deal: Deal | null;
  /** Best run before this one, known once the run ends. */
  bestRunBefore: number | null;
  /** The player has moved on to the end of the run. */
  over: boolean;
  /** Only with special cards, and then always. */
  sleeve?: Sleeve;
}
