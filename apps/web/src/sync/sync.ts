import { useSyncExternalStore } from 'react';
import { CARDS_OPTIONS, type Cards } from '@scoop/rules';
import { further, hasEnded, HANDS_AT_ONCE, isPlayerCode, merge, news, NOTHING, own, readSave, shortKey, type OpenRun, type Save, type Stamped, type Value } from '@scoop/player';
import { onPlayer } from '../screens/player.ts';
import { onSettings, readJson, writeJson } from '../settings.ts';
import { keptSolo, onSolo, putSolo, readRun } from '../solo/records.ts';
import { isLast, NO_RECORDS, type Game, type Records } from '../solo/run.ts';
import { addExperience, keptExperience, onExperience } from '../xp/store.ts';
import { levelOf } from '../xp/xp.ts';
import { PlayerError, playerServer, type PlayerServer } from './server.ts';
import { SHARED } from './shared.ts';

/**
 * The same player on more than one device, once they use a code.
 *
 * The game keeps everything where it always did, and knows nothing of this. `local` writes what is there as a Save,
 * `there` is what the server is known to have, and `news` between the two is what to send. `apply` puts them together and
 * into the game. All of that can be repeated and come in any order (packages/player), so a lost answer or two tabs do no harm.
 *
 * It talks after a change, on coming back to the page and when the network returns. Never on a clock of its own.
 */
interface Link {
  version: 1;
  code: string;
  /** The server's clock less this one. */
  ahead: number;
  /** The settings as last agreed, and what this device made of each: it may not know a newer card back, and then keeps its own. */
  set: Record<string, Stamped>;
  mine: Record<string, Value>;
  last: Record<string, Stamped<number>>;
  /** When each open run was last touched, and a mark of what it was then. */
  runs: Record<string, { at: number; mark: string }>;
}
const KEY = 'scoop.sync';
const SOON = 3_000, MOVES = 60_000, RETRY = [5_000, 15_000, 60_000, 300_000], BACK = 10_000, ELSEWHERE = 20_000;

export type Line = 'ok' | 'sending' | 'waiting' | 'full';
export interface SyncState { code: string | null; line: Line; /** The saved copy is gone, deleted from another device or after a year. */ gone: boolean }

let server: PlayerServer | null = playerServer((import.meta as { env?: { VITE_SERVER_URL?: string } }).env?.VITE_SERVER_URL);
let link: Link | null = readLink();
let state: SyncState = { code: link?.code ?? null, line: 'sending', gone: !link && !!readJson<{ gone?: boolean }>(KEY)?.gone };
/** null until the server has answered once. Then the last `rev` it told. */
let there: Save | null = null, rev = 0;
/** A game is on screen: nothing from elsewhere goes in until it is over. */
let held = false;
/** The saved copy went during a game. */
let goneWhileHeld = false;
/** The game is being told what to keep, and says so. Not a change by the player. */
let applying = false;
let running: Promise<void> | null = null, again = false, failed = 0, talked = 0;
const listeners = new Set<() => void>();

export const canShare = (): boolean => server !== null;
export const syncState = (): SyncState => state;
export function onSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useSync = (): SyncState => useSyncExternalStore(onSync, syncState);
function tell(change: Partial<SyncState> = {}): void {
  state = { ...state, ...change };
  for (const l of listeners) l();
}

// ---- This device

const now = (): number => Math.max(0, Date.now() + (link?.ahead ?? 0));
/** Later than what it replaces, whatever the clock says. */
const after = (...seen: (Stamped | { at: number } | undefined)[]): number => Math.round(Math.max(now(), ...seen.map((s) => (s ? s.at + 1 : 0))));
const markOf = (run: unknown): string => shortKey(JSON.stringify(run));

function readLink(): Link | null {
  const kept = readJson<Link>(KEY);
  return kept?.version === 1 && isPlayerCode(kept.code) && [kept.set, kept.mine, kept.last, kept.runs].every((part) => part && typeof part === 'object') ? kept : null;
}
const keep = (): void => writeJson(KEY, link);

/** The server's copy of an open run, with special cards or without. */
const theirsOf = (id: string): OpenRun | undefined => there ? (own(there.runs, id) ?? own(there.sleeves, id)) : undefined;

