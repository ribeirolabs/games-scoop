import type { Run } from './run.ts';

/**
 * Everything one player shares between devices, and how two copies become one.
 * `merge` gives the same whatever the order, and however often: each part only ever grows, or has one winner that both
 * sides agree on. A part that is missing says nothing, so half a Save is a Save, and nothing is ever deleted by leaving it out.
 */
export type Value = string | number | boolean;
/** `at` is the server's time as far as the device knew, and always later than what it replaces. So a wrong clock only matters when neither device had seen the other. */
export interface Stamped<T extends Value = Value> { at: number; value: T }
export interface Save {
  /** Name, face, card back, place and whatever comes next. The latest wins, each by itself. Any name: the server does not need to know them. */
  set: Record<string, Stamped>;
  /** Every hand that counted and what it gave: see `shortKey`. Also every solo run that ended, with 0: see `endKey`. */
  hands: Record<string, number>;
  /** For each kind of unlock, the highest level whose unlocks have been shown. */
  told: Record<string, number>;
  solo: Solo;
  /** Runs still open, by their id. */
  runs: Record<string, OpenRun>;
  /**
   * The same for runs with special cards. Apart, because a server or a game from before them refuses such a run among
   * `runs`, and everything sent with it. One that does not know this name leaves it out and takes the rest.
   */
  sleeves: Record<string, OpenRun>;
}
export interface Solo {
  /** How often the records were reset. Records from before the last reset lose to none at all. */
  resets: number;
  /** The highest of each kind. */
  best: Record<string, number>;
  last: Record<string, Stamped<number>>;
}
export interface OpenRun { at: number; run: Run }

export const NOTHING: Save = { set: {}, hands: {}, told: {}, solo: { resets: 0, best: {}, last: {} }, runs: {}, sleeves: {} };

/** Names come from outside, and one could be called "constructor". */
export const own = <T>(all: Readonly<Record<string, T>>, name: string): T | undefined => (Object.hasOwn(all, name) ? all[name] : undefined);

export function merge(a: Save, b: Save): Save {
  const hands = unite(a.hands, b.hands, Math.max), open = (runs: Record<string, OpenRun>) => Object.fromEntries(Object.entries(runs).filter(([id]) => !hasEnded(hands, id)));
  return {
    set: unite(a.set, b.set, latest),
    hands,
    told: unite(a.told, b.told, Math.max),
    solo: mergeSolo(a.solo, b.solo),
    runs: open(unite(a.runs, b.runs, further)),
    sleeves: open(unite(a.sleeves, b.sleeves, further)),
  };
}
function mergeSolo(a: Solo, b: Solo): Solo {
  if (a.resets !== b.resets) return a.resets > b.resets ? a : b;
  return { resets: a.resets, best: unite(a.best, b.best, Math.max), last: unite(a.last, b.last, latest) };
}
/** Hands and runs number in the thousands, changes a few, so the smaller one goes into the larger. */
function unite<T>(a: Record<string, T>, b: Record<string, T>, both: (a: T, b: T) => T): Record<string, T> {
  if (Object.keys(a).length < Object.keys(b).length) [a, b] = [b, a];
  const all = { ...a };
  for (const [name, theirs] of Object.entries(b)) {
    const ours = own(a, name);
    all[name] = ours === undefined ? theirs : both(ours, theirs);
  }
  return all;
}

export const latest = <T extends Value>(a: Stamped<T>, b: Stamped<T>): Stamped<T> => (a.at - b.at || compare(a.value, b.value)) >= 0 ? a : b;
/**
 * One run on two devices. The one with more hands played is further, then the one with a new hand dealt, so nothing that
 * was played or dealt goes missing. With special cards a hand can be tried again, so those runs count their own steps. In open face the one with more turns placed, for the same reason. The same hand on both: whichever was touched last.
 */
export const further = (a: OpenRun, b: OpenRun): OpenRun => (stepsOf(a.run) - stepsOf(b.run) || a.at - b.at || compare(a.run, b.run)) >= 0 ? a : b;
const stepsOf = ({ done, deal, sleeve }: Run): number => sleeve ? sleeve.step : done.length * 20 + (deal ? 1 + (deal.turn ?? 0) : 0);
/** Any order will do for a tie, as long as it is the same everywhere. */
const compare = (a: unknown, b: unknown): number => { const x = JSON.stringify(a), y = JSON.stringify(b); return x === y ? 0 : x > y ? 1 : -1; };

/** What `theirs` would gain from `mine`, and nothing else. null when that is nothing. At most this many hands. */
export function news(mine: Save, theirs: Save, most = Infinity): Save | null {
  const hands: Record<string, number> = {};
  let n = 0;
  for (const [key, xp] of Object.entries(mine.hands)) {
    if (xp <= (own(theirs.hands, key) ?? -1)) continue;
    if (n++ === most) break;
    hands[key] = xp;
  }
  const beats = <T>(all: Record<string, T>, others: Record<string, T>, best: (a: T, b: T) => T) =>
    Object.fromEntries(Object.entries(all).filter(([name, ours]) => { const other = own(others, name); return other === undefined || compare(best(ours, other), other) !== 0; }));
  const set = beats(mine.set, theirs.set, latest);
  const open = (ours: Record<string, OpenRun>, others: Record<string, OpenRun>) => Object.fromEntries(Object.entries(beats(ours, others, further)).filter(([id]) => !hasEnded(mine.hands, id) && !hasEnded(theirs.hands, id)));
  const runs = open(mine.runs, theirs.runs), sleeves = open(mine.sleeves, theirs.sleeves);
  const solo = gains(mine.solo, theirs.solo) ? mine.solo : NOTHING.solo;
  const told = beats(mine.told, theirs.told, Math.max);
  return n || solo !== NOTHING.solo || Object.keys(told).length || Object.keys(set).length || Object.keys(runs).length || Object.keys(sleeves).length ? { set, hands, told, solo, runs, sleeves } : null;
}
function gains(mine: Solo, theirs: Solo): boolean {
  if (mine.resets !== theirs.resets) return mine.resets > theirs.resets;
  return Object.entries(mine.best).some(([name, n]) => n > (own(theirs.best, name) ?? -1))
    || Object.entries(mine.last).some(([name, l]) => { const other = own(theirs.last, name); return other === undefined || compare(latest(l, other), other) !== 0; });
}

/** Eight letters for a hand (cyrb53, cut to 41 bits). After 30,000 hands, the next one looks like an old one once in a hundred million. */
export function shortKey(key: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return ((4294967296 * (2097151 & b) + (a >>> 0)) % 36 ** 8).toString(36).padStart(8, '0');
}
/** Stands among the hands for a run that was played to its end, so that no older copy of it opens again. */
export const endKey = (runId: string): string => shortKey(`end ${runId}`);
export const hasEnded = (hands: Save['hands'], runId: string): boolean => Object.hasOwn(hands, endKey(runId));
