import { useSyncExternalStore } from 'react';
import { FACES, NAME_MAX, type Face } from '@scoop/protocol';
import { readJson, writeJson } from '../settings.ts';

/** Your name and face, kept on the device. The name is empty until you pick one. */
export interface Player { name: string; face: Face }

/** As laid out in the design. */
export const FACE_ORDER: readonly Face[] = ['kenji', 'nina', 'rafa', 'dona', 'teo', 'marina', 'bia', 'you'];

const KEY = 'scoop.player', SEAT = 'scoop.seat';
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
const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};
export const usePlayer = (): Player => useSyncExternalStore(listen, player);

/** The table this device last sat at, so coming back goes straight to the seat. The seat's token belongs to the net client. */
export const lastTable = (): string | null => readJson<string>(SEAT);
export const rememberTable = (code: string | null): void => writeJson(SEAT, code);
