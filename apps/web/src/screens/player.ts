import { useSyncExternalStore } from 'react';
import { FACES, NAME_MAX, type Face } from '@scoop/protocol';
import { readJson, writeJson } from '../settings.ts';

/** Your name and face, kept on the device. The name is empty until you pick one. */
export interface Player { name: string; face: Face }

/** As laid out in the design. */
export const FACE_ORDER: readonly Face[] = ['kenji', 'nina', 'rafa', 'dona', 'teo', 'marina', 'bia', 'you'];

const KEY = 'scoop.player', SEATS = 'scoop.tables';
export const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();

function read(): Player {
  const kept = readJson<Partial<Player>>(KEY);
  return { name: typeof kept?.name === 'string' ? cleanName(kept.name) : '', face: FACES.find((f) => f === kept?.face) ?? 'you' };
}
let current = read();
const listeners = new Set<() => void>();

export const player = (): Player => current;
export function savePlayer(next: Player): void {
  current = { name: cleanName(next.name), face: next.face };
  writeJson(KEY, current);
  for (const tell of listeners) tell();
}
export const onPlayer = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};
export const usePlayer = (): Player => useSyncExternalStore(onPlayer, player);
// Changed in another tab.
if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key && e.key !== KEY) return;
  current = read();
  for (const tell of listeners) tell();
});

/**
 * Tables this device has a seat at, newest first. Someone who is away comes back through the same link or code,
 * when the table no longer takes anyone new. The seat's token belongs to the net client.
 */
const MOST = 8;
const seats = (): string[] => { const kept = readJson<unknown>(SEATS); return Array.isArray(kept) ? kept.filter((c) => typeof c === 'string') : []; };
export const hasSeatAt = (code: string): boolean => seats().includes(code);
export const rememberTable = (code: string): void => writeJson(SEATS, [code, ...seats().filter((c) => c !== code)].slice(0, MOST));
export const forgetTable = (code: string): void => writeJson(SEATS, seats().filter((c) => c !== code));
