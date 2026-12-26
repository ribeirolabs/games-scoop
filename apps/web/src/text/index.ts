import { evaluate, type Card } from 'poker-hands';
import { en, type Text } from './en.ts';

export const text: Text = en;

/** What a finished hand is called, in full. For after the showdown: while arranging, `table/names.ts` has the shorter words. */
export function handName(cards: readonly Card[]): string {
  const { kind, values, royal } = evaluate(cards), t = text.cards, v = values[0]!, many = t.ranks[v]!;
  switch (kind) {
    case 'high-card': return t.high(t.rank[v] ?? String(v));
    case 'pair': return t.pair(many);
    case 'two-pairs': return t.twoPairs;
    case 'three-of-a-kind': return t.three(many);
    case 'straight': return t.straight;
    case 'flush': return t.flush;
    case 'full-house': return t.fullHouse;
    case 'four-of-a-kind': return t.four(many);
    case 'straight-flush': return royal ? t.royalFlush : t.straightFlush;
  }
}

/** +12, −4, 0. With a real minus sign. */
/** As it is, with a real minus. */
export const plain = (n: number): string => (n < 0 ? signed(n) : String(n));
export const signed = (n: number): string => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
