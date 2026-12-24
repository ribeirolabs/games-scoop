import { useSyncExternalStore } from 'react';

/** Every card back. `UNLOCKS` in src/xp/xp.ts says which are open from the start. The picture is `back-<name>.png`. */
export const BACKS = ['lattice', 'moon', 'palm', 'harlequin', 'pinstripe', 'bricks', 'koi', 'bamboo', 'deco', 'cat', 'thirteen'] as const;
export type Back = (typeof BACKS)[number];

/** Kept on the device. Read with `settings()` in canvas code and `useSettings()` in React. */
export interface Settings {
  sound: boolean;
  music: boolean;
  vibration: boolean;
  lessMotion: boolean;
  fourColours: boolean;
  back: Back;
}

const KEY = 'scoop.settings';
export const systemWantsLessMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const defaultSettings: Settings = { sound: true, music: true, vibration: true, lessMotion: systemWantsLessMotion, fourColours: true, back: 'lattice' };

let current = read();
function read(): Settings {
  const kept = { ...defaultSettings, ...readJson<Partial<Settings>>(KEY) };
  // A back there is no picture of would stop the table from being drawn.
  return BACKS.includes(kept.back) ? kept : { ...kept, back: defaultSettings.back };
}
const listeners = new Set<() => void>();

export const settings = (): Settings => current;
export function changeSettings(change: Partial<Settings>): void {
  current = { ...current, ...change };
  writeJson(KEY, current);
  for (const tell of listeners) tell();
}
export function onSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const useSettings = (): Settings => useSyncExternalStore(onSettings, settings);
// Two tabs: whatever was saved last is the truth, in both. Otherwise the next change here would undo the one there.
if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key && e.key !== KEY) return;
  current = read();
  for (const tell of listeners) tell();
});

/** Storage can be blocked or full. The game goes on without it. */
export function readJson<T>(key: string): T | null {
  try {
    const text = localStorage.getItem(key);
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}
export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* nothing to do */
  }
}
