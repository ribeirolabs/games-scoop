import { evaluate, type Card } from 'poker-hands';
import { ROW_INDEXES, rowOfSpot, type Spots } from '@scoop/rules';
import { text } from '../text/index.ts';

/**
 * What the cards in one row are, as soon as they make something, or null when there is nothing to say. It looks at that row and at nothing else: not
 * at what could be made, what it is worth or how the rows compare. A row without a name is not a warning, so a full
 * row always has one, "High card" if need be.
 */
export function rowName(row: readonly (Card | null)[]): string | null {
  const cards = row.filter((c) => c !== null), full = cards.length === row.length;
  if (!cards.length) return null;
  const { kind, royal } = evaluate(cards);
  if (kind === 'high-card' && !full) return null;
  return royal ? text.cards.royalFlush : text.arrange.made[kind];
}
/** Top, middle and bottom. */
export const boardNames = (spots: Spots): (string | null)[] => ROW_INDEXES.map((row) => rowName(spots.filter((_, spot) => rowOfSpot(spot) === row)));
