/** What "See the hands" shows, and where each board goes. No canvas, no React. */
import type { Face, SeatIndex, SeatView, Showdown } from '@scoop/protocol';
import type { PlayerResult } from '@scoop/rules';
import type { Card } from 'poker-hands';
import { handName, text } from '../../text/index.ts';
import { nameOf } from './words.ts';

export interface ShownRow { cards: readonly Card[]; hand: string; bonus: number }
export interface ShownHand {
  seat: SeatIndex;
  label: string;
  face: Face | null;
  status: PlayerResult['status'];
  points: number;
  /** "Foul", "Time’s up", "Sat out" or ''. */
  mark: string;
  /** Top, middle, bottom. null when the cards were not all placed: nobody is told what they were. */
  rows: ShownRow[] | null;
}

/** Everyone who was dealt in, you first, then round the table. */
export function shownHands({ seats: dealt, rows, result }: Showdown, seats: readonly SeatView[], you: SeatIndex): ShownHand[] {
  const t = text.showdown, marks = { played: '', foul: t.foul, 'out-of-time': t.late, 'sat-out': t.satOut };
  return dealt
    .map((seat, i): ShownHand => {
      const s = seats.find((x) => x.seat === seat), { status, points, bonuses } = result.players[i]!;
      return {
        seat, status, points, label: s ? nameOf(s, you) : text.standings.away, face: s?.face ?? null, mark: marks[status],
        rows: rows[i]?.map((cards, r) => ({ cards, hand: handName(cards), bonus: bonuses[r]! })) ?? null,
      };
    })
    .sort((a, b) => Number(b.seat === you) - Number(a.seat === you) || a.seat - b.seat);
}

export interface BoardLayout {
  /** Card scale. */
  s: number;
  w: number;
  h: number;
  /** Top left of each board. */
  at: [x: number, y: number][];
}
const EDGE = 12, GAP = 14, PAD = 10;
/** Stage units above the cards: the name, then a line of words before each row. */
export const HEAD = 48, WORDS = 22, ROW_GAP = 5, PITCH = 61;
const FIVE = PITCH * 4 + 58;
const wide = (s: number) => FIVE * s + PAD * 2, high = (s: number) => HEAD + 3 * (86 * s + WORDS + ROW_GAP) + PAD;

/** As many side by side as makes the cards biggest. */
export function boardLayout(W: number, H: number, n: number): BoardLayout {
  let best = { s: 0, cols: 1 };
  for (let cols = 1; cols <= n; cols++) {
    const lines = Math.ceil(n / cols), w = (W - EDGE * 2 - GAP * (cols - 1)) / cols, h = (H - EDGE * 2 - GAP * (lines - 1)) / lines;
    const s = Math.min(1, (w - PAD * 2) / FIVE, (h - high(0)) / (3 * 86));
    if (s > best.s) best = { s, cols };
  }
  const { s, cols } = best, lines = Math.ceil(n / cols), w = wide(s), h = high(s);
  const top = (H - lines * h - (lines - 1) * GAP) / 2;
  return {
    s, w, h,
    at: Array.from({ length: n }, (_, i) => {
      const line = Math.floor(i / cols), here = Math.min(cols, n - line * cols);
      return [(W - here * w - (here - 1) * GAP) / 2 + (i % cols) * (w + GAP), top + line * (h + GAP)];
    }),
  };
}
