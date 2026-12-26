import type { Card } from 'poker-hands';
import { isOpen, OPEN_CARDS, openPlans, type BoardResult, type Done, type HandStatus, type Mode, type Run } from '@scoop/player';
import type { HandOrder } from '../contracts.ts';
import { CARDS_OPTIONS, dealtIn, drawNew, emptySpots, hasSpecials, isFoul, isLegalTurn, isLegalPlacement, marksFor, placedCount, planAfter, rowBonuses, rowsFromSpots, SLEEVE, SOLO_RUN, SPOT_COUNT, streakPays, sureCards, turnOf, turnsIn, type Cards, type OpenHandNow, type Spots, type Turn, type TurnNow, withMore } from '@scoop/rules';

/**
 * A solo run, with no screen or storage of its own. Everything returns a new run.
 * There is no clock: a hand waits until it is set. The deal is part of the run, so closing the app does not change the cards.
 */
export { isOpen, OPEN_CARDS } from '@scoop/player';
export type { BoardResult, Deal, Done, HandStatus, Mode, Run, Sleeve } from '@scoop/player';
/** What a run is played with, start to end. `cards` is for each board, and 13 of them are placed. */
export interface Game { mode: Mode; cards: Cards }
export interface Records {
  one: { bestHand: number | null; bestRun: number | null };
  two: { bestRound: number | null; lastRun: number | null };
  /** Open face. Only kept with `OPEN_CARDS`. */
  open: { bestHand: number | null; bestRun: number | null };
  /** One hand with special cards. */
  sleeve: { bestHand: number | null; bestRun: number | null };
  /** Open face with special cards. */
  opensleeve: { bestHand: number | null; bestRun: number | null };
}
/** Everything there is to play alone. */
export const GAMES: readonly Game[] = [...CARDS_OPTIONS.flatMap((cards): Game[] => [{ mode: 'one', cards }, { mode: 'two', cards }, { mode: 'sleeve', cards }]), { mode: 'open', cards: OPEN_CARDS }, { mode: 'opensleeve', cards: OPEN_CARDS }];

export const NO_RECORDS: Records = { one: { bestHand: null, bestRun: null }, two: { bestRound: null, lastRun: null }, open: { bestHand: null, bestRun: null }, sleeve: { bestHand: null, bestRun: null }, opensleeve: { bestHand: null, bestRun: null } };
/** The best hand, or round of two, and the best run. No best run is kept for rounds. */
export const bestOf = (mode: Mode, records: Records): { hand: number | null; run: number | null } =>
  mode === 'two' ? { hand: records.two.bestRound, run: null } : { hand: records[mode].bestHand, run: records[mode].bestRun };
/** Open face counts in hands, like one hand, and so does one hand with special cards. */
export const unitOf = (mode: Mode): 'one' | 'two' => (mode === 'two' ? 'two' : 'one');
export const cardsIn = ({ mode, cards }: Game): number => (mode === 'two' ? 2 : 1) * cards;
export const lengthOf = (mode: Mode): number => SOLO_RUN[mode];
/** Open face: after each finished hand, how many in a row were without a foul. Worked out from the hands, so nothing of it is saved. All 0 in the closed games. */
function streaks({ mode, done }: Run): number[] {
  let n = 0;
  return done.map((d) => (n = isOpen(mode) && isClean(d) ? n + 1 : 0));
}
export const streakOf = (run: Run): number => streaks(run).at(-1) ?? 0;
/** What each hand gave the run: its points, and in open face what the streak pays. The hand itself stays worth its own points, also as a record and for XP. */
export const paidOf = (run: Run): number[] => streaks(run).map((n, i) => run.done[i]!.points + streakPays(n));
export const totalOf = (run: Run): number => sum(paidOf(run));
/** Of the hands themselves, without the streak. */
export const averageOf = ({ done }: Run): number => (done.length ? sum(done.map((d) => d.points)) / done.length : 0);
const sum = (all: number[]): number => all.reduce((a, b) => a + b, 0);
const isClean = (d: Done): boolean => d.boards.every((b) => b.status === 'played');
export const cleanHands = (run: Run): number => run.done.filter(isClean).length;
export const isLast = (run: Run): boolean => run.done.length >= lengthOf(run.mode);
/** A first score is not a broken record, and neither is nothing. */
export const beats = (points: number, before: number | null): boolean => before !== null && points > before;

