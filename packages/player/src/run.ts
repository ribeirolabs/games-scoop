import type { Card } from 'poker-hands';
import type { Cards, Spots } from '@scoop/rules';

/** The shape of a solo run, as kept on a device and shared between them. What can be done to one is in apps/web/src/solo/run.ts. */
export type Mode = 'one' | 'two';
/** Solo once had a clock. Nothing runs out of time now, but hands that did are still in people's runs. */
export type HandStatus = 'played' | 'foul' | 'out-of-time';

export interface Deal {
  /** Says which cards these are, not only which hand of the run: two devices can each deal hand 3. */
  id: string;
  dealt: Card[];
  boards: Spots[];
  /** The cards in the hand as they were left. Not there until the deal begins, nor in runs from before it was kept. */
  hand?: { cards: Card[]; sort: 'rank' | 'suit' | null };
}
export interface BoardResult {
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
