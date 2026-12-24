import { useSyncExternalStore } from 'react';
import type { TableView } from '@scoop/protocol';
import { readJson, settings, writeJson, type Back } from '../settings.ts';
import type { Run } from '../solo/run.ts';
import { levelOf, matchEarned, roundEarned, soloEarned, UNLOCKS, type Earned } from './xp.ts';

/**
 * Experience as kept on the device: every hand that counted and what it gave, not a running total. Two tabs that both
 * save put their lists together, and a hand that is in both is one hand, so nothing is lost or counted twice.
 * A hand takes about 14 letters. Ten a day for ten years is half a megabyte.
 */
interface Kept {
  version: 1;
  hands: Record<string, number>;
  /** The highest level whose unlocks have been shown. */
  told: number;
}
const KEY = 'scoop.xp';
const nothing = (): Kept => ({ version: 1, hands: {}, told: 1 });

export interface Experience { xp: number; level: number; into: number; of: number; told: number }

let kept = read(), now = add(kept);
const listeners = new Set<() => void>();

export const experience = (): Experience => now;
export function onExperience(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useExperience = (): Experience => useSyncExternalStore(onExperience, experience);

export const countRun = (run: Run): void => earn(run.done.map(soloEarned));
/** Everything the table says about what you finished. It says so again on every change, which does no harm. */
export const countTable = (view: TableView): void => earn([roundEarned(view), matchEarned(view)]);
/** What these gave, all together. 0 for what never counted. */
export const gainOf = (earned: readonly (Earned | null)[]): number => earned.reduce((sum, e) => sum + (e ? (kept.hands[short(e.key)] ?? 0) : 0), 0);

/** The unlocks up to this level have been shown. */
export function tellUpTo(level: number): void {
  if (level > kept.told) save({ ...kept, told: level });
}
/** A back you may use. The one in use always is, whatever happened to the rest. */
export const hasBack = (back: Back, level: number): boolean => back === settings().back || UNLOCKS.some((u) => u.kind === 'back' && u.id === back && u.level <= level);

function earn(earned: (Earned | null)[]): void {
  const fresh = earned.flatMap((e) => (e ? [[short(e.key), e.xp] as const] : [])).filter(([key]) => !Object.hasOwn(kept.hands, key));
  if (fresh.length) save({ ...kept, hands: { ...kept.hands, ...Object.fromEntries(fresh) } });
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
  return { version: 1, hands, told: Math.max(a.told, b.told) };
}
function add({ hands, told }: Kept): Experience {
  const xp = Object.values(hands).reduce((sum, n) => sum + n, 0), at = levelOf(xp);
  return { xp, ...at, told };
}
/** Whatever is on the device, without anything that makes no sense. */
function read(): Kept {
  const found = readJson<Partial<Kept>>(KEY), { hands, told } = nothing();
  if (typeof found !== 'object' || !found || typeof found.hands !== 'object' || !found.hands) return { version: 1, hands, told };
  for (const [key, xp] of Object.entries(found.hands)) if (Number.isInteger(xp) && xp > 0 && xp < 10_000) hands[key] = xp;
  return { version: 1, hands, told: Number.isInteger(found.told) && found.told! > 0 ? Math.min(found.told!, add({ version: 1, hands, told }).level) : told };
}
/** Eight letters for a hand (cyrb53, cut to 41 bits). After 30,000 hands, the next one looks like an old one once in a hundred million. */
function short(key: string): string {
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

if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== KEY) return;
  const theirs = read();
  // Wiped, by hand or by the browser: so it is gone here too.
  if (e.newValue === null) kept = theirs;
  else {
    const before = kept;
    kept = together(theirs, before);
    // They saved without having seen something of ours. Put it back.
    if (kept.told > theirs.told || Object.keys(kept.hands).length > Object.keys(theirs.hands).length) writeJson(KEY, kept);
  }
  tell();
});