/** Finds what the player changed since the last look, and stamps it. `at` for a device that has just joined. */
function look({ settings = false, at }: { settings?: boolean; at?: (value: Value | null, fallback?: Value) => number } = {}): boolean {
  // Another tab may have stamped the same change already.
  link = readLink() ?? link;
  if (!link) return false;
  const before = JSON.stringify(link);
  if (settings) for (const [name, shared] of Object.entries(SHARED)) {
    const value = shared.get(), known = own(link.set, name);
    if (own(link.mine, name) === value) continue;
    // Shared since an update, and never changed by anyone: whoever did choose something wins.
    const first = !known && own(link.mine, name) === undefined;
    link.set[name] = { at: at ? at(value, shared.fallback) : first ? Number(value !== shared.fallback) : after(known, there?.set[name]), value };
    link.mine[name] = value;
  }
  const { records, runs } = keptSolo(), touched: Link['runs'] = {}, last: Link['last'] = {};
  for (const run of runs) {
    const mark = markOf(run), was = own(link.runs, run.id);
    touched[run.id] = was?.mark === mark ? was : { at: at ? at(null) : after(was, theirsOf(run.id)), mark };
  }
  link.runs = touched;
  for (const cards of CARDS_OPTIONS) {
    const value = records[cards].two.lastRun, was = own(link.last, String(cards));
    if (value !== null) last[cards] = was?.value === value ? was : { at: at ? at(null) : after(was, there?.solo.last[cards]), value };
  }
  link.last = last;
  if (JSON.stringify(link) === before) return false;
  keep();
  return true;
}

/** Everything on this device, as a Save. What the server would not take stays out of it, and stays here. */
function local(): Save {
  const { hands, told, toldRooms } = keptExperience(), { resets, records, runs } = keptSolo(), best: Record<string, number> = {};
  for (const cards of CARDS_OPTIONS) for (const [name, n] of Object.entries(bestsOf(records[cards]))) if (n !== null) best[`${cards}.${name}`] = n;
  const open = (sleeve: boolean) => Object.fromEntries(runs.filter((run) => !!run.sleeve === sleeve).map((run) => [run.id, { at: link!.runs[run.id]?.at ?? 0, run }]));
  const all = { set: link!.set, hands, told: { back: told, room: toldRooms }, solo: { resets, best, last: link!.last }, runs: open(false), sleeves: open(true) };
  return readSave(all, Infinity, true) ?? NOTHING;
}
const bestsOf = ({ one, two, open, sleeve, opensleeve }: Records) => ({ 'one.hand': one.bestHand, 'one.run': one.bestRun, 'two.round': two.bestRound, 'open.hand': open.bestHand, 'open.run': open.bestRun, 'sleeve.hand': sleeve.bestHand, 'sleeve.run': sleeve.bestRun, 'opensleeve.hand': opensleeve.bestHand, 'opensleeve.run': opensleeve.bestRun });

/** Puts what the server has and what is here together, into the game. */
function apply(): void {
  if (!link || !there) return;
  const { set, hands, told, solo, runs, sleeves } = merge(local(), there);
  applying = true;
  for (const [name, one] of Object.entries(set)) {
    const was = own(link.set, name), shared = own(SHARED, name);
    if (was?.at === one.at && was.value === one.value) continue;
    link.set[name] = one;
    if (!shared) continue;
    if (shared.ok(one.value) && shared.get() !== one.value) shared.put(one.value);
    link.mine[name] = shared.get();
  }
  addExperience(hands, own(told, 'back'), own(told, 'room'));
  const open = [...Object.values(runs), ...Object.values(sleeves)].sort((a, b) => b.at - a.at || (a.run.id < b.run.id ? 1 : -1));
  link.runs = Object.fromEntries(open.map(({ at, run }) => [run.id, { at, mark: markOf(run) }]));
  link.last = solo.last;
  // First, so that another tab that hears of the new runs finds them stamped.
  keep();
  const records = Object.fromEntries(CARDS_OPTIONS.map((cards): [Cards, Records] => {
    const best = (name: string) => own(solo.best, `${cards}.${name}`) ?? null;
    return [cards, { one: { bestHand: best('one.hand'), bestRun: best('one.run') }, two: { bestRound: best('two.round'), lastRun: own(solo.last, String(cards))?.value ?? NO_RECORDS.two.lastRun }, open: { bestHand: best('open.hand'), bestRun: best('open.run') }, sleeve: { bestHand: best('sleeve.hand'), bestRun: best('sleeve.run') }, opensleeve: { bestHand: best('opensleeve.hand'), bestRun: best('opensleeve.run') } }];
  })) as Record<Cards, Records>;
  putSolo({ resets: solo.resets, records, runs: open.map(({ run }) => run) });
  applying = false;
  look();
}

// ---- The server

