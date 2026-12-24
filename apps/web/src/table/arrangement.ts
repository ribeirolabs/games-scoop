import { suitOf, SUITS, valueOf, type Card } from 'poker-hands';
import { emptySpots, placedCount, rowsFromSpots, SPOT_COUNT, type Spots } from '@scoop/rules';

/**
 * Where every card is. Pure: no canvas, no React, and nothing is ever changed in place.
 * A card being dragged stays where it was until it is dropped, so no card can get lost halfway.
 */
export interface Arrangement {
  readonly boards: readonly Spots[];
  /** Cards not on a board, left to right. Once every spot is filled, these are simply not used. */
  readonly hand: readonly Card[];
}
export interface Spot { board: number; spot: number }
export type Sort = 'rank' | 'suit';

/** A tap fills the bottom row first, then the middle, then the top. */
export const FILL_ORDER = [8, 9, 10, 11, 12, 3, 4, 5, 6, 7, 0, 1, 2] as const;

/** Anything on the boards that was not dealt, or is there twice, goes back to the hand. The hand keeps the order in `left`, as far as that goes. */
export function arrange(dealt: readonly Card[], boards: readonly Spots[], left: readonly Card[] = []): Arrangement {
  const free = new Set(dealt);
  const clean = boards.map((b) => emptySpots().map((_, i) => {
    const card = b[i];
    return card && free.delete(card) ? card : null;
  }));
  return { boards: clean, hand: [...new Set([...left, ...dealt])].filter((c) => free.has(c)) };
}

export function spotOf(a: Arrangement, card: Card): Spot | null {
  for (let board = 0; board < a.boards.length; board++) {
    const spot = a.boards[board]!.indexOf(card);
    if (spot >= 0) return { board, spot };
  }
  return null;
}
export const cardAt = (a: Arrangement, at: Spot): Card | null => a.boards[at.board]?.[at.spot] ?? null;
const valid = (a: Arrangement, at: Spot): boolean => at.board in a.boards && Number.isInteger(at.spot) && at.spot >= 0 && at.spot < SPOT_COUNT;

const write = (boards: readonly Spots[], at: Spot, card: Card | null): Spots[] =>
  boards.map((b, i) => (i === at.board ? b.map((c, s) => (s === at.spot ? card : c)) : b));

/** Puts a card in a spot. A card already there takes the place this one came from. */
export function place(a: Arrangement, card: Card, to: Spot): Arrangement {
  const from = spotOf(a, card), home = a.hand.indexOf(card);
  if (!valid(a, to) || (!from && home < 0) || cardAt(a, to) === card) return a;
  const other = cardAt(a, to);
  let boards = write(a.boards, to, card);
  if (from) {
    boards = write(boards, from, other);
    return { boards, hand: a.hand };
  }
  return { boards, hand: a.hand.flatMap((c) => (c !== card ? [c] : other ? [other] : [])) };
}

/** Puts a card in the hand so that it ends up at `index`. Also how the hand is reordered. */
export function toHand(a: Arrangement, card: Card, index = Infinity): Arrangement {
  const from = spotOf(a, card), home = a.hand.indexOf(card);
  if ((!from && home < 0) || (home >= 0 && home === index)) return a;
  const hand = a.hand.filter((c) => c !== card);
  hand.splice(Math.max(0, Math.min(hand.length, index)), 0, card);
  return { boards: from ? write(a.boards, from, null) : a.boards, hand };
}

/** The spot a tap goes to: on the board you are using, or else on the first other board in `also` with room. */
export function nextFree(a: Arrangement, board: number, also: readonly number[] = []): Spot | null {
  for (const b of [board, ...also]) {
    const spot = FILL_ORDER.find((s) => a.boards[b] && !a.boards[b]![s]);
    if (spot !== undefined) return { board: b, spot };
  }
  return null;
}

/**
 * Every free spot gets a card from the hand, as if you tapped the hand from left to right. Nothing on a board moves.
 * It never looks at what the cards are: choosing good spots would be help.
 */
export function fillRest(a: Arrangement, board: number): Arrangement {
  for (let to = nextFree(a, board, [0, 1]); to && a.hand.length; to = nextFree(a, to.board, [0, 1])) a = place(a, a.hand[0]!, to);
  return a;
}

const order: Record<Sort, (a: Card, b: Card) => number> = {
  rank: (a, b) => valueOf(b) - valueOf(a) || SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)),
  suit: (a, b) => SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)) || valueOf(b) - valueOf(a),
};
export const sortHand = (a: Arrangement, by: Sort): Arrangement => ({ boards: a.boards, hand: [...a.hand].sort(order[by]) });

/** Everything back to the hand, after the cards already there. */
export const clearBoards = (a: Arrangement): Arrangement => ({
  boards: a.boards.map(emptySpots),
  hand: [...a.hand, ...a.boards.flatMap((b) => b.filter((c) => c !== null))],
});

/** Every spot of every board holds a card, and no card is there twice. An empty-looking hand is not enough. */
export function isComplete(a: Arrangement): boolean {
  const cards = a.boards.flat();
  return a.boards.every((b) => rowsFromSpots(b) !== null) && new Set(cards).size === a.boards.length * SPOT_COUNT;
}
/** Spots still empty, on all boards. */
export const emptyCount = (a: Arrangement): number => a.boards.reduce((n, b) => n + SPOT_COUNT - placedCount(b), 0);
export const placed = (a: Arrangement, board: number): number => placedCount(a.boards[board]!);
