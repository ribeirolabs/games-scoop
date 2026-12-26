import { evaluate, HAND_KINDS, type Card } from 'poker-hands';
import { isFoul, isLegalPlacement, rowsFromSpots, SPOT_COUNT, type Rows, type Spots } from './rows.ts';

/**
 * Open face: the cards come a few at a time, and a placed card stays where it is. Rows, fouls, points and bonuses are the
 * same as in the closed game. This file is only about what is dealt when, and what may be placed.
 */
/** `tight`: three players, where the deck has no cards for an extra turn, so the first five all go down. */
export type OpenForm = 'pineapple' | 'tight' | 'standard';
/** Cards that come in one turn, and how many of them are placed. The others are discarded, face down. */
export interface Turn {
  deal: number;
  place: number;
  /** Fewer will do in the first turn, where the deck allows it. The others are discarded too, and an extra turn makes up for them. */
  least: number;
}

const turn = (deal: number, place: number, least = place): Turn => ({ deal, place, least });
/** As many turns as there can be. A hand ends when all 13 spots are full: see `turnsIn`. */
export const OPEN_TURNS: Record<OpenForm, readonly Turn[]> = {
  pineapple: [turn(5, 5, 3), ...Array<Turn>(5).fill(turn(3, 2))],
  tight: [turn(5, 5), ...Array<Turn>(4).fill(turn(3, 2))],
  standard: [turn(5, 5), ...Array<Turn>(8).fill(turn(1, 1))],
};
/** The reward for a strong top row: the next hand in one go. */
export const FANTASYLAND: Record<OpenForm, readonly Turn[]> = { pineapple: [turn(14, 13)], tight: [turn(14, 13)], standard: [turn(13, 13)] };

/** With the extra turn Pineapple takes up to 20 cards a player, and without it 17. Four players fit in one deck only with the standard form's 13. */
export const openForm = (players: number): OpenForm => (players > 3 ? 'standard' : players > 2 ? 'tight' : 'pineapple');
export const turnsOf = (form: OpenForm, fantasy: boolean): readonly Turn[] => (fantasy ? FANTASYLAND : OPEN_TURNS)[form];
/** Cards that turns `from` up to, not including, `to` deal. The first turn is 0. */
export const dealtIn = (turns: readonly Turn[], from = 0, to = turns.length): number => turns.slice(from, to).reduce((n, t) => n + t.deal, 0);

/** The cards that came with a turn, and how many of them go down: `least` at least, `place` at most. The rest is discarded. */
export interface TurnNow { now: readonly Card[]; place: number; least: number }
/**
 * What turn number `turn` asks, with `placed` cards on the board before it. After the first cards it is always the same
 * number, two of three, except when a single spot is left. Then it is one of three.
 */
export function turnNow(plan: readonly Turn[], turn: number, placed: number, now: readonly Card[]): TurnNow {
  const { deal, place, least } = plan[turn]!, most = Math.min(place, deal, SPOT_COUNT - placed);
  return { now, place: most, least: Math.min(least, most) };
}
/** How many turns the hand takes in all, at the start of this one. null while that depends on how many go down in it. */
export function turnsIn(plan: readonly Turn[], turn: number, placed: number): number | null {
  const { place, least } = turnNow(plan, turn, placed, []);
  return least < place ? null : countTurns(plan, turn, placed);
}
function countTurns(plan: readonly Turn[], turn: number, placed: number): number {
  while (placed < SPOT_COUNT && turn < plan.length) placed += turnNow(plan, turn++, placed, []).place;
  return turn;
}
/** The turns of a hand in which nothing is thrown away early, and the cards they take. Every hand takes these. */
export const sureTurns = (plan: readonly Turn[]): number => countTurns(plan, 0, 0);
export const sureCards = (plan: readonly Turn[]): number => dealtIn(plan, 0, sureTurns(plan));
/** How many more cards have to go down before the turn can end. Below zero: too many are down. */
export function toPlace(spots: Spots, { now, place, least }: TurnNow): number {
  const down = now.filter((c) => spots.includes(c)).length;
  return down > place ? place - down : Math.max(0, least - down);
}

/**
 * Whether a board may look like this during a turn, or with `ended` at the end of it. `before` is the board as last
 * confirmed: every card on it stays exactly where it is.
 */
export function isLegalTurn(spots: unknown, before: Spots, turn: TurnNow, ended = false): spots is Spots {
  const old = before.filter((c) => c !== null);
  if (!isLegalPlacement(spots, [...old, ...turn.now]) || !before.every((c, i) => c === null || spots[i] === c)) return false;
  return !ended || toPlace(spots, turn) === 0;
}

/** Where cards go when nobody chooses: the bottom row first, then the middle, then the top. The same as "Fill the rest". */
export const FILL_ORDER = [8, 9, 10, 11, 12, 3, 4, 5, 6, 7, 0, 1, 2] as const;

/**
 * The end of a turn whose clock ran out. What the player placed stays. The rest go to the first free places, in the order
 * they were dealt, as many as may. Someone who had too many down loses the ones dealt last. It looks at no card's worth, so
 * it neither helps nor harms on purpose.
 */
export function finishTurn(spots: Spots, { now, place }: TurnNow): Spots {
  const board = [...spots], down = now.filter((c) => board.includes(c)), rest = now.filter((c) => !down.includes(c));
  for (const extra of down.splice(place)) board[board.indexOf(extra)] = null;
  for (const card of rest.slice(0, place - down.length)) board[FILL_ORDER.find((s) => !board[s])!] = card;
  return board;
}

/**
 * Whether the next hand is played in Fantasyland. To get in: queens or better on top, in a legal hand. To stay in: three of
 * a kind on top, or four of a kind or better at the bottom. The middle never counts: see `design/docs/1-rules.md`.
 */
export function earnsFantasy(rows: Rows, inIt: boolean): boolean {
  if (isFoul(rows)) return false;
  const top = evaluate(rows[0]), bottom = evaluate(rows[2]);
  if (top.kind === 'three-of-a-kind') return true;
  return inIt ? HAND_KINDS.indexOf(bottom.kind) >= HAND_KINDS.indexOf('four-of-a-kind') : top.kind === 'pair' && top.values[0]! >= 12;
}
/** The same for a board, which has to be full. */
export function earnsFantasyFrom(spots: Spots, inIt: boolean): boolean {
  const rows = rowsFromSpots(spots);
  return rows !== null && earnsFantasy(rows, inIt);
}
