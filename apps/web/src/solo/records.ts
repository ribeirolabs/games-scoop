import { useSyncExternalStore } from 'react';
import { CARDS_BEFORE, CARDS_OPTIONS, DEFAULT_SETTINGS, type Cards, type Spots } from '@scoop/rules';
import { DECK, shuffle } from 'poker-hands';
import { readJson, writeJson } from '../settings.ts';
import { arrange, deal, finish, lengthOf, newRun, NO_RECORDS, resume, type Game, type Mode, type Records, type Run } from './run.ts';

/**
 * Runs and records as kept on the device. Every change is saved before anything is drawn.
 * More cards make better hands, so each number of cards has its own records and its own open run. The names without a
 * number are from when there were only 13, and still belong to 13.
 */
const CHOICE = 'scoop.solo.cards';
const nameFor = (name: string, cards: Cards) => (cards === CARDS_BEFORE ? name : `${name}.${cards}`);
const recordsKey = (cards: Cards) => nameFor('scoop.solo.records', cards);
const runKey = ({ mode, cards }: Game) => nameFor(`scoop.solo.run.${mode}`, cards);

let records: Record<Cards, Records>, runs: Map<string, Run>, choice: Cards;
load();
const listeners = new Set<() => void>();
const tell = () => { for (const l of listeners) l(); };

/** The player's records with this many cards. null where there is none yet. */
export const readRecords = (cards: Cards): Records => records[cards];
export const useRecords = (cards: Cards): Records => useSyncExternalStore(onSolo, () => readRecords(cards));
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
export const cardsFor = (mode: Mode): Cards => [choice, ...CARDS_OPTIONS].find((cards) => runInProgress({ mode, cards })) ?? choice;

export const readRun = (game: Game): Run | null => runs.get(runKey(game)) ?? null;
export function onSolo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Picks up the open run, or deals the first hand of a new one. */
export function openRun(game: Game): void {
  const run = readRun(game);
  if (!run) return save(game, deal(newRun(game, newId(), Date.now()), shuffle(DECK), Date.now()));
  save(game, resume(run, Date.now()));
  checkClock(game);
}
export const nextHand = (game: Game): void => change(game, (run) => deal(run, shuffle(DECK), Date.now()));
export const moveCards = (game: Game, dealId: string, boards: Spots[]): void => change(game, (run) => arrange(run, dealId, boards, Date.now()));
export const endRun = (game: Game): void => change(game, (run) => ({ ...run, over: true }));
/** Only for a run that is over. An open one cannot be thrown away. */
export function clearRun(game: Game): void {
  if (readRun(game)?.over) save(game, null);
}
export function setHand(game: Game, dealId: string, boards: Spots[]): void {
  if (readRun(game)?.deal?.id === dealId) settle(game, boards);
}
/** Ends the hand if its time is up. */
export function checkClock(game: Game): void {
  if (readRun(game)?.deal) settle(game);
}

function settle(game: Game, boards?: Spots[]): void {
  const { cards } = game, was = readRun(game)!, now = finish(was, records[cards], Date.now(), boards);
  if (now.run === was) return;
  if (now.records !== records[cards]) writeJson(recordsKey(cards), (records[cards] = now.records));
  save(game, now.run);
}
function change(game: Game, how: (run: Run) => Run): void {
  const run = readRun(game), next = run && how(run);
  if (next && next !== run) save(game, next);
}
function save(game: Game, run: Run | null): void {
  const key = runKey(game);
  if (run) {
    runs.set(key, run);
    writeJson(key, run);
  } else {
    runs.delete(key);
    try { localStorage.removeItem(key); } catch { /* nothing to do */ }
  }
  tell();
}

function load(): void {
  const kept = readJson<Cards>(CHOICE);
  choice = CARDS_OPTIONS.find((cards) => cards === kept) ?? DEFAULT_SETTINGS.cards;
  records = Object.fromEntries(CARDS_OPTIONS.map((cards) => [cards, loadRecords(cards)])) as Record<Cards, Records>;
  runs = new Map();
  for (const mode of ['one', 'two'] as const) for (const cards of CARDS_OPTIONS) {
    const game = { mode, cards }, run = loadRun(game);
    if (run) runs.set(runKey(game), run);
  }
}
function loadRun(game: Game): Run | null {
  const run = readJson<Run>(runKey(game));
  return run?.version === 1 && run.mode === game.mode && Array.isArray(run.done) && (run.deal || run.done.length) ? { ...run, cards: game.cards } : null;
}
function loadRecords(cards: Cards): Records {
  const kept = readJson<Partial<Records>>(recordsKey(cards));
  return { one: { ...NO_RECORDS.one, ...kept?.one }, two: { ...NO_RECORDS.two, ...kept?.two } };
}
const newId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

// The same run open in two tabs: whatever was saved last is the truth, in both.
if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key && !e.key.startsWith('scoop.solo.')) return;
  load();
  tell();
});
