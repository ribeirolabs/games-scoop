import { evaluate, type Card, type HandKind } from 'poker-hands';
import type { RowIndex, Rows } from './rows.ts';

/** Change bonus values here and nowhere else. */
export const BONUSES = {
  /** Top row, by card value. 14 is the ace. */
  topPair: { 6: 1, 7: 2, 8: 3, 9: 4, 10: 5, 11: 6, 12: 7, 13: 8, 14: 9 } as Record<number, number>,
  topThree: { 2: 10, 3: 11, 4: 12, 5: 13, 6: 14, 7: 15, 8: 16, 9: 17, 10: 18, 11: 19, 12: 20, 13: 21, 14: 22 } as Record<number, number>,
  middle: {
    'three-of-a-kind': 2,
    straight: 4,
    flush: 8,
    'full-house': 12,
    'four-of-a-kind': 20,
    'straight-flush': 30,
  } as Partial<Record<HandKind, number>>,
  bottom: { straight: 2, flush: 4, 'full-house': 6, 'four-of-a-kind': 10, 'straight-flush': 15 } as Partial<Record<HandKind, number>>,
  royal: { middle: 50, bottom: 25 },
};

/** Extra points for one row, whoever wins it. */
export function rowBonus(cards: readonly Card[], row: RowIndex): number {
  const hand = evaluate(cards);
  if (row === 0) {
    const table = hand.kind === 'pair' ? BONUSES.topPair : hand.kind === 'three-of-a-kind' ? BONUSES.topThree : {};
    return table[hand.values[0]!] ?? 0;
  }
  const place = row === 1 ? 'middle' : 'bottom';
  return hand.royal ? BONUSES.royal[place] : (BONUSES[place][hand.kind] ?? 0);
}

export const rowBonuses = (rows: Rows): [number, number, number] => [rowBonus(rows[0], 0), rowBonus(rows[1], 1), rowBonus(rows[2], 2)];
