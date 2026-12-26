import { suitOf, SUITS, valueOf, type Card } from 'poker-hands';
import { emptySpots, FILL_ORDER, placedCount, rowOfSpot, rowsFromSpots, SPOT_COUNT, type Spots } from '@scoop/rules';

/**
 * Where every card is. Pure: no canvas, no React, and nothing is ever changed in place.
 * A card being dragged stays where it was until it is dropped, so no card can get lost halfway.
 */
export interface Arrangement {
  readonly boards: readonly Spots[];
  /** Cards not on a board, left to right. Once every spot is filled, these are simply not used. */
  readonly hand: readonly Card[];
  /** Open face: placed in an earlier turn. Nothing moves these, and nothing takes their place. */
  readonly fixed?: readonly Card[];
}
export const isFixed = (a: Arrangement, card: Card | null): boolean => !!card && !!a.fixed?.includes(card);
export interface Spot { board: number; spot: number }
export type Sort = 'rank' | 'suit';

/** Anything on the boards that was not dealt, or is there twice, goes back to the hand. The hand keeps the order in `left`, as far as that goes. */
export function arrange(dealt: readonly Card[], boards: readonly Spots[], left: readonly Card[] = [], fixed?: readonly Card[]): Arrangement {
  const free = new Set(dealt);
  const clean = boards.map((b) => emptySpots().map((_, i) => {
    const card = b[i];
    return card && free.delete(card) ? card : null;
  }));
  return { boards: clean, hand: [...new Set([...left, ...dealt])].filter((c) => free.has(c)), ...(fixed && { fixed }) };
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
  if (!valid(a, to) || (!from && home < 0) || cardAt(a, to) === card || isFixed(a, card) || isFixed(a, cardAt(a, to))) return a;
  const other = cardAt(a, to);
  let boards = write(a.boards, to, card);
  if (from) {
    boards = write(boards, from, other);
    return { ...a, boards };
  }
  return { ...a, boards, hand: a.hand.flatMap((c) => (c !== card ? [c] : other ? [other] : [])) };
}

/** In the order they stand: along the rows, then along the hand. Anything not dealt is left out. */
export function inOrder(a: Arrangement, cards: readonly Card[]): Card[] {
  return [...a.boards.flat(), ...a.hand].filter((c): c is Card => c !== null && cards.includes(c));
}

/** Puts cards in the hand, side by side, so that the first ends up at `index`. Also how the hand is reordered. */
export function toHand(a: Arrangement, cards: readonly Card[], index = Infinity): Arrangement {
  const moving = inOrder(a, cards).filter((c) => !isFixed(a, c)), hand = a.hand.filter((c) => !moving.includes(c)), placed = moving.some((c) => !a.hand.includes(c));
  hand.splice(Math.max(0, Math.min(hand.length, index)), 0, ...moving);
  if (!placed && hand.every((c, i) => c === a.hand[i])) return a;
  return { ...a, boards: placed ? a.boards.map((b) => b.map((c) => (c && moving.includes(c) ? null : c))) : a.boards, hand };
}

// ---------- several at once
/** The hand, or a spot, which also stands for its whole row. */
export type Place = Spot | 'hand';
export const whereIs = (a: Arrangement, card: Card): Place | null => spotOf(a, card) ?? (a.hand.includes(card) ? 'hand' : null);
/** Both in the hand, or both in one row. */
export function together(p: Place | null, q: Place | null): boolean {
  if (!p || !q || p === 'hand' || q === 'hand') return p === q;
  return p.board === q.board && rowOfSpot(p.spot) === rowOfSpot(q.spot);
}

/**
 * Which card goes to which spot when these go to the row of `to`. One card goes to exactly that spot. Several take the
 * row's empty spots from the left, then the card at `to`, then the others from the left. What does not fit is not in the list,
 * and neither is a card that was in the row already. A spot whose card stays for good stands for the rest of its row.
 */
