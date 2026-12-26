import { evaluate, HAND_KINDS, type Card } from 'poker-hands';
import { isFoul, isLegalPlacement, placedCount, rowsFromSpots, type Rows, type Spots } from './rows.ts';

/**
 * Open face: the cards come a few at a time, and a placed card stays where it is. Rows, fouls, points and bonuses are the
 * same as in the closed game. This file is only about what is dealt when, and what may be placed.
 */
export type OpenForm = 'pineapple' | 'standard';
/** Cards that come in one turn, and how many of them are placed. The others are discarded, face down. */
export interface Turn { deal: number; place: number }

const turn = (deal: number, place: number): Turn => ({ deal, place });
export const OPEN_TURNS: Record<OpenForm, readonly Turn[]> = {
  pineapple: [turn(5, 5), ...Array<Turn>(4).fill(turn(3, 2))],
  standard: [turn(5, 5), ...Array<Turn>(8).fill(turn(1, 1))],
};
/** The reward for a strong top row: the next hand in one go. */
export const FANTASYLAND: Record<OpenForm, readonly Turn[]> = { pineapple: [turn(14, 13)], standard: [turn(13, 13)] };

/** Pineapple takes 17 cards a player, so four players do not fit in one deck. They play the standard form, with 13. */
export const openForm = (players: number): OpenForm => (players > 3 ? 'standard' : 'pineapple');
export const turnsOf = (form: OpenForm, fantasy: boolean): readonly Turn[] => (fantasy ? FANTASYLAND : OPEN_TURNS)[form];
/** Cards that turns `from` up to, not including, `to` deal. The first turn is 0. */
export const dealtIn = (turns: readonly Turn[], from = 0, to = turns.length): number => turns.slice(from, to).reduce((n, t) => n + t.deal, 0);

/**
 * Whether a board may look like this during a turn. `before` is the board as last confirmed: every card on it stays exactly
 * where it is. `dealt` are the cards of this turn. With `place` it has to be the end of the turn: that many of them are down.
 */
export function isLegalTurn(spots: unknown, before: Spots, dealt: readonly Card[], place?: number): spots is Spots {
  const old = before.filter((c) => c !== null);
  if (!isLegalPlacement(spots, [...old, ...dealt]) || !before.every((c, i) => c === null || spots[i] === c)) return false;
  return place === undefined || placedCount(spots) - old.length === place;
}

/** Where cards go when nobody chooses: the bottom row first, then the middle, then the top. The same as "Fill the rest". */
export const FILL_ORDER = [8, 9, 10, 11, 12, 3, 4, 5, 6, 7, 0, 1, 2] as const;

/**
 * The end of a turn whose clock ran out. What the player placed stays. The rest go to the first free places, in the order
 * they were dealt, until enough are down. Someone who had too many down loses the ones dealt last. It looks at no card's
 * worth, so it neither helps nor harms on purpose.
 */
export function finishTurn(spots: Spots, before: Spots, dealt: readonly Card[], place: number): Spots {
  const board = [...spots], down = dealt.filter((c) => board.includes(c)), rest = dealt.filter((c) => !down.includes(c));
  for (const extra of down.splice(place)) board[board.indexOf(extra)] = null;
  for (let n = down.length; n < place; n++) board[FILL_ORDER.find((s) => !board[s] && !before[s])!] = rest.shift()!;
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
