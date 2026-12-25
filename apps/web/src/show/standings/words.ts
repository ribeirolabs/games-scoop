/** Turns results into the lines on screen. */
import type { Fact, SeatIndex, SeatView } from '@scoop/protocol';
import type { PlayerResult } from '@scoop/rules';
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

/** How the round went for you. */
export function roundTitle(mine: { points: number; status: PlayerResult['status'] } | null): string {
  const t = text.standings;
  if (!mine || mine.status === 'sat-out') return t.satOutTitle;
  return mine.points > 0 ? t.won : mine.points < 0 ? t.lost : t.even;
}

/** Out of the game and not on the way back. Drawn grey. */
export const isOut = (s: SeatView): boolean => s.away && !s.returning;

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

/** Everyone a fact is about, you first. `short` is for when that is too long. */
export function factNames({ seats }: Fact, rows: readonly Podium[], you: SeatIndex): { names: string; short: string } {
  const t = text.standings, who = rows.filter((r) => seats.includes(r.seat)).sort((a, b) => Number(b.seat === you) - Number(a.seat === you) || a.seat - b.seat);
  const names = who.map((r) => nameOf(r, you));
  if (who.length > 2 && who.length === rows.length) return { names: t.everyone, short: t.everyone };
  if (who.length < 2) return { names: names.join(''), short: names.join('') };
  return { names: t.and(names.slice(0, -1).join(', '), names.at(-1)!), short: t.several(who.length) };
}

/** Two lines at most: who, and what they did. */
export function winnerTitle(rows: readonly Podium[], you: SeatIndex): [who: string, what: string] {
  const t = text.standings, won = rows.filter((r) => r.place === 1), mine = won.some((r) => r.seat === you);
  if (won.length === 1) return mine ? [t.you, t.youTake] : [won[0]!.name, t.takes];
  if (won.length > 2) return won.length === rows.length ? [t.everyone, t.shares] : [t.three, t.share];
  const names = won.map((r) => nameOf(r, you)).sort((a, b) => Number(b === t.you) - Number(a === t.you));
  return [t.and(names[0]!, names[1]!), t.share];
}
