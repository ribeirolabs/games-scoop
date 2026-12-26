/** What goes into a shared picture, from the result as it is on the page. No canvas, no React. Nobody else at the table is in it. */
import type { Card } from 'poker-hands';
import type { SeatIndex, Showdown } from '@scoop/protocol';
import { rowsFromSpots, type RowIndex } from '@scoop/rules';
import { roundTitle } from '../show/standings/words.ts';
import { beats, unitOf, type Mode } from '../solo/run.ts';
import type { Done } from '../solo/run.ts';
import { handName, plain, signed, text } from '../text/index.ts';

export interface SharedRow {
  /** null for a spot that was never filled. */
  cards: readonly (Card | null)[];
  hand: string;
  /** "+12", "+12 each", or '' when it pays nothing. */
  bonus: string;
}
export interface SharedBoard {
  rows: SharedRow[];
  points: string;
  /** "Foul" or "Time’s up". Its cards are grey. */
  mark: string | null;
}
export interface Shared {
  /** Beside the points: "A new best hand", "Round won", "Foul", or just "points". */
  label: string;
  points: string;
  boards: SharedBoard[];
}

const t = text.solo;

/** A hand played alone, or a round of two. */
export function sharedHand(mode: Mode, { boards, points, bestBefore, double }: Done): Shared {
  const marks = boards.map((b) => (b.status === 'foul' ? t.foul : b.status === 'out-of-time' ? t.timeUp : null));
  const label = beats(points, bestBefore) ? t.newBest[unitOf(mode)] : marks.includes(null) ? text.share.unit(points) : marks.includes(t.timeUp) ? t.timeUp : t.foul;
  return {
    // Otherwise the rows would not add up.
    label: double && points > 0 ? text.share.doubled(label) : label, points: plain(points),
    boards: boards.map((b, i) => ({
      mark: marks[i]!, points: String(b.points),
      rows: ([0, 1, 2] as const).map((r) => {
        const full = rowsFromSpots(b.spots)?.[r];
        return { cards: full ?? b.spots.slice(...ROW[r]), hand: full ? handName(full) : '', bonus: b.bonuses[r] ? signed(b.bonuses[r]) : '' };
      }),
    })),
  };
}
const ROW: Record<RowIndex, [number, number]> = { 0: [0, 3], 1: [3, 8], 2: [8, 13] };

/** Your round with friends. null when you had no whole hand to show: you sat out, or the clock ended first. */
export function sharedRound({ seats, rows, result }: Showdown, you: SeatIndex): Shared | null {
  const i = seats.indexOf(you), mine = result.players[i], hand = rows[i];
  if (!mine || !hand || mine.status === 'sat-out') return null;
  const { status, points, bonuses } = mine, s = text.showdown;
  const mark = status === 'foul' ? s.foul : status === 'out-of-time' ? s.late : null, each = result.pairs[i]!.filter(Boolean).length > 1;
  return {
    label: mark ?? roundTitle(mine), points: signed(points),
    boards: [{
      mark, points: signed(points),
      rows: hand.map((cards, r) => ({ cards, hand: handName(cards), bonus: bonuses[r] ? text.share.bonus(signed(bonuses[r]!), each) : '' })),
    }],
  };
}
