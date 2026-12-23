import { useSyncExternalStore } from 'react';
import { DECK, shuffle } from 'poker-hands';
import { readJson, writeJson } from '../settings.ts';
import { arrange, deal, finish, lengthOf, newRun, NO_RECORDS, resume, type Mode, type Records, type Run } from './run.ts';
import type { Spots } from '@scoop/rules';

/** Runs and records as kept on the device. Every change is saved before anything is drawn. */
const RECORDS = 'scoop.solo.records';
const runKey = (mode: Mode) => `scoop.solo.run.${mode}`;

let records: Records = loadRecords();
const runs: Record<Mode, Run | null> = { one: loadRun('one'), two: loadRun('two') };
const listeners = new Set<() => void>();
const tell = () => { for (const l of listeners) l(); };

/** The player's records. null where there is none yet. */
export const readRecords = (): Records => records;
export const useRecords = (): Records => useSyncExternalStore(onSolo, readRecords);
/** How far a run that was left open has got, for a "Carry on" button. null when the next one starts fresh. */
export function runInProgress(mode: Mode): { hand: number; of: number } | null {
  const run = runs[mode];
  return run && !run.over ? { hand: run.done.length + (run.deal ? 1 : 0), of: lengthOf(mode) } : null;
}

export const readRun = (mode: Mode): Run | null => runs[mode];
export function onSolo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Picks up the open run, or deals the first hand of a new one. */
export function openRun(mode: Mode): void {
  const run = runs[mode];
  if (!run) return save(mode, deal(newRun(mode, newId(), Date.now()), shuffle(DECK), Date.now()));
  save(mode, resume(run, Date.now()));
  checkClock(mode);
}
export const nextHand = (mode: Mode): void => change(mode, (run) => deal(run, shuffle(DECK), Date.now()));
export const moveCards = (mode: Mode, dealId: string, boards: Spots[]): void => change(mode, (run) => arrange(run, dealId, boards, Date.now()));
export const endRun = (mode: Mode): void => change(mode, (run) => ({ ...run, over: true }));
/** Only for a run that is over. An open one cannot be thrown away. */
export function clearRun(mode: Mode): void {
  if (runs[mode]?.over) save(mode, null);
}
export function setHand(mode: Mode, dealId: string, boards: Spots[]): void {
  if (runs[mode]?.deal?.id === dealId) settle(mode, boards);
}
/** Ends the hand if its time is up. */
export function checkClock(mode: Mode): void {
  if (runs[mode]?.deal) settle(mode);
}

function settle(mode: Mode, boards?: Spots[]): void {
  const now = finish(runs[mode]!, records, Date.now(), boards);
  if (now.run === runs[mode]) return;
  if (now.records !== records) writeJson(RECORDS, (records = now.records));
  save(mode, now.run);
}
function change(mode: Mode, how: (run: Run) => Run): void {
  const run = runs[mode], next = run && how(run);
  if (next && next !== run) save(mode, next);
}
function save(mode: Mode, run: Run | null): void {
  runs[mode] = run;
  if (run) writeJson(runKey(mode), run);
  else try { localStorage.removeItem(runKey(mode)); } catch { /* nothing to do */ }
  tell();
}

function loadRun(mode: Mode): Run | null {
  const run = readJson<Run>(runKey(mode));
  return run?.version === 1 && run.mode === mode && Array.isArray(run.done) && (run.deal || run.done.length) ? run : null;
}
function loadRecords(): Records {
  const kept = readJson<Partial<Records>>(RECORDS);
  return { one: { ...NO_RECORDS.one, ...kept?.one }, two: { ...NO_RECORDS.two, ...kept?.two } };
}
const newId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

// The same run open in two tabs: whatever was saved last is the truth, in both.
if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key && !e.key.startsWith('scoop.solo.')) return;
  records = loadRecords();
  runs.one = loadRun('one');
  runs.two = loadRun('two');
  tell();
});
