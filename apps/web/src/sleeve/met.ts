import type { Special } from '@scoop/rules';
import { readJson, writeJson } from '../settings.ts';

/** Which special cards were read on this device. One seen for the first time stays longer. null is the blank. */
const KEY = 'scoop.solo.met';
const nameOf = (card: Special | null): string => card ?? 'blank';
const met = (): string[] => { const all = readJson<unknown>(KEY); return Array.isArray(all) ? all.filter((one) => typeof one === 'string') : []; };
export const isNew = (card: Special | null): boolean => !met().includes(nameOf(card));
export function meet(card: Special | null): void {
  if (isNew(card)) writeJson(KEY, [...met(), nameOf(card)]);
}
