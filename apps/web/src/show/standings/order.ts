/** Who stands where, who passes whom and who wears the crown. No canvas, no React. */
import type { Face, SeatIndex, SeatView, Showdown } from '@scoop/protocol';
import type { PairResult, PlayerResult } from '@scoop/rules';

export interface Standing {
  seat: SeatIndex;
  name: string;
  face: Face;
  /** Match points before the round. */
  was: number;
  /** What the round gave. null for someone who was not dealt in. */
  add: number | null;
  /** The server's number. What the screen always ends on. */
  total: number;
  status: PlayerResult['status'] | null;
}

/** Everyone at the table in the order the round began. Level players keep seat order. */
export function standings(showdown: Showdown, seats: readonly SeatView[]): Standing[] {
  return seats
    .map((s): Standing => {
      const i = showdown.seats.indexOf(s.seat), played = showdown.result.players[i];
      return {
        seat: s.seat, name: s.name, face: s.face, total: s.total,
        was: showdown.before[i] ?? s.total, add: played?.points ?? null, status: played?.status ?? null,
      };
    })
    .sort((a, b) => b.was - a.was || a.seat - b.seat);
}

/**
 * The swaps that sort `values`, highest first, one place at a time from the bottom up. Each number is the place
 * being taken: 0 means second passes first. Drawing level is not a pass, so whoever was ahead stays above.
 */
export function passes(values: readonly number[]): number[] {
  const now = [...values], out: number[] = [];
  for (let again = true; again;) {
    again = false;
    for (let i = now.length - 1; i > 0; i--) if (now[i]! > now[i - 1]!) {
      [now[i - 1], now[i]] = [now[i]!, now[i - 1]!];
      out.push(i - 1);
      again = true;
    }
  }
  return out;
}

export function applyPass<T>(order: T[], at: number): { up: T; down: T } {
  const up = order[at + 1]!, down = order[at]!;
  order[at] = up;
  order[at + 1] = down;
  return { up, down };
}

/** The number beside each row, given values from the top down. Neighbours with the same points share it: 1, 1, 3. */
export function places(values: readonly number[]): number[] {
  const out: number[] = [];
  values.forEach((v, i) => out.push(i > 0 && v === values[i - 1] ? out[i - 1]! : i + 1));
  return out;
}

export const allLevel = (values: readonly number[]): boolean => values.every((v) => v === values[0]);

/** Everyone sharing the top, or nobody while the whole table is level. */
export function leaders(rows: readonly { seat: SeatIndex; points: number }[]): SeatIndex[] {
  if (allLevel(rows.map((r) => r.points))) return [];
  const top = Math.max(...rows.map((r) => r.points));
  return rows.filter((r) => r.points === top).map((r) => r.seat);
}

export interface CrownMoves {
  /** From one head to another. */
  hop: [from: SeatIndex, to: SeatIndex][];
  /** A new one, from above. */
  drop: SeatIndex[];
  /** Taken away. */
  lift: SeatIndex[];
}
export function crownMoves(before: readonly SeatIndex[], after: readonly SeatIndex[]): CrownMoves {
  const lost = before.filter((s) => !after.includes(s)), won = after.filter((s) => !before.includes(s));
  const n = Math.min(lost.length, won.length);
  return { hop: lost.slice(0, n).map((from, i) => [from, won[i]!]), drop: won.slice(n), lift: lost.slice(n) };
}

export interface Podium {
  seat: SeatIndex;
  name: string;
  face: Face;
  total: number;
  place: number;
}
/** Best first. Level players share a place and keep seat order. */
export function podium(seats: readonly SeatView[]): Podium[] {
  const sorted = [...seats].sort((a, b) => b.total - a.total || a.seat - b.seat), place = places(sorted.map((s) => s.total));
  return sorted.map(({ seat, name, face, total }, i) => ({ seat, name, face, total, place: place[i]! }));
}
/** Who steps up together: last place first, the winners at the end. */
export function reveals<T extends { place: number }>(rows: readonly T[]): T[][] {
  return [...new Set(rows.map((r) => r.place))].reverse().map((p) => rows.filter((r) => r.place === p));
}

export interface Against {
  seat: SeatIndex;
  /** null when one of you sat out: nothing was scored. */
  pair: (PairResult & { rowPoints: number }) | null;
  /** How the other player's round went. null if they were not dealt in. */
  status: PlayerResult['status'] | null;
  yourStatus: PlayerResult['status'] | null;
  total: number;
}
/** You against each other player in the round, best result first. All from your side. */
export function againstYou(showdown: Showdown, you: SeatIndex, order: readonly SeatIndex[]): Against[] {
  const { players, pairs } = showdown.result, me = showdown.seats.indexOf(you);
  return order
    .filter((seat) => seat !== you)
    .map((seat): Against => {
      const i = showdown.seats.indexOf(seat), pair = pairs[me]?.[i] ?? null;
      return {
        seat,
        // Whatever is left after the other parts, so the line always adds up to the server's total.
        pair: pair && { ...pair, rowPoints: pair.total - pair.scoop - pair.foul - pair.bonus },
        status: players[i]?.status ?? null,
        yourStatus: players[me]?.status ?? null,
        total: pair?.total ?? 0,
      };
    })
    .sort((a, b) => b.total - a.total || a.seat - b.seat);
}
