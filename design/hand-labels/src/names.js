/** What a row is called while arranging. The hand itself comes from packages/poker: no rules here. */
import { evaluate } from 'poker-hands';
import { handName, text } from '../../../apps/web/src/text/index.ts';
import { now } from './options.js';

const t = text.cards;
const SHORT = { 'high-card': 'High card', pair: 'Pair', 'two-pairs': t.twoPairs, 'three-of-a-kind': 'Three of a kind', straight: t.straight, flush: t.flush, 'full-house': t.fullHouse, 'four-of-a-kind': 'Four of a kind', 'straight-flush': t.straightFlush };

/** `row` is the row's spots, null where there is no card. Gives null when there is nothing to say. Looks at this row and nothing else. */
export function rowLabel(row) {
  const cards = row.filter(Boolean), full = cards.length === row.length;
  if (!cards.length || (now.when === 'full' && !full)) return null;
  const { kind, royal } = evaluate(cards);
  // One card, or a few that make nothing yet, is not a hand. A full row always is.
  if (kind === 'high-card' && (!full || !now.high)) return null;
  return now.words === 'long' ? handName(cards) : royal ? t.royalFlush : SHORT[kind];
}
