import { FACES } from '@scoop/protocol';
import type { Value } from '@scoop/player';
import { cleanName, player, savePlayer } from '../screens/player.ts';
import { BACKS, changeSettings, defaultSettings, ROOM_IDS, settings, type Settings } from '../settings.ts';

/** Something of the player's that has one value. `ok` says whether this version of the game can use a value from another device. */
interface Shared { get(): Value; put(value: Value): void; ok(value: Value): boolean; fallback: Value }

const setting = <K extends keyof Settings>(key: K, options: readonly Settings[K][]): Shared => ({
  get: () => settings()[key], put: (value) => changeSettings({ [key]: value }), ok: (value) => (options as readonly Value[]).includes(value), fallback: defaultSettings[key],
});

/**
 * What goes along to the player's other devices, next to experience and solo. To share another setting, add its line.
 * Sound, music, vibration, motion and suit colours are not here: they belong to the device.
 */
export const SHARED: Readonly<Record<string, Shared>> = {
  name: { get: () => player().name, put: (value) => savePlayer({ ...player(), name: String(value) }), ok: (value) => typeof value === 'string' && value !== '' && cleanName(value) === value, fallback: '' },
  face: { get: () => player().face, put: (value) => savePlayer({ ...player(), face: FACES.find((f) => f === value)! }), ok: (value) => (FACES as readonly Value[]).includes(value), fallback: 'you' },
  back: setting('back', BACKS),
  room: setting('room', ROOM_IDS),
};
