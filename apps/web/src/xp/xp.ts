import type { TableView } from '@scoop/protocol';
import { SPOT_COUNT } from '@scoop/rules';
import type { Back, RoomId } from '../settings.ts';
import type { Done } from '../solo/run.ts';

/**
 * Experience: what it is given for, what the levels cost, and what they open. No screen or storage here.
 * It only ever changes how things look. Change the numbers here and nowhere else.
 */
export const XP = {
  /** Every hand with all 13 cards placed, whatever came of it. */
  hand: 10,
  /** More when it is not a foul. */
  clean: 5,
  /** How much of the points won. Rounded up. Points lost take nothing away. */
  points: 0.5,
  /** Winning a match, or sharing first place. */
  match: 50,
} as const;
/** From level 1 to 2, and how much more each level after that takes. */
const FIRST = 150, STEP = 75;

export type Unlock =
  | { kind: 'back'; id: Back; level: number }
  | { kind: 'room'; id: RoomId; level: number };

/** In the order they open. The three backs from the start are level 1, which everyone has. */
const BACK_LEVELS: readonly Unlock[] = ([
  ['lattice', 1], ['moon', 1], ['palm', 1],
  ['harlequin', 2], ['pinstripe', 3], ['bricks', 5], ['koi', 7], ['bamboo', 9], ['deco', 11], ['cat', 13], ['thirteen', 15],
] as const).map(([id, level]) => ({ kind: 'back', id, level }));
/** The places, on even levels from 4. The first ones are the most different from each other. */
const ROOM_LEVELS: readonly Unlock[] = ([
  ['back-room', 1], ['night-train', 4], ['laundromat', 6], ['mountain-hut', 8], ['aquarium', 10], ['ships-cabin', 12], ['projection-booth', 14], ['rooftop', 16],
] as const).map(([id, level]) => ({ kind: 'room', id, level }));
export const UNLOCKS: readonly Unlock[] = [...BACK_LEVELS, ...ROOM_LEVELS].sort((a, b) => a.level - b.level);

/** All the experience a level takes, from nothing. */
export const xpFor = (level: number): number => { const n = level - 1; return FIRST * n + (STEP * n * (n - 1)) / 2; };
/** `into` of the `of` it takes to get from this level to the next. There is no last level. */
export function levelOf(xp: number): { level: number; into: number; of: number } {
  let level = 1;
  while (xpFor(level + 1) <= xp) level++;
  return { level, into: xp - xpFor(level), of: xpFor(level + 1) - xpFor(level) };
}
/** What opens after level `from`, up to and with level `to`. */
export const opened = (from: number, to: number): Unlock[] => UNLOCKS.filter(({ level }) => level > from && level <= to);

// ---- What was played

/** What something was worth. The key is that hand's alone, so it can be told any number of times and counts once. */
export interface Earned { key: string; xp: number }

const share = (points: number): number => Math.ceil(Math.max(0, points) * XP.points);

/** A finished solo hand, or a round of two hands. */
export function soloEarned(done: Done): Earned | null {
  // Hands from when solo had a clock can have run out of time, and open face can be given up. Those were never finished.
  const hands = done.boards.filter((b) => b.status !== 'out-of-time' && !b.spots.includes(null)), clean = hands.filter((b) => b.status === 'played');
  if (!hands.length) return null;
  return { key: `solo ${done.id}`, xp: hands.length * XP.hand + clean.length * XP.clean + share(done.points) };
}

/** Your hand in the round on the table, once it is over. null if you had none, or did not place it all. */
export function roundEarned({ code, round, you, showdown }: TableView): Earned | null {
  const at = showdown?.seats.indexOf(you) ?? -1, cards = showdown?.rows[at]?.flat(), mine = showdown?.result.players[at];
  if (!mine || cards?.length !== SPOT_COUNT) return null;
  // The cards tell one match's round 3 from the next one's.
  return { key: `${code} ${round} ${cards.join('')}`, xp: XP.hand + (mine.status === 'played' ? XP.clean : 0) + share(mine.points) };
}

/** First place, once the match is over. When nobody has a point there is nothing to win. */
export function matchEarned({ code, round, you, phase, seats, showdown }: TableView): Earned | null {
  const mine = seats.find((s) => s.seat === you)?.total ?? 0;
  if (phase !== 'finished' || mine <= 0 || seats.some((s) => s.total > mine)) return null;
  // Nothing in here changes any more while the podium is up. There is no showdown when the last round was called off.
  const last = showdown ? showdown.rows.flat(2).join('') : seats.map((s) => s.total).join(' ');
  return { key: `${code} ${round} won ${last}`, xp: XP.match };
}