export function landing(a: Arrangement, cards: readonly Card[], to: Spot): { card: Card; to: Spot }[] {
  const all = inOrder(a, cards), board = a.boards[to.board];
  if (!board || !valid(a, to)) return [];
  if (all.length === 1 && !isFixed(a, cardAt(a, to))) return cardAt(a, to) === all[0] ? [] : [{ card: all[0]!, to }];
  const row = board.flatMap((_, spot) => (rowOfSpot(spot) === rowOfSpot(to.spot) ? [spot] : [])), going = all.filter((c) => !row.some((s) => board[s] === c));
  const taken = row.filter((s) => board[s] && !all.includes(board[s]) && !isFixed(a, board[s])).sort((s, t) => Number(t === to.spot) - Number(s === to.spot) || s - t);
  const spots = [...row.filter((s) => !board[s]), ...taken].slice(0, going.length).sort((s, t) => s - t);
  return spots.map((spot, i) => ({ card: going[i]!, to: { board: to.board, spot } }));
}
/** Cards that make way go to where the arriving ones came from. */
export const moveTo = (a: Arrangement, cards: readonly Card[], to: Spot): Arrangement => landing(a, cards, to).reduce((b, one) => place(b, one.card, one.to), a);

/**
 * What a tap does. Selected cards are always in one place: the hand, or one row. A tap in that same place adds a card or
 * takes it out. A tap anywhere else says where they go. `at` is null beside everything, `card` is the card that was hit.
 */
export function tap(a: Arrangement, selected: readonly Card[], at: Place | null, card: Card | null): { cards: Arrangement; selected: readonly Card[] } {
  if (isFixed(a, card)) card = null; // as good as a spot
  if (card && selected.includes(card)) return { cards: a, selected: selected.filter((c) => c !== card) };
  const from = selected.length ? whereIs(a, selected[0]!) : at;
  if (card && together(from, at)) return { cards: a, selected: [...selected, card] };
  if (!at || !selected.length || (together(from, at) && (at === 'hand' || selected.length > 1))) return { cards: a, selected: [] };
  if (at === 'hand') return { cards: toHand(a, selected), selected: [] };
  const cards = moveTo(a, selected, at);
  return { cards, selected: selected.filter((c) => !together(whereIs(cards, c), at)) };
}

/** The next spot to fill: on the board you are using, or else on the first other board in `also` with room. */
export function nextFree(a: Arrangement, board: number, also: readonly number[] = []): Spot | null {
  for (const b of [board, ...also]) {
    const spot = FILL_ORDER.find((s) => a.boards[b] && !a.boards[b]![s]);
    if (spot !== undefined) return { board: b, spot };
  }
  return null;
}

/**
 * Every free spot gets a card from the hand, ace down to two, however the hand is sorted. Equal ranks go by suit, as in Sort.
 * The weakest are left out and stay in their order. Nothing on a board moves.
 * Rank is all it looks at: pairs, flushes or good spots would be help.
 */
export function fillRest(a: Arrangement, board: number): Arrangement {
  for (let to = nextFree(a, board, [0, 1]); to && a.hand.length; to = nextFree(a, to.board, [0, 1])) a = place(a, strongestFirst(a.hand)[0]!, to);
  return a;
}

const order: Record<Sort, (a: Card, b: Card) => number> = {
  rank: (a, b) => valueOf(b) - valueOf(a) || SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)),
  suit: (a, b) => SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)) || valueOf(b) - valueOf(a),
};
export const sortHand = (a: Arrangement, by: Sort): Arrangement => ({ ...a, hand: [...a.hand].sort(order[by]) });
/** The order in which `fillRest` places them. */
export const strongestFirst = (hand: readonly Card[]): Card[] => [...hand].sort(order.rank);

/** Everything that can still move goes back to the hand, after the cards already there. */
export const clearBoards = (a: Arrangement): Arrangement => ({
  ...a,
  boards: a.boards.map((b) => b.map((c) => (isFixed(a, c) ? c : null))),
  hand: [...a.hand, ...loose(a)],
});
/** On a board, and not there for good. */
export const loose = (a: Arrangement): Card[] => a.boards.flat().filter((c): c is Card => c !== null && !isFixed(a, c));

/** Every spot of every board holds a card, and no card is there twice. An empty-looking hand is not enough. */
export function isComplete(a: Arrangement): boolean {
  const cards = a.boards.flat();
  return a.boards.every((b) => rowsFromSpots(b) !== null) && new Set(cards).size === a.boards.length * SPOT_COUNT;
}
/** Spots still empty, on all boards. */
export const emptyCount = (a: Arrangement): number => a.boards.reduce((n, b) => n + SPOT_COUNT - placedCount(b), 0);
export const placed = (a: Arrangement, board: number): number => placedCount(a.boards[board]!);
