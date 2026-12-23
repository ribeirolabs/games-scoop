/** Turns results into the lines on screen. */
import type { SeatIndex, SeatView } from '@scoop/protocol';
import { MIN_PLAYERS } from '@scoop/rules';
import { signed, text } from '../../text/index.ts';
import type { Against, Podium } from './order.ts';

export const nameOf = (s: { seat: SeatIndex; name: string }, you: SeatIndex): string => (s.seat === you ? text.common.you : s.name);

/** What to say about a player beside their name, if anything. */
export function noteFor(s: SeatView, showReady: boolean): string {
  const t = text.standings;
  if (s.away) return s.returning ? t.returning : t.away;
  if (!s.connected) return t.noSignal;
  return showReady && s.ready ? t.ready : '';
}

/** Out of the game and not on the way back. Drawn grey. */
export const isOut = (s: SeatView): boolean => s.away && !s.returning;

/** Too few players for another round. The server stops the clock until someone is back. */
export const isPaused = (seats: readonly SeatView[], deadline: number | null): boolean =>
  deadline === null && seats.filter((s) => !isOut(s)).length < MIN_PLAYERS;

/** "Rows +1, bonus +9". The parts add up to the total. */
export function againstLine({ pair, status, yourStatus }: Against): string {
  const t = text.standings;
  if (!pair) return yourStatus === null || yourStatus === 'sat-out' ? t.youSatOut : t.theySatOut;
  const failed = (s: Against['status']) => s === 'foul' || s === 'out-of-time';
  const parts: string[] = [];
  if (failed(status) && failed(yourStatus)) return t.bothFouled;
  if (failed(status)) parts.push(`${status === 'foul' ? t.theyFouled : t.theyRanOut} ${signed(pair.foul)}`);
  else if (failed(yourStatus)) parts.push(`${yourStatus === 'foul' ? t.youFouled : t.youRanOut} ${signed(pair.foul)}`);
  else parts.push(`${t.rows} ${signed(pair.rowPoints)}`);
  if (pair.scoop) parts.push(`${t.scoop} ${signed(pair.scoop)}`);
  if (pair.bonus) parts.push(`${t.bonus} ${signed(pair.bonus)}`);
  return parts.join(', ');
}

/** Two lines at most: who, and what they did. */
export function winnerTitle(rows: readonly Podium[], you: SeatIndex): [who: string, what: string] {
  const t = text.standings, won = rows.filter((r) => r.place === 1), mine = won.some((r) => r.seat === you);
  if (won.length === 1) return mine ? [t.you, t.youTake] : [won[0]!.name, t.takes];
  if (won.length > 2) return won.length === rows.length ? [t.everyone, t.shares] : [t.three, t.share];
  const names = won.map((r) => nameOf(r, you)).sort((a, b) => Number(b === t.you) - Number(a === t.you));
  return [t.and(names[0]!, names[1]!), t.share];
}
