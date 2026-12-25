import { evaluate, type Card } from 'poker-hands';
import { ROW_INDEXES, rowOfSpot, type Spots } from '@scoop/rules';
import { text } from '../text/index.ts';

/** `made`: as soon as the cards in a row make something. `full`: only once every spot of the row has a card. */
export type When = 'made' | 'full';
/** Igor still has to choose. Then the other way goes. */
export const WHEN: When = 'made';

/**
 * What the cards in one row are, or null when there is nothing to say. It looks at that row and at nothing else: not
 * at what could be made, what it is worth or how the rows compare. A row without a name is not a warning, so a full
 * row always has one, "High card" if need be.
 */
export function rowName(row: readonly (Card | null)[], when: When = WHEN): string | null {
  const cards = row.filter((c) => c !== null), full = cards.length === row.length;
  if (!cards.length || (when === 'full' && !full)) return null;
  const { kind, royal } = evaluate(cards);
  if (kind === 'high-card' && !full) return null;
  return royal ? text.cards.royalFlush : text.arrange.made[kind];
}
/** Top, middle and bottom. */
export const boardNames = (spots: Spots, when?: When): (string | null)[] => ROW_INDEXES.map((row) => rowName(spots.filter((_, spot) => rowOfSpot(spot) === row), when));
