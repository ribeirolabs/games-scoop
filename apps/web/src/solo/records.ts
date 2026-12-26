import { useSyncExternalStore } from 'react';
import { CARDS_BEFORE, CARDS_OPTIONS, DEFAULT_SETTINGS, drawNew, hasSpecials, offer, SPECIAL_MODES, type Cards, type SpecialMode, type Spots } from '@scoop/rules';
import { readRun as readOpenRun } from '@scoop/player';
import { DECK, shuffle, type Card } from 'poker-hands';
import { readJson, writeJson } from '../settings.ts';
import { countRun } from '../xp/store.ts';
import type { HandOrder } from '../contracts.ts';
import { arrange, count, deal, endTurn, finish, forgetBests, GAMES, giveUp, isOpen, OPEN_CARDS, isLast, keepHand, lengthOf, newRun, NO_RECORDS, type Game, type Mode, type Records, type Run } from './run.ts';
import { goOn, keep, pick, play, playOpen, seenIn, swap, tryAgain, type Chance, type Picked } from './sleeve.ts';

/**
 * Runs and records as kept on the device. Every change is saved before anything is drawn.
 * More cards make better hands, so each number of cards has its own records and its own open run. The names without a
 * number are from when there were only 13, and still belong to 13.
 */
const CHOICE = 'scoop.solo.cards';
const nameFor = (name: string, cards: Cards) => (cards === CARDS_BEFORE ? name : `${name}.${cards}`);
const recordsKey = (cards: Cards) => nameFor('scoop.solo.records', cards);
/**
 * Everything of runs with special cards has names of its own: a tab or an installed copy from before them writes the
 * others whole, without what it does not know.
 */
const specialKey = (mode: SpecialMode, cards: Cards) => nameFor(`scoop.solo.records.${mode}`, cards);
const SLEEVES_WAITING = 'scoop.solo.waiting.sleeve';
/** The games that can be played with special cards, and as which mode. */
export const WITH_SPECIALS = { one: 'sleeve', open: 'opensleeve' } as const satisfies Partial<Record<Mode, SpecialMode>>;
type Choosable = keyof typeof WITH_SPECIALS;
/** Which of them were last started with special cards. */
const SPECIAL = 'scoop.solo.special';
/** Open runs that wait for the one in their place to end. They come from another device: here there is one at a time. */
const WAITING = 'scoop.solo.waiting';
/** When each game was last opened on this device. The newest is on the big button of "Play alone". */
const PLAYED = 'scoop.solo.played';
const playedKey = ({ mode, cards }: Game) => `${mode}.${cards}`;
/** How often the records were reset. */
const RESETS = 'scoop.solo.resets';
const runKey = ({ mode, cards }: Game) => nameFor(`scoop.solo.run.${mode}`, cards);

let records: Record<Cards, Records>, runs: Map<string, Run>, waiting: Run[], resets: number, choice: Cards, special: Choosable[], played: Record<string, number>;
let changes = 0;
load();
const listeners = new Set<() => void>();
const tell = () => { changes++; for (const l of listeners) l(); };

