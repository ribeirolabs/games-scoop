import { useSyncExternalStore } from 'react';
import { CARDS_BEFORE, CARDS_OPTIONS, DEFAULT_SETTINGS, type Cards, type Spots } from '@scoop/rules';
import { readRun as readOpenRun } from '@scoop/player';
import { DECK, shuffle } from 'poker-hands';
import { readJson, writeJson } from '../settings.ts';
import { countRun } from '../xp/store.ts';
import type { HandOrder } from '../contracts.ts';
import { arrange, deal, endTurn, finish, forgetBests, GAMES, giveUp, OPEN_CARDS, isLast, keepHand, lengthOf, newRun, NO_RECORDS, type Game, type Mode, type Records, type Run } from './run.ts';

/**
 * Runs and records as kept on the device. Every change is saved before anything is drawn.
 * More cards make better hands, so each number of cards has its own records and its own open run. The names without a
 * number are from when there were only 13, and still belong to 13.
 */
const CHOICE = 'scoop.solo.cards';
const nameFor = (name: string, cards: Cards) => (cards === CARDS_BEFORE ? name : `${name}.${cards}`);
const recordsKey = (cards: Cards) => nameFor('scoop.solo.records', cards);
/** Open runs that wait for the one in their place to end. They come from another device: here there is one at a time. */
const WAITING = 'scoop.solo.waiting';
/** How often the records were reset. */
const RESETS = 'scoop.solo.resets';
const runKey = ({ mode, cards }: Game) => nameFor(`scoop.solo.run.${mode}`, cards);

let records: Record<Cards, Records>, runs: Map<string, Run>, waiting: Run[], resets: number, choice: Cards;
load();
const listeners = new Set<() => void>();
const tell = () => { for (const l of listeners) l(); };

/** The player's records with this many cards. null where there is none yet. */
export const readRecords = (cards: Cards): Records => records[cards];
export const useRecords = (cards: Cards): Records => useSyncExternalStore(onSolo, () => readRecords(cards));
/** Whether there is any record to reset, with any number of cards. */
export const useAnyRecords = (): boolean => useSyncExternalStore(onSolo, hasRecords);
export const hasRecords = (): boolean => Object.values(records).some(({ one, two, open }) => [...Object.values(one), ...Object.values(two), ...Object.values(open)].some((n) => n !== null));
/** Every solo record goes, for good. Open runs keep their cards and points, and start new records from here. */
export function resetRecords(): void {
  writeJson(RESETS, ++resets);
  keepWaiting(waiting.map(forgetBests));
  for (const cards of CARDS_OPTIONS) {
    records[cards] = NO_RECORDS;
    remove(recordsKey(cards));
  }
  for (const game of GAMES) change(game, forgetBests);
  tell();
}
/** How many cards the next run is dealt. Asked for on the "Play alone" page. */
export const readCards = (): Cards => choice;
export const useCards = (): Cards => useSyncExternalStore(onSolo, readCards);
export function chooseCards(cards: Cards): void {
  writeJson(CHOICE, (choice = cards));
  tell();
}
/** How far a run that was left open has got, for a "Carry on" button. null when the next one starts fresh. */
export function runInProgress(game: Game): { hand: number; of: number } | null {
  const run = readRun(game);
  return run && !run.over ? { hand: run.done.length + (run.deal ? 1 : 0), of: lengthOf(game.mode) } : null;
}
/** Which run an address without a number of cards is about: the open one, and otherwise the player's choice. Those addresses are older than the choice. */
export const cardsFor = (mode: Mode): Cards => mode === 'open' ? OPEN_CARDS : [choice, ...CARDS_OPTIONS].find((cards) => runInProgress({ mode, cards })) ?? choice;

export const readRun = (game: Game): Run | null => runs.get(runKey(game)) ?? null;
export function onSolo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Leaves an open run as it is, or deals the first hand of a new one. */
export function openRun(game: Game): void {
  if (!readRun(game)) save(game, deal(newRun(game, newId()), shuffle(DECK)));
}
export const nextHand = (game: Game): void => change(game, (run) => deal(run, shuffle(DECK)));
export const moveCards = (game: Game, dealId: string, boards: Spots[]): void => change(game, (run) => arrange(run, dealId, boards));
/** Open face: the turn is over and the next cards come. */
export const setTurn = (game: Game, dealId: string, spots: Spots): void => change(game, (run) => endTurn(run, dealId, spots));
export const moveHand = (game: Game, dealId: string, hand: HandOrder): void => change(game, (run) => keepHand(run, dealId, hand));
export const endRun = (game: Game): void => change(game, (run) => ({ ...run, over: true }));
/** Only for a run that is over. An open one cannot be thrown away. */
export function clearRun(game: Game): void {
  if (!readRun(game)?.over) return;
  const next = waiting.find((run) => runKey(run) === runKey(game)) ?? null;
  if (next) keepWaiting(waiting.filter((run) => run !== next));
  save(game, next);
}
export const setHand = (game: Game, dealId: string, boards: Spots[]): void => end(game, dealId, (run, kept) => finish(run, kept, boards));
/** Open face: a foul, at once. */
export const giveUpHand = (game: Game, dealId: string): void => end(game, dealId, (run, kept) => giveUp(run, kept, dealId));
function end(game: Game, dealId: string, how: (run: Run, records: Records) => { run: Run; records: Records }): void {
  const { cards } = game, was = readRun(game);
  if (was?.deal?.id !== dealId) return;
  const now = how(was, records[cards]);
  if (now.run === was) return;
  if (now.records !== records[cards]) writeJson(recordsKey(cards), (records[cards] = now.records));
  save(game, now.run);
  countRun(now.run);
}