export const newRun = ({ mode, cards }: Game, id: string): Run => ({ version: 1, id, mode, cards, done: [], deal: null, bestRunBefore: null, over: false, ...(hasSpecials(mode) && { version: 2, sleeve: { step: 0, held: [], marks: marksFor(mode, cards), passed: 0, more: false, win: null } }) });

/** Puts new cards on the table. Does nothing while a hand is out or once the run is full, so nobody gets a second deal. */
export function deal(run: Run, shuffled: readonly Card[]): Run {
  const { sleeve } = run;
  if (run.deal || sleeve?.win || isLast(run)) return run;
  const plan = planOf(run), dealt = shuffled.slice(0, plan ? sureCards(plan) : sleeve?.more ? withMore(run.cards) : cardsIn(run));
  return {
    ...run,
    deal: {
      // Two devices can each deal this hand of the same run. The cards tell them apart.
      id: `${run.id}-${run.done.length + 1}-${dealt.slice(0, 4).join('')}`,
      dealt,
      boards: run.mode === 'two' ? [emptySpots(), emptySpots()] : [emptySpots()],
      ...(plan && { turn: 0 }),
    },
    ...(sleeve && { sleeve: { ...sleeve, step: sleeve.step + 1, more: false } }),
  };
}

/** How the cards of the hand on the table come, in open face. In Fantasyland there is one turn. */
export const planOf = (run: Run): readonly Turn[] | null => (isOpen(run.mode) ? openPlans(run.done).at(-1)! : null);
/** Whether the next hand, or the one on the table, is played in Fantasyland. There is none after the last. */
export const inFantasy = (run: Run): boolean => !isLast(run) && planOf(run)?.length === 1;

export interface OpenTurn extends TurnNow {
  /** From 0. */
  turn: number;
  /** null in the first turn, while it is open whether there will be an extra one. */
  turns: number | null;
  last: boolean;
  /** The board as it was when the turn began. */
  before: Spots;
}
/** Where the hand on the table is. null in the closed games. */
export function openTurn(run: Run): OpenTurn | null {
  const plan = planOf(run), at = openHand(run);
  if (!plan || !at) return null;
  const { turn } = at, asks = turnOf(at, plan), before = at.spots.map((c) => (c && asks.now.includes(c) ? null : c)), turns = turnsIn(plan, turn, placedCount(before));
  return { ...asks, turn, turns, last: turn + 1 === turns, before };
}
/** The hand on the table as the rules of the special cards take it. null in the closed games. */
export const openHand = ({ mode, deal: at }: Run): OpenHandNow | null => (isOpen(mode) && at ? { dealt: at.dealt, spots: at.boards[0]!, turn: at.turn ?? 0, moves: at.moves ?? [] } : null);
/**
 * The end of a turn that is not the last: the placed cards stay for good and the next ones come. Those of an extra turn are
 * drawn here, from the cards nobody has seen in this hand. A hand saved before there was such a turn gets them the same way.
 */
export function endTurn(run: Run, dealId: string, spots: Spots, draw: (n: number, seen: readonly Card[]) => Card[] = drawNew): Run {
  const at = run.deal, open = openTurn(run);
  if (!at || at.id !== dealId || !open || open.last || !isLegalTurn(spots, open.before, open, true)) return run;
  const { hand: _, ...deal } = at, missing = dealtIn(planAfter(planOf(run)!, at.moves ?? []), 0, open.turn + 2) - at.dealt.length;
  const dealt = missing > 0 ? [...at.dealt, ...draw(missing, [...at.dealt, ...(at.out ?? [])])] : at.dealt;
  return { ...run, deal: { ...deal, dealt, boards: [spots], turn: open.turn + 1 }, ...(run.sleeve && { sleeve: { ...run.sleeve, step: run.sleeve.step + 1 } }) };
}
/** The player ends a hand of open face that will not work out. A foul, with what was set for good. */
export function giveUp(run: Run, records: Records, dealId: string): { run: Run; records: Records } {
  const open = openTurn(run);
  if (!open || run.deal!.id !== dealId) return { run, records };
  return score(run, records, [{ spots: open.before, status: 'foul', bonuses: [0, 0, 0], points: 0 }]);
}
export const gaveUp = ({ status, spots }: BoardResult): boolean => status === 'foul' && spots.includes(null);

