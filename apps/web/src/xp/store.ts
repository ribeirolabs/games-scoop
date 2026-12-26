import { useSyncExternalStore } from 'react';
import { endKey, shortKey } from '@scoop/player';
import type { TableView } from '@scoop/protocol';
import { readJson, settings, writeJson } from '../settings.ts';
import { isLast, isPending, settled, type Run } from '../solo/run.ts';
import { levelOf, matchEarned, opened, roundEarned, soloEarned, UNLOCKS, type Earned, type Unlock } from './xp.ts';

/**
 * Experience as kept on the device: every hand that counted and what it gave, not a running total. Two tabs that both
 * save put their lists together, and a hand that is in both is one hand, so nothing is lost or counted twice.
 * A hand takes about 14 letters. Ten a day for ten years is half a megabyte.
 */
interface Kept {
  version: 1;
  /** Also the solo runs that ended, with 0, so that a copy of one on another device does not open again. */
  hands: Record<string, number>;
  /** The highest level whose unlocks have been shown. */
  told: number;
  /** The same for places, which came later. Without it, whoever was past their levels already hears about them once. */
  toldRooms: number;
}
const KEY = 'scoop.xp';
const nothing = (): Kept => ({ version: 1, hands: {}, told: 1, toldRooms: 1 });

export interface Experience { xp: number; level: number; into: number; of: number; told: number; toldRooms: number }

let kept = read(), now = add(kept);
const listeners = new Set<() => void>();

export const experience = (): Experience => now;
export function onExperience(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useExperience = (): Experience => useSyncExternalStore(onExperience, experience);

/** A hand that can still be tried again waits: what was counted is never taken back, here or on another device. */
export const countRun = (run: Run): void => earn(settled(run).map(soloEarned), isLast(run) && !isPending(run) ? { [endKey(run.id)]: 0 } : {});
/** Everything the table says about what you finished. It says so again on every change, which does no harm. */
export const countTable = (view: TableView): void => earn([roundEarned(view), matchEarned(view)]);
/** What these gave, all together. 0 for what never counted. */
export const gainOf = (earned: readonly (Earned | null)[]): number => earned.reduce((sum, e) => sum + (e ? (kept.hands[shortKey(e.key)] ?? 0) : 0), 0);

export const keptExperience = (): Readonly<Kept> => kept;
/** Hands counted on another device. */
export function addExperience(hands: Record<string, number>, told = 1, toldRooms = 1): void {
  const next = together(kept, { version: 1, hands, told, toldRooms });
  if (next.told > kept.told || next.toldRooms > kept.toldRooms || Object.entries(hands).some(([key, xp]) => xp > (kept.hands[key] ?? -1))) save(next);
}

// ---- What was gained here and has not been shown yet, so that the bar fills for it once. Only on this device: what comes from
// another one was seen there. A gain whose page never came stays in the list until newer ones push it out, and harms nobody.
const NEW = 'scoop.xp.new', KEEP = 20;
let fresh: string[] = [];
/** Always read again, for another tab. Without storage it lasts as long as the page. */
function unshown(): string[] {
  const found = readJson<unknown>(NEW);
  return (fresh = Array.isArray(found) ? found.filter((key) => typeof key === 'string') : fresh);
}
const keepNew = (keys: string[]): void => writeJson(NEW, (fresh = keys.slice(-KEEP)));
export const unseen = (earned: Earned | null): boolean => !!earned && unshown().includes(shortKey(earned.key));
export function saw(earned: readonly (Earned | null)[]): void {
  const keys = earned.flatMap((e) => (e ? [shortKey(e.key)] : []));
  if (unshown().some((key) => keys.includes(key))) keepNew(fresh.filter((key) => !keys.includes(key)));
}

/** What has opened and was not shown yet. */
export const untold = ({ level, told, toldRooms }: Experience): Unlock[] => opened(Math.min(told, toldRooms), level).filter((u) => u.level > (u.kind === 'room' ? toldRooms : told));
/** The unlocks up to this level have been shown. */
export function tellUpTo(level: number): void {
  if (level > kept.told || level > kept.toldRooms) save({ ...kept, told: Math.max(level, kept.told), toldRooms: Math.max(level, kept.toldRooms) });
}
/** A look you may use. The one in use always is, whatever happened to the rest. */
export const has = <K extends Unlock['kind']>(kind: K, id: Extract<Unlock, { kind: K }>['id'], level: number): boolean => id === settings()[kind] || UNLOCKS.some((u) => u.kind === kind && u.id === id && u.level <= level);

function earn(earned: (Earned | null)[], ended: Record<string, number> = {}): void {
  const counts = earned.flatMap((e) => (e ? [[shortKey(e.key), e.xp] as const] : [])).concat(Object.entries(ended)).filter(([key]) => !Object.hasOwn(kept.hands, key));
  if (!counts.length) return;
  // Another tab may have counted these, and even shown them, before this one heard of it.
  const there = read().hands, gained = counts.flatMap(([key, xp]) => (xp && !Object.hasOwn(there, key) ? [key] : []));
  if (gained.length) keepNew([...unshown(), ...gained]);
  save({ ...kept, hands: { ...kept.hands, ...Object.fromEntries(counts) } });
}
/** Together with whatever another tab saved in the meantime. */
function save(next: Kept): void {
  kept = together(read(), next);
  writeJson(KEY, kept);
  tell();
}
function tell(): void {
  now = add(kept);
  for (const l of listeners) l();
}
function together(a: Kept, b: Kept): Kept {
  const hands = { ...a.hands };
  for (const [key, xp] of Object.entries(b.hands)) hands[key] = Math.max(hands[key] ?? 0, xp);
  return { version: 1, hands, told: Math.max(a.told, b.told), toldRooms: Math.max(a.toldRooms, b.toldRooms) };
}
function add({ hands, told, toldRooms }: Pick<Kept, 'hands' | 'told' | 'toldRooms'>): Experience {
  const xp = Object.values(hands).reduce((sum, n) => sum + n, 0), at = levelOf(xp);
  return { xp, ...at, told, toldRooms };
}
/** Whatever is on the device, without anything that makes no sense. */
function read(): Kept {
  const found = readJson<Partial<Kept>>(KEY), fresh = nothing(), { hands } = fresh;
  if (typeof found !== 'object' || !found || typeof found.hands !== 'object' || !found.hands) return fresh;
  for (const [key, xp] of Object.entries(found.hands)) if (Number.isInteger(xp) && xp >= 0 && xp < 10_000) hands[key] = xp;
  const { level } = add(fresh), upTo = (n: unknown) => (Number.isInteger(n) && (n as number) > 0 ? Math.min(n as number, level) : 1);
  return { ...fresh, told: upTo(found.told), toldRooms: upTo(found.toldRooms) };
}
if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== KEY) return;
  const theirs = read();
  // Wiped, by hand or by the browser: so it is gone here too.
  if (e.newValue === null) kept = theirs;
  else {
    const before = kept;
    kept = together(theirs, before);
    // They saved without having seen something of ours. Put it back.
    if (kept.told > theirs.told || kept.toldRooms > theirs.toldRooms || Object.keys(kept.hands).length > Object.keys(theirs.hands).length) writeJson(KEY, kept);
  }
  tell();
});
