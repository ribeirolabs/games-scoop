import type { Card } from 'poker-hands';
import type { HandOrder } from '../contracts.ts';
import { emptySpots, isFoul, isLegalPlacement, placedCount, rowBonuses, rowsFromSpots, SOLO_RUN, SPOT_COUNT, type Cards, type Spots } from '@scoop/rules';

/**
 * A solo run, with no screen or storage of its own. Everything returns a new run.
 * There is no clock: a hand waits until it is set. The deal is part of the run, so closing the app does not change the cards.
 */
export type Mode = 'one' | 'two';
/** What a run is played with, start to end. `cards` is for each board, and 13 of them are placed. */
export interface Game { mode: Mode; cards: Cards }
/** Solo once had a clock. Nothing runs out of time now, but hands that did are still in people's runs. */
export type HandStatus = 'played' | 'foul' | 'out-of-time';

export interface Deal {
  id: string;
  dealt: Card[];
  boards: Spots[];
  /** The cards in the hand as they were left. Not there until the deal begins, nor in runs from before it was kept. */
  hand?: HandOrder;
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
export interface Records {
  one: { bestHand: number | null; bestRun: number | null };
  two: { bestRound: number | null; lastRun: number | null };
}

export const NO_RECORDS: Records = { one: { bestHand: null, bestRun: null }, two: { bestRound: null, lastRun: null } };
export const cardsIn = ({ mode, cards }: Game): number => (mode === 'one' ? 1 : 2) * cards;
export const lengthOf = (mode: Mode): number => SOLO_RUN[mode];
export const totalOf = (run: Run): number => run.done.reduce((sum, d) => sum + d.points, 0);
export const averageOf = (run: Run): number => (run.done.length ? totalOf(run) / run.done.length : 0);
export const cleanHands = (run: Run): number => run.done.filter((d) => d.boards.every((b) => b.status === 'played')).length;
export const isLast = (run: Run): boolean => run.done.length >= lengthOf(run.mode);
/** A first score is not a broken record, and neither is nothing. */
export const beats = (points: number, before: number | null): boolean => before !== null && points > before;

export const newRun = ({ mode, cards }: Game, id: string): Run => ({ version: 1, id, mode, cards, done: [], deal: null, bestRunBefore: null, over: false });

/** Puts new cards on the table. Does nothing while a hand is out or once the run is full, so nobody gets a second deal. */
export function deal(run: Run, shuffled: readonly Card[]): Run {
  if (run.deal || isLast(run)) return run;
  return {
    ...run,
    deal: {
      id: `${run.id}-${run.done.length + 1}`,
      dealt: shuffled.slice(0, cardsIn(run)),
      boards: run.mode === 'one' ? [emptySpots()] : [emptySpots(), emptySpots()],
    },
  };
}

/** Remembers where the cards are. Ignores anything that is not these cards. */
export function arrange(run: Run, dealId: string, boards: Spots[]): Run {
  if (!run.deal || run.deal.id !== dealId || !areLegal(boards, run.deal)) return run;
  return { ...run, deal: { ...run.deal, boards } };
}

/** Remembers the order of the cards still in the hand. */
export const keepHand = (run: Run, dealId: string, hand: HandOrder): Run => (run.deal?.id === dealId ? { ...run, deal: { ...run.deal, hand } } : run);

/** The player set the hand, which ends it. Needs every spot filled. */
export function finish(run: Run, records: Records, boards: Spots[]): { run: Run; records: Records } {
  const at = run.deal;
  if (!at || !areLegal(boards, at) || boards.some((b) => placedCount(b) < SPOT_COUNT)) return { run, records };

  const results = boards.map(scoreBoard);
  const points = results.reduce((sum, b) => sum + b.points, 0);
  const before = run.mode === 'one' ? records.one.bestHand : records.two.bestRound;
  const next: Run = { ...run, deal: null, done: [...run.done, { id: at.id, dealt: at.dealt, boards: results, points, bestBefore: before }] };
  const ended = isLast(next), total = totalOf(next);
  if (ended) next.bestRunBefore = run.mode === 'one' ? records.one.bestRun : null;
  return {
    run: next,
    records:
      run.mode === 'one'
        ? { ...records, one: { bestHand: more(before, points), bestRun: ended ? more(records.one.bestRun, total) : records.one.bestRun } }
        : { ...records, two: { bestRound: more(before, points), lastRun: ended ? total : records.two.lastRun } },
  };
}

/** A run that no longer knows of any record from before it. Its cards and points stay. */
export const forgetBests = (run: Run): Run => ({ ...run, bestRunBefore: null, done: run.done.map((d) => ({ ...d, bestBefore: null })) });

/** A full board, whatever is left in the hand. */
function scoreBoard(spots: Spots): BoardResult {
  const rows = rowsFromSpots(spots)!, status: HandStatus = isFoul(rows) ? 'foul' : 'played';
  const bonuses: BoardResult['bonuses'] = status === 'played' ? rowBonuses(rows) : [0, 0, 0];
  return { spots, status, bonuses, points: bonuses[0] + bonuses[1] + bonuses[2] };
}

function areLegal(boards: Spots[], { dealt, boards: now }: Deal): boolean {
  const placed = boards.flat().filter(Boolean);
  return boards.length === now.length && boards.every((b) => isLegalPlacement(b, dealt)) && new Set(placed).size === placed.length;
}
const more = (a: number | null, b: number): number => Math.max(a ?? 0, b);
