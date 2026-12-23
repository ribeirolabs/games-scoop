import { useSyncExternalStore } from 'react';

/** Kept on the device. Read with `settings()` in canvas code and `useSettings()` in React. */
export interface Settings {
  sound: boolean;
  music: boolean;
  vibration: boolean;
  lessMotion: boolean;
  fourColours: boolean;
  back: 'lattice' | 'moon' | 'palm';
}

const KEY = 'scoop.settings';
export const systemWantsLessMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults: Settings = { sound: true, music: true, vibration: true, lessMotion: systemWantsLessMotion, fourColours: true, back: 'lattice' };

let current: Settings = { ...defaults, ...readJson<Partial<Settings>>(KEY) };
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