/** One exchange. false when it did not work out. */
async function talk(sent: Save | null, last = false): Promise<boolean> {
  const code = link!.code;
  try {
    const answer = await server!.sync({ code, since: there ? rev : 0, save: sent }, last);
    if (link?.code !== code) return false;
    link.ahead = answer.now - Date.now();
    believe(answer.now);
    const got = readSave(answer.save, Infinity, true) ?? NOTHING;
    there = merge(sent ? merge(there ?? NOTHING, sent) : (there ?? NOTHING), got);
    rev = Math.max(rev, answer.rev);
    failed = 0;
    talked = Date.now();
    bringIn();
    tell();
    return true;
  } catch (error) {
    if (link?.code !== code) return false;
    const why = error instanceof PlayerError ? error.code : 'no-signal';
    if (why === 'no-player') drop(true);
    // Ask again from the start: the answer brings the right time, and what the server really has.
    if (why === 'bad-message') { there = null; rev = 0; }
    failed = why === 'too-many-tries' ? Math.max(3, failed + 1) : failed + 1;
    if (link) tell({ line: why === 'full' ? 'full' : 'waiting' });
    return false;
  }
}
/** A stamp from the future is this clock having been wrong. */
function believe(time: number): void {
  for (const one of [...Object.values(link!.set), ...Object.values(link!.last), ...Object.values(link!.runs)]) if (one.at > time + 60_000) one.at = time;
  keep();
}

/** Now, or right after what is under way. */
export function sync(): Promise<void> {
  again = true;
  return (running ??= (async () => {
    let refused = false;
    while (again && link && server) {
      again = false;
      const first = !there, sent = first ? null : news(local(), there!, HANDS_AT_ONCE);
      if (!(await talk(sent))) {
        // Most likely this clock was changed since the last answer. The next one brings the right time.
        if (refused || !sent || there || !link) break;
        refused = again = true;
        continue;
      }
      // The first answer says what is missing there. A long list goes in pieces.
      if (first || (sent && Object.keys(sent.hands).length >= HANDS_AT_ONCE)) again = !!there && !!news(local(), there);
    }
  })().finally(() => { running = null; plan(); }));
}

let looking: ReturnType<typeof setTimeout> | undefined, timer: ReturnType<typeof setTimeout> | undefined, due = Infinity;
/** What is already due sooner stays, so someone who never stops moving cards does not put it off. */
function sendIn(ms: number): void {
  if (Date.now() + ms >= due) return;
  clearTimeout(timer);
  due = Date.now() + ms;
  timer = setTimeout(() => { due = Infinity; if (isSeen()) void sync(); }, ms);
}
function forgetTimers(): void {
  clearTimeout(looking);
  clearTimeout(timer);
  looking = undefined;
  due = Infinity;
}
/** When to send what is not there yet. */
function plan(): void {
  if (!link || running) return;
  const sent = there && news(local(), there);
  if (there && !sent) { if (!failed) tell({ line: 'ok' }); return; }
  if (state.line === 'full') return; // until the game is opened again
  if (failed) return sendIn(RETRY[Math.min(failed, RETRY.length) - 1]!);
  tell({ line: 'sending' });
  if (sent && held && onlyMoves(sent)) return sendIn(MOVES);
  sendIn(SOON);
}
/** Cards moved in a hand that is there already. That can wait until the player puts the device down. */
const onlyMoves = ({ set, hands, told, solo, runs, sleeves }: Save): boolean =>
  !Object.keys(set).length && !Object.keys(hands).length && !Object.keys(told).length && solo === NOTHING.solo
  && Object.entries(runs).every(([id, { run }]) => { const known = own(there!.runs, id)?.run; return known?.done.length === run.done.length && known.deal?.id === run.deal?.id && known.deal?.turn === run.deal?.turn; })
  && Object.entries(sleeves).every(([id, { run }]) => own(there!.sleeves, id)?.run.sleeve!.step === run.sleeve!.step);

const isSeen = (): boolean => typeof document === 'undefined' || document.visibilityState !== 'hidden';

function changed(settings: boolean): void {
  if (applying || !link) return;
  look({ settings });
  if (state.line === 'ok') tell({ line: 'sending' });
  // Not at once: cards are moving, and the list of hands can be long.
  looking ??= setTimeout(() => { looking = undefined; plan(); }, 500);
}
onSolo(() => changed(false));
onExperience(() => changed(false));
onSettings(() => changed(true));
onPlayer(() => changed(true));

/** Called once, when the game opens. */
export function startSync(): void {
  look({ settings: true });
  void sync();
  document.addEventListener('visibilitychange', () => { claim(); if (isSeen()) back(BACK); else away(); });
  addEventListener('online', () => void (link && sync()));
  addEventListener('hashchange', () => back(ELSEWHERE));
}
/** The player is here again, or went to another page. */
function back(quiet: number): void {
  if (link && Date.now() - talked > quiet) void sync();
}
/** Perhaps for good. Does not wait for what is under way, which may never come back. */
export async function away(): Promise<void> {
  look();
  const sent = link && server && there && news(local(), there, HANDS_AT_ONCE);
  if (sent) await talk(sent, true);
}

