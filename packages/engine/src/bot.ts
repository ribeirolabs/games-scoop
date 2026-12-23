import { rowBonus, type RowIndex, type Spots } from '@scoop/rules';
import { evaluate, type Card, type Hand, type HandKind } from 'poker-hands';

/** Roughly how often a hand of this kind wins its row against one other player. */
const CHANCE: Record<RowIndex, Partial<Record<HandKind, number>>> = {
  0: { 'high-card': 0.2, pair: 0.6, 'three-of-a-kind': 1 },
  1: { 'high-card': 0.05, pair: 0.25, 'two-pairs': 0.5, 'three-of-a-kind': 0.65, straight: 0.75, flush: 0.85, 'full-house': 0.95 },
  2: { 'high-card': 0, pair: 0.05, 'two-pairs': 0.2, 'three-of-a-kind': 0.35, straight: 0.5, flush: 0.7, 'full-house': 0.85, 'four-of-a-kind': 0.95 },
};

/**
 * A simple computer player. Looks at every way to split 13 cards into 3, 5 and 5,
 * skips the fouls and keeps the best mix of row strength and bonuses. There is always a legal one.
 */
export function arrangeForBot(dealt: readonly Card[], bonuses: boolean): Spots {
  const pick = (mask: number) => dealt.filter((_, i) => mask & (1 << i));
  /** Strength of each set of cards, and what it is worth in each row. By mask. */
  const score = new Float64Array(ALL + 1), worth = [0, 1, 2].map(() => new Float64Array(ALL + 1));
  const rate = (mask: number, rows: RowIndex[]) => {
    const cards = pick(mask), hand = evaluate(cards);
    score[mask] = hand.score;
    for (const row of rows) worth[row]![mask] = chance(hand, row) * 2 + (bonuses && hand.kind !== 'high-card' ? rowBonus(cards, row) : 0);
  };
  for (const mask of THREES) rate(mask, [0]);
  for (const mask of FIVES) rate(mask, [1, 2]);

  let best = { worth: -Infinity, top: 0, middle: 0, bottom: 0 };
  for (const top of THREES) {
    for (const middle of FIVES) {
      if (top & middle || score[top]! > score[middle]!) continue;
      const bottom = ALL & ~(top | middle);
      const total = worth[0]![top]! + worth[1]![middle]! + worth[2]![bottom]!;
      if (score[middle]! <= score[bottom]! && total > best.worth) best = { worth: total, top, middle, bottom };
    }
  }
  return [best.top, best.middle, best.bottom].flatMap(pick);
}

const ALL = (1 << 13) - 1;
const bits = (n: number): number => (n ? 1 + bits(n & (n - 1)) : 0);
/** Every way to take 3, or 5, of 13 cards, one bit per card. */
const [THREES, FIVES] = [3, 5].map((size) => Array.from({ length: ALL + 1 }, (_, m) => m).filter((m) => bits(m) === size)) as [number[], number[]];
/** Higher cards of the same kind win a little more often. */
const chance = (hand: Hand, row: RowIndex): number => (CHANCE[row][hand.kind] ?? 1) + (hand.values[0]! / 14) * 0.15 + ((hand.values[1] ?? 0) / 14) * 0.02;
