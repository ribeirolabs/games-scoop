import { evaluate, type Card } from 'poker-hands';

/** 0 top, 1 middle, 2 bottom. */
export type RowIndex = 0 | 1 | 2;
export const ROW_INDEXES = [0, 1, 2] as const;
export const ROW_SIZES = [3, 5, 5] as const;
/** Top 3, middle 5, bottom 5. */
export type Rows = [top: Card[], middle: Card[], bottom: Card[]];

/** The 13 places on a board: 0 to 2 top, 3 to 7 middle, 8 to 12 bottom. null is an empty spot. */
export type Spots = (Card | null)[];
export const SPOT_COUNT = 13;
export const emptySpots = (): Spots => Array<Card | null>(SPOT_COUNT).fill(null);
export const rowOfSpot = (spot: number): RowIndex => (spot < 3 ? 0 : spot < 8 ? 1 : 2);
export const placedCount = (spots: Spots): number => spots.filter(Boolean).length;

/** The rows of a full board, or null while any spot is empty. */
export function rowsFromSpots(spots: Spots): Rows | null {
  if (spots.length !== SPOT_COUNT || spots.some((c) => !c)) return null;
  const all = spots as Card[];
  return [all.slice(0, 3), all.slice(3, 8), all.slice(8, 13)];
}

/** True when the board holds only dealt cards, each at most once. Empty spots are fine. */
export function isLegalPlacement(spots: unknown, dealt: readonly Card[]): spots is Spots {
  if (!Array.isArray(spots) || spots.length !== SPOT_COUNT) return false;
  const cards: unknown[] = [...spots].filter((c) => c !== null);
  return new Set(cards).size === cards.length && cards.every((c) => (dealt as readonly unknown[]).includes(c));
}

/** Each row must be at least as strong as the one above. Equal is legal. */
export function isFoul([top, middle, bottom]: Rows): boolean {
  const m = evaluate(middle).score;
  return evaluate(top).score > m || m > evaluate(bottom).score;
}
