import type { Fact, MatchFacts } from '@scoop/protocol';
import type { PlayerResult } from '@scoop/rules';
import type { Seat } from './table.ts';

/** What one seat has done this match. */
export interface Tally { bestRound: number; bonus: number; fouls: number }
export const newTally = (): Tally => ({ bestRound: 0, bonus: 0, fouls: 0 });

export function count(tally: Tally, { points, bonuses, status }: PlayerResult): void {
  tally.bestRound = Math.max(tally.bestRound, points);
  tally.bonus += bonuses[0] + bonuses[1] + bonuses[2];
  if (status === 'foul' || status === 'out-of-time') tally.fouls++;
}

/** null when the match began before tallies were kept: half a match would give wrong answers. */
export function factsOf(seats: readonly Seat[]): MatchFacts | null {
  if (!seats.every((s) => s.tally)) return null;
  const most = (key: keyof Tally): Fact | null => {
    const value = Math.max(0, ...seats.map((s) => s.tally![key]));
    return value ? { seats: seats.filter((s) => s.tally![key] === value).map((s) => s.seat), value } : null;
  };
  return { bestRound: most('bestRound'), mostBonus: most('bonus'), mostFouls: most('fouls') };
}