/** The player's records with this many cards. null where there is none yet. */
export const readRecords = (cards: Cards): Records => records[cards];
export const useRecords = (cards: Cards): Records => useSyncExternalStore(onSolo, () => readRecords(cards));
/** Whether there is any record to reset, with any number of cards. */
export const useAnyRecords = (): boolean => useSyncExternalStore(onSolo, hasRecords);
export const hasRecords = (): boolean => Object.values(records).some((all) => Object.values(all).some((kind) => Object.values(kind).some((n) => n !== null)));
/** Every solo record goes, for good. Open runs keep their cards and points, and start new records from here. */
export function resetRecords(): void {
  writeJson(RESETS, ++resets);
  keepWaiting(waiting.map(forgetBests));
  for (const cards of CARDS_OPTIONS) {
    records[cards] = NO_RECORDS;
    remove(recordsKey(cards));
    for (const mode of SPECIAL_MODES) remove(specialKey(mode, cards));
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
/** With or without special cards, as last played. */
export const useSpecial = (game: Choosable): boolean => useSyncExternalStore(onSolo, () => special.includes(game));
export function chooseSpecial(game: Choosable, on: boolean): void {
  writeJson(SPECIAL, (special = [...special.filter((g) => g !== game), ...(on ? [game] : [])]));
  tell();
}
/** How far a run that was left open has got, for a "Carry on" button. null when the next one starts fresh. */
export function runInProgress(game: Game): { hand: number; of: number } | null {
  const run = readRun(game);
  return run && !run.over ? { hand: run.done.length + (run.deal || run.sleeve?.win ? 1 : 0), of: lengthOf(game.mode) } : null;
}
/** Which run an address without a number of cards is about: the open one, and otherwise the player's choice. Those addresses are older than the choice. */
export const cardsFor = (mode: Mode): Cards => isOpen(mode) ? OPEN_CARDS : [choice, ...CARDS_OPTIONS].find((cards) => runInProgress({ mode, cards })) ?? choice;

export const readRun = (game: Game): Run | null => runs.get(runKey(game)) ?? null;
export function onSolo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Drawn again after every change to a run or a record, for what looks at many of them. */
export const useSolo = (): number => useSyncExternalStore(onSolo, () => changes);
/** The game opened last comes first. Those from before that was kept, and from another device, follow, the last choice first. */
function newestFirst(games: readonly Game[]): Game[] {
  const chosen = ({ mode, cards }: Game) => Number(isOpen(mode) || cards === choice) + Number(hasSpecials(mode) === special.includes(isOpen(mode) ? 'open' : 'one'));
  return [...games].sort((a, b) => (played[playedKey(b)] ?? 0) - (played[playedKey(a)] ?? 0) || chosen(b) - chosen(a));
}
/** The runs that can be carried on, in these games. */
export const openGames = (modes: readonly Mode[]): Game[] => newestFirst(GAMES.filter((game) => modes.includes(game.mode) && runInProgress(game)));
/** What one tap in "Play alone" starts or carries on. An open run goes first. null when nothing was ever played. */
export function lastGame(): Game | null {
  const [last] = newestFirst(GAMES.filter((game) => played[playedKey(game)]));
  if (last && runInProgress(last)) return last;
  const [open] = openGames(GAMES.map(({ mode }) => mode));
  return open ?? last ?? newestFirst(GAMES.filter(({ mode, cards }) => Object.values(records[cards][mode]).some((n) => n !== null)))[0] ?? null;
}

/** Leaves an open run as it is, or deals the first hand of a new one. */
export function openRun(game: Game): void {
  // Never before the last one, also when the clock of the device was put back.
  played = { ...played, [playedKey(game)]: Math.max(Date.now(), ...Object.values(played).map((at) => at + 1)) };
  writeJson(PLAYED, played);
  if (!readRun(game)) save(game, deal(newRun(game, newId()), shuffle(DECK)));
}
/** Special cards may come first. What they are is drawn and kept here, before anyone sees them. */
export function nextHand(game: Game): void {
  settle(game, (run) => (run.sleeve ? goOn(run, chanceFor(game)) : deal(run, shuffle(DECK))));
}
const chanceFor = ({ mode, cards }: Game): Chance => ({ offer: () => offer(mode as SpecialMode, cards), shuffled: () => shuffle(DECK) });
/** Going on makes the last result final, if it was not yet. */
function settle(game: Game, how: (run: Run) => Run): void {
  const was = readRun(game), next = was && how(was);
  if (!next || next === was) return;
  if (was.sleeve) putRecords(game.cards, count(was, records[game.cards]));
  save(game, next);
  if (was.sleeve) countRun(next);
}
export const pickSpecial = (game: Game, at: number): void => change(game, (run) => pick(run, at));
export const keepSpecial = (game: Game, away: number | null): void => change(game, (run) => keep(run, away, chanceFor(game)));
export const playSpecial = (game: Game, dealId: string, at: number): void => change(game, (run) => play(run, dealId, at));
/** The new cards are kept before they are shown, so there is no second draw. */
export const swapCards = (game: Game, dealId: string, at: number, cards: readonly Card[]): void => change(game, (run) => swap(run, dealId, at, cards, drawNew(cards.length, seenIn(run))));
/** Open face. What is drawn or comes back is kept before it is shown, too. */
export const playOpenSpecial = (game: Game, dealId: string, at: number, picked: Picked): void => change(game, (run) => playOpen(run, dealId, at, picked, (n) => drawNew(n, seenIn(run))));
export const againWith = (game: Game, at: number): void => change(game, (run) => tryAgain(run, at));
export const moveCards = (game: Game, dealId: string, boards: Spots[]): void => change(game, (run) => arrange(run, dealId, boards));
/** Open face: the turn is over and the next cards come. */
export const setTurn = (game: Game, dealId: string, spots: Spots): void => change(game, (run) => endTurn(run, dealId, spots));
export const moveHand = (game: Game, dealId: string, hand: HandOrder): void => change(game, (run) => keepHand(run, dealId, hand));
export const endRun = (game: Game): void => settle(game, (run) => ({ ...run, over: true }));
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
  putRecords(cards, now.records);
  save(game, now.run);
  countRun(now.run);
}

function putRecords(cards: Cards, next: Records): void {
  const was = records[cards], plain = (all: Records) => Object.fromEntries(Object.entries(all).filter(([mode]) => !hasSpecials(mode)));
  if (!same(plain(next), plain(was))) writeJson(recordsKey(cards), plain(next));
  for (const mode of SPECIAL_MODES) if (!same(next[mode], was[mode])) writeJson(specialKey(mode, cards), next[mode]);
  records[cards] = next;
}

/** What other devices may know: every open run, the ones on the table first. */
export interface Solo { resets: number; records: Record<Cards, Records>; runs: Run[] }
export const keptSolo = (): Solo => ({ resets, records, runs: [...runs.values(), ...waiting].filter((run) => !isLast(run)) });
/** All of it, from another device and this one together. The first run in the list for each game is the one to carry on. */
export function putSolo(next: Solo): void {
  const all = next.resets > resets ? next.runs.map(forgetBests) : next.runs, left = new Set(all);
  if (next.resets !== resets) writeJson(RESETS, (resets = next.resets));
  for (const cards of CARDS_OPTIONS) {
    // Always a new one, so that every screen looks again.
    putRecords(cards, { ...next.records[cards] });
  }
  for (const game of GAMES) {
    const was = readRun(game);
    // The end of a run stays until you have seen it.
    if (was && isLast(was)) {
      // Its last hand can still be tried again, and then others have it as it was before.
      for (const run of left) if (run.id === was.id) left.delete(run);
      continue;
    }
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
  for (const [key, runs] of [[WAITING, next.filter((run) => !run.sleeve)], [SLEEVES_WAITING, next.filter((run) => run.sleeve)]] as const) {
    if (runs.length) writeJson(key, runs);
    else remove(key);
  }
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
  const count = readJson<number>(RESETS), others = [WAITING, SLEEVES_WAITING].flatMap((key) => { const all = readJson<unknown[]>(key); return Array.isArray(all) ? all : []; });
  const on = readJson<unknown>(SPECIAL);
  special = Array.isArray(on) ? (Object.keys(WITH_SPECIALS) as Choosable[]).filter((g) => on.includes(g)) : [];
  const when = readJson<Record<string, unknown>>(PLAYED);
  played = Object.fromEntries(GAMES.map(playedKey).flatMap((key) => { const at = when?.[key]; return typeof at === 'number' && at > 0 && Number.isFinite(at) ? [[key, at]] : []; }));
  resets = Number.isSafeInteger(count) && count! > 0 ? count! : 0;
  waiting = others.map(readOpenRun).filter((run) => run !== null);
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
  if ((kept?.version !== 1 && kept?.version !== 2) || kept.mode !== game.mode || !Array.isArray(kept.done) || !(kept.deal || kept.done.length) || hasSpecials(game.mode) !== !!kept.sleeve) return null;
  const { seen: _, ...run } = kept;
  if (!run.deal) return { ...run, cards: game.cards };
  const { deadline: __, ...deal } = run.deal;
  return { ...run, cards: game.cards, deal };
}
function loadRecords(cards: Cards): Records {
  const kept = readJson<Partial<Records>>(recordsKey(cards));
  const special = (mode: SpecialMode) => ({ ...NO_RECORDS[mode], ...readJson<Partial<Records[SpecialMode]>>(specialKey(mode, cards)) });
  return { one: { ...NO_RECORDS.one, ...kept?.one }, two: { ...NO_RECORDS.two, ...kept?.two }, open: { ...NO_RECORDS.open, ...kept?.open }, sleeve: special('sleeve'), opensleeve: special('opensleeve') };
}
const newId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

// The same run open in two tabs: whatever was saved last is the truth, in both.
if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key && !e.key.startsWith('scoop.solo.')) return;
  load();
  tell();
});
