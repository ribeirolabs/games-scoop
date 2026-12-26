import type { Card } from 'poker-hands';
import type { Cards, Spots } from '@scoop/rules';

/** The shape of a solo run, as kept on a device and shared between them. What can be done to one is in apps/web/src/solo/run.ts. */
export type Mode = 'one' | 'two' | 'open';
/** Open face says 17 for its cards: what a hand outside Fantasyland takes. There is no other choice. */
export const OPEN_CARDS = 17 satisfies Cards;
/** Solo once had a clock. Nothing runs out of time now, but hands that did are still in people's runs. */
export type HandStatus = 'played' | 'foul' | 'out-of-time';

export interface Deal {
  /** Says which cards these are, not only which hand of the run: two devices can each deal hand 3. */
  id: string;
  /** In open face every card of the hand, in the order they come. The player has seen those up to and with this `turn`. */
  dealt: Card[];
  boards: Spots[];
  /** Open face only, from 0. Cards of earlier turns are on the board for good, or were discarded. */
  turn?: number;
  /** The cards in the hand as they were left. Not there until the deal begins, nor in runs from before it was kept. */
  hand?: { cards: Card[]; sort: 'rank' | 'suit' | null };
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
  dealt: Card[];
  boards: BoardResult[];
  points: number;
  /** The best hand (or round) before this one. null when there was none. */
  bestBefore: number | null;
}
/** When this changes in a way older games would get wrong, raise `version`: they leave such a run alone. */
export interface Run {
  version: 1;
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
}
