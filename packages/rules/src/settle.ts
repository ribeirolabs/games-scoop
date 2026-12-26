import { evaluate } from 'poker-hands';
import { rowBonuses } from './bonus.ts';
import { POINTS } from './config.ts';
import { isFoul, type Rows } from './rows.ts';

/** What a player brings to the showdown. */
export type Entry =
  | { status: 'played'; rows: Rows }
  /** Connected, but the clock ended with cards in hand. Counts as a foul. */
  | { status: 'out-of-time' }
  /** Open face: ended their hand themselves. A foul, with no rows to show for it. */
  | { status: 'gave-up' }
  /** Lost signal with cards missing. No points either way. */
  | { status: 'sat-out' };

/** How one player did against one other. Every number is from the first player's side. */
export interface PairResult {
  /** 1 won, 0 tied, -1 lost. All 0 when the rows were not compared. */
  rows: [number, number, number];
  scoop: number;
  foul: number;
  bonus: number;
  total: number;
}

export interface PlayerResult {
  status: 'played' | 'foul' | 'out-of-time' | 'sat-out';
  /** Bonus for each row. All 0 after a foul, or when bonuses are off. */
  bonuses: [number, number, number];
  points: number;
}

export interface RoundResult {
  players: PlayerResult[];
  /** pairs[i][j] is i against j. null against yourself or anyone who sat out. */
  pairs: (PairResult | null)[][];
}

/** Score a round. Points always add up to 0. */
export function settle(entries: readonly Entry[], { bonuses = true }: { bonuses?: boolean } = {}): RoundResult {
  const sides = entries.map((entry) => {
    const status: PlayerResult['status'] = entry.status === 'gave-up' || (entry.status === 'played' && isFoul(entry.rows)) ? 'foul' : entry.status;
    const clean = entry.status === 'played' && status === 'played';
    return {
      status,
      rowBonuses: (clean && bonuses ? rowBonuses(entry.rows) : [0, 0, 0]) as [number, number, number],
      scores: clean ? entry.rows.map((r) => evaluate(r).score) : null,
    };
  });

  const pairs = sides.map((a, i) =>
    sides.map((b, j): PairResult | null => {
      if (i === j || a.status === 'sat-out' || b.status === 'sat-out') return null;
      const pair: PairResult = { rows: [0, 0, 0], scoop: 0, foul: 0, bonus: sum(a.rowBonuses) - sum(b.rowBonuses), total: 0 };
      if (a.scores && b.scores) {
        const other = b.scores;
        pair.rows = a.scores.map((s, k) => Math.sign(s - other[k]!)) as PairResult['rows'];
        if (pair.rows.every((r) => r === 1)) pair.scoop = POINTS.scoop;
        if (pair.rows.every((r) => r === -1)) pair.scoop = -POINTS.scoop;
      } else if (a.scores) pair.foul = POINTS.foul;
      else if (b.scores) pair.foul = -POINTS.foul;
      pair.total = sum(pair.rows) * POINTS.row + pair.scoop + pair.foul + pair.bonus;
      return pair;
    }),
  );

  return {
    pairs,
    players: sides.map((s, i) => ({ status: s.status, bonuses: s.rowBonuses, points: sum(pairs[i]!.map((p) => p?.total ?? 0)) })),
  };
}

const sum = (ns: readonly number[]): number => ns.reduce((a, b) => a + b, 0);