if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== KEY) return;
  const was = link?.code ?? null;
  link = readLink();
  const code = link?.code ?? null;
  if (code === was) return;
  there = null;
  rev = failed = 0;
  forgetTimers();
  tell({ code, line: 'sending', gone: !code && !!readJson<{ gone?: boolean }>(KEY)?.gone });
  if (code) void sync();
});

// ---- While playing

/** Whether a game is on screen. What came in meanwhile goes in when it no longer is. */
export function hold(on: boolean): void {
  if (held === on) return;
  held = on;
  claim();
  if (!on) bringIn();
}
/**
 * Tabs of one browser share what is kept, so one of them must not bring something in while a game is on screen in another.
 * A lock says so, which the browser lets go of when a tab closes. A tab nobody sees has no hand on the table. Without
 * locks (a page that is not on https), each tab looks after itself.
 */
const LOCK = 'scoop.playing', locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
let letGo: (() => void) | null = null;
function claim(): void {
  const playing = held && isSeen();
  if (!locks || playing === !!letGo) return;
  if (!playing) { letGo!(); letGo = null; return; }
  const over = new Promise<void>((done) => { letGo = done; });
  void locks.request(LOCK, { mode: 'shared' }, () => over);
}
let queued = false;
/** Into the game, as soon as no tab is playing. */
function bringIn(): void {
  const go = () => {
    queued = false;
    if (held) return;
    apply();
    if (goneWhileHeld) drop(true);
    tell();
    plan();
  };
  if (held || queued) return;
  if (!locks) return go();
  queued = true;
  void locks.request(LOCK, go);
}
/** What the other device did with the run on screen: went on with it, or finished it. */
export function overtaken(game: Game): 'further' | 'ended' | null {
  const run = readRun(game), mine = run && link && own(link.runs, run.id);
  if (!run || !mine || !there || isLast(run)) return null;
  if (hasEnded(there.hands, run.id)) return 'ended';
  const theirs = theirsOf(run.id), ours = { at: mine.at, run };
  return theirs && markOf(theirs.run) !== mine.mark && further(ours, theirs) === theirs ? 'further' : null;
}
export const useOvertaken = (game: Game): 'further' | 'ended' | null => useSyncExternalStore(onSync, () => overtaken(game));
/** The player asked for it, in the middle of a hand. */
export const catchUp = (): void => { apply(); tell(); };

// ---- The code

const fresh = (code: string, time: number): Link => ({ version: 1, code, ahead: time - Date.now(), set: {}, mine: {}, last: {}, runs: {} });

export async function createCode(): Promise<void> {
  const { code, now: time } = await server!.create();
  link = fresh(code, time);
  keep();
  there = NOTHING;
  rev = 1;
  failed = 0;
  look({ settings: true, at: () => time });
  tell({ code, line: 'sending', gone: false });
  await sync();
}

/** Whose code it is. Joins nothing. */
export interface Found { code: string; name: string; face: string; level: number; save: Save; rev: number; now: number }
export async function findPlayer(code: string): Promise<Found> {
  const answer = await server!.sync({ code, since: 0, save: null }, false), save = readSave(answer.save, Infinity, true) ?? NOTHING;
  const text = (name: string) => { const value = own(save.set, name)?.value; return typeof value === 'string' ? value : ''; };
  return { code, name: text('name'), face: text('face'), level: levelOf(Object.values(save.hands).reduce((a, b) => a + b, 0)).level, save, rev: answer.rev, now: answer.now };
}
/** The two become one. Name, face and card back come from the code, and its open runs go first. */
export async function join(found: Found): Promise<void> {
  if (link) return;
  link = fresh(found.code, found.now);
  there = found.save;
  rev = found.rev;
  failed = 0;
  applying = true;
  // The records here were never reset by this player. They count from the last reset there.
  putSolo({ ...keptSolo(), resets: found.save.solo.resets });
  applying = false;
  look({ settings: true, at: (value, fallback) => (value !== null && value === fallback ? 0 : 1) });
  keep();
  bringIn();
  tell({ code: found.code, line: 'sending', gone: false });
  await sync();
}

/** Everything stays as it is on this device. */
export function stopSync(): void {
  void away(); // the others may as well have it
  drop(false);
}
export async function deleteSaved(): Promise<void> {
  try {
    await server!.erase(link!.code);
  } catch (error) {
    if (!(error instanceof PlayerError && error.code === 'no-player')) throw error;
  }
  drop(false);
}
function drop(gone: boolean): void {
  if (gone && !goneWhileHeld) { goneWhileHeld = true; return bringIn(); }
  goneWhileHeld = false;
  // What came in while a game was on screen is the player's too.
  apply();
  link = null;
  there = null;
  rev = 0;
  forgetTimers();
  writeJson(KEY, gone ? { gone } : null);
  tell({ code: null, line: 'sending', gone });
}

/** For tests: another server. */
export function useServer(next: PlayerServer | null): void { server = next; }