/** What other devices may know: every open run, the ones on the table first. */
export interface Solo { resets: number; records: Record<Cards, Records>; runs: Run[] }
export const keptSolo = (): Solo => ({ resets, records, runs: [...runs.values(), ...waiting].filter((run) => !isLast(run)) });
/** All of it, from another device and this one together. The first run in the list for each game is the one to carry on. */
export function putSolo(next: Solo): void {
  const all = next.resets > resets ? next.runs.map(forgetBests) : next.runs, left = new Set(all);
  if (next.resets !== resets) writeJson(RESETS, (resets = next.resets));
  for (const cards of CARDS_OPTIONS) {
    if (!same(next.records[cards], records[cards])) writeJson(recordsKey(cards), next.records[cards]);
    // Always a new one, so that every screen looks again.
    records[cards] = { ...next.records[cards] };
  }
  for (const game of GAMES) {
    const was = readRun(game);
    // The end of a run stays until you have seen it.
    if (was && isLast(was)) continue;
    const run = all.find((r) => runKey(r) === runKey(game)) ?? null;
    if (run) left.delete(run);
    if (!same(run, was)) keepRun(game, run);
  }
  if (!same([...left], waiting)) keepWaiting([...left]);
  tell();
}
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
function keepWaiting(next: Run[]): void {
  waiting = next;
  if (next.length) writeJson(WAITING, next);
  else remove(WAITING);
}

function change(game: Game, how: (run: Run) => Run): void {
  const run = readRun(game), next = run && how(run);
  if (next && next !== run) save(game, next);
}
function save(game: Game, run: Run | null): void {
  keepRun(game, run);
  tell();
}
function keepRun(game: Game, run: Run | null): void {
  const key = runKey(game);
  if (run) {
    runs.set(key, run);
    writeJson(key, run);
  } else {
    runs.delete(key);
    remove(key);
  }
}
function remove(key: string): void {
  try { localStorage.removeItem(key); } catch { /* nothing to do */ }
}

function load(): void {
  const kept = readJson<Cards>(CHOICE);
  choice = CARDS_OPTIONS.find((cards) => cards === kept) ?? DEFAULT_SETTINGS.cards;
  records = Object.fromEntries(CARDS_OPTIONS.map((cards) => [cards, loadRecords(cards)])) as Record<Cards, Records>;
  runs = new Map();
  const count = readJson<number>(RESETS), others = readJson<unknown[]>(WAITING);
  resets = Number.isSafeInteger(count) && count! > 0 ? count! : 0;
  waiting = Array.isArray(others) ? others.map(readOpenRun).filter((run) => run !== null) : [];
  for (const game of GAMES) {
    const run = loadRun(game);
    if (!run) continue;
    runs.set(runKey(game), run);
    // Hands from before there was experience count too, as far as they are still here. The others were already counted.
    countRun(run);
  }
}
/** Runs from when solo had a clock also hold a `deadline` and the time they were last `seen`. Both mean nothing now, however late it is. */
function loadRun(game: Game): Run | null {
  const kept = readJson<Run & { seen?: number; deal: { deadline?: number } | null }>(runKey(game));
  if (kept?.version !== 1 || kept.mode !== game.mode || !Array.isArray(kept.done) || !(kept.deal || kept.done.length)) return null;
  const { seen: _, ...run } = kept;
  if (!run.deal) return { ...run, cards: game.cards };
  const { deadline: __, ...deal } = run.deal;
  return { ...run, cards: game.cards, deal };
}
function loadRecords(cards: Cards): Records {
  const kept = readJson<Partial<Records>>(recordsKey(cards));
  return { one: { ...NO_RECORDS.one, ...kept?.one }, two: { ...NO_RECORDS.two, ...kept?.two }, open: { ...NO_RECORDS.open, ...kept?.open } };
}
const newId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

// The same run open in two tabs: whatever was saved last is the truth, in both.
if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key && !e.key.startsWith('scoop.solo.')) return;
  load();
  tell();
});