/** Remembers where the cards are. Ignores anything that is not these cards. */
export function arrange(run: Run, dealId: string, boards: Spots[]): Run {
  if (!run.deal || run.deal.id !== dealId || !areLegal(boards, run)) return run;
  return { ...run, deal: { ...run.deal, boards } };
}

/** Remembers the order of the cards still in the hand. */
export const keepHand = (run: Run, dealId: string, hand: HandOrder): Run => (run.deal?.id === dealId ? { ...run, deal: { ...run.deal, hand } } : run);

/** The player set the hand, which ends it. Needs every spot filled. */
export function finish(run: Run, records: Records, boards: Spots[]): { run: Run; records: Records } {
  if (!run.deal || !areLegal(boards, run) || boards.some((b) => placedCount(b) < SPOT_COUNT)) return { run, records };
  return score(run, records, boards.map(scoreBoard));
}
function score(run: Run, records: Records, results: BoardResult[]): { run: Run; records: Records } {
  const at = run.deal!;
  const paid = results.reduce((sum, b) => sum + b.points, 0), points = !at.double ? paid : results[0]!.status === 'foul' ? -SLEEVE.foul : paid * SLEEVE.times;
  const { hand: before, run: bestRun } = bestOf(run.mode, records), extra = { ...(at.out && { out: at.out }), ...(at.double && { double: at.double }), ...(at.again && { again: at.again }), ...(at.moves && { moves: at.moves }) };
  const next: Run = { ...run, deal: null, done: [...run.done, { id: at.id, dealt: at.dealt, boards: results, points, bestBefore: before, ...extra }], ...(run.sleeve && { sleeve: { ...run.sleeve, step: run.sleeve.step + 1 } }) };
  if (isLast(next)) next.bestRunBefore = bestRun;
  return { run: next, records: isPending(next) ? records : count(next, records) };
}
/** The records with the last hand of this run in them. Doing it twice changes nothing. */
export function count(run: Run, records: Records): Records {
  const points = run.done.at(-1)?.points;
  if (points === undefined || run.deal) return records;
  const { hand, run: bestRun } = bestOf(run.mode, records), ended = isLast(run), total = totalOf(run);
  return run.mode === 'two'
    ? { ...records, two: { bestRound: more(hand, points), lastRun: ended ? total : records.two.lastRun } }
    : { ...records, [run.mode]: { bestHand: more(hand, points), bestRun: ended ? more(bestRun, total) : bestRun } };
}
/** The last hand can still be tried again with a card you hold. What it gave only counts once you go on, so that nothing has to be taken back. */
export const isPending = ({ done, deal, over, sleeve }: Run): boolean =>
  !!sleeve && !deal && !over && !sleeve.win && done.length > 0 && sleeve.held.some((card) => card === 'look' || (card === 'doubt' && isFouled(done.at(-1)!)));
export const isFouled = (hand: Done): boolean => hand.boards.every((b) => b.status === 'foul');
/** The hands whose result stands. */
export const settled = (run: Run): Done[] => (isPending(run) ? run.done.slice(0, -1) : run.done);

/** A run that no longer knows of any record from before it. Its cards and points stay. */
export const forgetBests = (run: Run): Run => ({ ...run, bestRunBefore: null, done: run.done.map((d) => ({ ...d, bestBefore: null })) });

/** A full board, whatever is left in the hand. */
function scoreBoard(spots: Spots): BoardResult {
  const rows = rowsFromSpots(spots)!, status: HandStatus = isFoul(rows) ? 'foul' : 'played';
  const bonuses: BoardResult['bonuses'] = status === 'played' ? rowBonuses(rows) : [0, 0, 0];
  return { spots, status, bonuses, points: bonuses[0] + bonuses[1] + bonuses[2] };
}

function areLegal(boards: Spots[], run: Run): boolean {
  const { dealt, boards: now } = run.deal!, open = openTurn(run);
  // A full board can only be the end of the last turn. While arranging one card too many may be down.
  if (open) return boards.length === 1 && isLegalTurn(boards[0], open.before, open, open.last && !boards[0]!.includes(null));
  const placed = boards.flat().filter(Boolean);
  return boards.length === now.length && boards.every((b) => isLegalPlacement(b, dealt)) && new Set(placed).size === placed.length;
}
const more = (a: number | null, b: number): number => Math.max(a ?? 0, b);
