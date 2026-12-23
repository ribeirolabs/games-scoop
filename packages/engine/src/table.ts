import { CODE_ALPHABET, PROTOCOL_VERSION, type ClientMessage, type ErrorCode, type Face, type Phase, type SeatIndex, type Showdown } from '@scoop/protocol';
import {
  emptySpots, isLegalPlacement, MISSED_ROUNDS_BEFORE_GONE, placedCount, rowsFromSpots, SEAT_HELD_SECONDS, settle, SHOWDOWN_SECONDS, SPOT_COUNT,
  STANDINGS_SECONDS, type Entry, type Spots, type TableSettings,
} from '@scoop/rules';
import { DECK, shuffle, type Card, type RandomInt } from 'poker-hands';
import { arrangeForBot } from './bot.ts';
import { isFace } from './messages.ts';

const SECOND = 1000, MINUTE = 60 * SECOND;
/** A hand sent just before the clock ends still counts when it lands this much later. */
export const GRACE_MS = SECOND;
/** A table with nobody there goes after this long. */
export const EMPTY_TABLE_MS = 30 * MINUTE;
/** A table where people are connected but nothing happens goes after this long. */
export const QUIET_TABLE_MS = 6 * 60 * MINUTE;
const TABLE_VERSION = 1;
const SEATS_MAX = 4;

export interface Hand { dealt: Card[]; spots: Spots; set: boolean }

export interface Seat {
  seat: SeatIndex;
  /** Proves who you are when you come back. Only its owner ever sees it. */
  token: string;
  name: string;
  face: Face;
  connected: boolean;
  heldUntil: number | null;
  /** Dropped, and the seat is no longer held. The round stops waiting for them, but they may still come back. */
  lapsed: boolean;
  /** The host has to choose. */
  gone: boolean;
  /** The match goes on without them. */
  out: boolean;
  bot: boolean;
  ready: boolean;
  /** Rounds sat out in a row. */
  missed: number;
  total: number;
  /** Cards this round. null when not dealt in. */
  hand: Hand | null;
}

/** Everything about one table. Plain JSON, so a host can store it anywhere. Holds every card: never send it to anyone. */
export interface Table {
  v: number;
  code: string;
  phase: Phase;
  settings: TableSettings;
  round: number;
  /** Whose table it is. While they are away someone else acts as host: see `hostOf`. */
  owner: SeatIndex | null;
  deadline: number | null;
  /** In seat order. */
  seats: Seat[];
  showdown: Showdown | null;
  expiresAt: number;
}

/** What the engine needs from outside. */
export interface Env { now: number; randomInt: RandomInt }

export type TableEvent =
  /** `seat` is null until this connection has said hello. */
  | { type: 'message'; seat: SeatIndex | null; message: ClientMessage | null }
  /** Nobody is connected to this seat any more. */
  | { type: 'drop'; seat: SeatIndex }
  /** The time `wakeAt` asked for has come. Too early or too often does no harm. */
  | { type: 'wake' };

export interface Step {
  table: Table;
  /** Send everyone their view again. */
  tell: boolean;
  /** Answer this connection only. */
  error: ErrorCode | null;
  /** The connection now plays this seat: send `welcome`, and close any other connection to it. */
  welcome: { seat: SeatIndex; token: string } | null;
  /** The connection left on purpose: close it. */
  left: boolean;
  /** The table is finished with: close everyone and forget it. */
  over: boolean;
}

export function createTable(code: string, settings: TableSettings, { now }: Pick<Env, 'now'>): Table {
  return { v: TABLE_VERSION, code, phase: 'waiting', settings, round: 0, owner: null, deadline: null, seats: [], showdown: null, expiresAt: now + EMPTY_TABLE_MS };
}

/** A stored table, or null when there is none or an older version of the game wrote it. */
export const restoreTable = (stored: unknown): Table | null => ((stored as Table | null)?.v === TABLE_VERSION ? (stored as Table) : null);

/** When to send the next `wake`. */
export function wakeAt(t: Table): number {
  const times = [t.expiresAt];
  if (t.deadline !== null) times.push(endOf(t, t.deadline));
  for (const s of t.seats) if (s.heldUntil !== null && !s.lapsed) times.push(s.heldUntil);
  return Math.min(...times);
}

/** The owner, or while they are away the next player round the table. They get it back if they return in time. */
export function hostOf(t: Table): SeatIndex {
  const owner = t.owner ?? 0;
  const here = t.seats.filter((s) => s.connected && !s.bot).map((s) => s.seat);
  return here.includes(owner) ? owner : (here.find((s) => s > owner) ?? here[0] ?? owner);
}

/** The only way a table changes. The table passed in is left as it was. */
export function step(before: Table, event: TableEvent, env: Env): Step {
  const t = JSON.parse(JSON.stringify(before)) as Table;
  const out: Step = { table: t, tell: false, error: null, welcome: null, left: false, over: false };
  if (event.type === 'wake') wake(t, env, out);
  else if (event.type === 'drop') drop(t, event.seat, env, out);
  else receive(t, event.seat, event.message, env, out);
  if (out.error) return { ...out, table: before, tell: false };
  if (event.type !== 'wake') keep(t, env.now);
  return out;
}

// ---- Messages

function receive(t: Table, from: SeatIndex | null, m: ClientMessage | null, env: Env, out: Step): void {
  if (!m) return refuse(out, 'bad-message');
  // Answered by the host, which has the clock. Nothing to do with the table.
  if (m.type === 'ping') return;
  if (from === null) return m.type === 'hello' ? hello(t, m, env, out) : refuse(out, 'bad-message');
  const me = seatAt(t, from);
  if (!me?.connected) return refuse(out, 'not-allowed');
  const isHost = hostOf(t) === from;

  switch (m.type) {
    case 'hello':
      return refuse(out, 'bad-message');

    case 'ready':
      if (t.phase !== 'waiting') return;
      me.ready = m.ready;
      break;

    case 'settings':
      if (!isHost || t.phase !== 'waiting' || m.settings.seats < t.seats.length) return refuse(out, 'not-allowed');
      t.settings = m.settings;
      break;

    case 'start':
      if (!isHost) return refuse(out, 'not-allowed');
      if (t.phase === 'finished') backToWaiting(t);
      else if (t.phase === 'waiting' && canStart(t)) startMatch(t, env);
      else return refuse(out, 'not-allowed');
      break;

    case 'arrange':
    case 'set': {
      // Late ones are normal when the clock ends. Nothing to complain about.
      if (t.phase !== 'arranging' || m.round !== t.round || !me.hand) return;
      if (!isLegalPlacement(m.spots, me.hand.dealt)) return refuse(out, 'bad-message');
      const placed = placedCount(m.spots);
      if (m.type === 'arrange' ? me.hand.set : placed < SPOT_COUNT) return refuse(out, 'not-allowed');
      const seen = placedCount(me.hand.spots) !== placed || m.type === 'set';
      me.hand = { dealt: me.hand.dealt, spots: m.spots, set: m.type === 'set' };
      if (!seen) return;
      break;
    }

    case 'edit':
      if (t.phase !== 'arranging' || m.round !== t.round || !me.hand) return;
      me.hand.set = false;
      break;

    case 'next':
      if ((t.phase !== 'showdown' && t.phase !== 'standings') || m.round !== t.round || (m.phase ?? t.phase) !== t.phase) return;
      me.ready = true;
      break;

    case 'choose': {
      const them = seatAt(t, m.seat);
      if (!isHost || !them?.gone) return refuse(out, 'not-allowed');
      if (m.choice === 'end-match') finish(t);
      else if (m.choice === 'play-on') playOnWithout(them);
      else botTakes(t, them);
      break;
    }

    case 'leave':
      leave(t, me, env.now);
      out.left = true;
      break;
  }
  out.tell = true;
  advance(t, env);
}

function hello(t: Table, m: Extract<ClientMessage, { type: 'hello' }>, env: Env, out: Step): void {
  if (m.version !== PROTOCOL_VERSION) return refuse(out, 'old-version');
  if (!m.name || !isFace(m.face)) return refuse(out, 'bad-message');
  let me = m.token ? t.seats.find((s) => s.token === m.token) : undefined;
  if (me && (me.bot || me.out)) return refuse(out, 'started');
  if (!me) {
    if (t.phase !== 'waiting') return refuse(out, 'started');
    const free = Array.from({ length: SEATS_MAX }, (_, i) => i).find((i) => !seatAt(t, i));
    if (free === undefined || t.seats.length >= t.settings.seats) return refuse(out, 'full');
    me = {
      seat: free, token: newToken(env.randomInt), name: '', face: m.face, connected: true, heldUntil: null, lapsed: false,
      gone: false, out: false, bot: false, ready: false, missed: 0, total: 0, hand: null,
    };
    t.seats.push(me);
    t.seats.sort((a, b) => a.seat - b.seat);
    t.owner ??= me.seat;
  }
  Object.assign(me, { name: m.name, face: m.face, connected: true, heldUntil: null, lapsed: false, gone: false });
  // The table stopped while everyone was away. Give whoever is back a moment before it goes on.
  if (t.phase === 'standings' && t.deadline === null) t.deadline = env.now + STANDINGS_SECONDS * SECOND;
  out.welcome = { seat: me.seat, token: me.token };
  out.tell = true;
}

/** 130 random bits. */
const newToken = (randomInt: RandomInt): string => Array.from({ length: 26 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

function refuse(out: Step, code: ErrorCode): void {
  out.error = code;
}

// ---- Coming and going

function drop(t: Table, seat: SeatIndex, env: Env, out: Step): void {
  const them = seatAt(t, seat);
  if (!them?.connected || them.bot) return;
  Object.assign(them, { connected: false, heldUntil: env.now + SEAT_HELD_SECONDS * SECOND, lapsed: false });
  out.tell = true;
  advance(t, env);
}

function leave(t: Table, me: Seat, now: number): void {
  if (t.phase === 'waiting') return removeSeat(t, me);
  // Same as a drop that nobody waits for. Until the host chooses, they can still change their mind.
  Object.assign(me, { connected: false, heldUntil: null, lapsed: true, gone: t.phase !== 'finished' });
  handOver(t, me.seat);
  if (t.phase !== 'finished' && !t.seats.some((s) => !s.bot && !s.out && !s.gone)) finish(t);
  // The host gets time to choose, even if the clock was nearly done.
  if (t.phase === 'standings') t.deadline = Math.max(t.deadline ?? 0, now + STANDINGS_SECONDS * SECOND);
}

function removeSeat(t: Table, seat: Seat): void {
  handOver(t, seat.seat);
  t.seats = t.seats.filter((s) => s !== seat);
  if (!t.seats.length) t.owner = null;
}

/** The table gets a new owner for good. */
function handOver(t: Table, from: SeatIndex): void {
  if (t.owner !== from) return;
  const others = t.seats.filter((s) => s.seat !== from && !s.bot && !s.out && !s.gone);
  const best = others.filter((s) => s.connected).length ? others.filter((s) => s.connected) : others;
  t.owner = (best.find((s) => s.seat > from) ?? best[0])?.seat ?? from;
}

// ---- The host's choices

function playOnWithout(seat: Seat): void {
  Object.assign(seat, { gone: false, out: true, heldUntil: null, lapsed: true });
}

function botTakes(t: Table, seat: Seat): void {
  Object.assign(seat, { gone: false, bot: true, connected: true, heldUntil: null, lapsed: false, missed: 0 });
  if (t.phase === 'arranging' && seat.hand && !seat.hand.set) playBot(t, seat);
}

function playBot(t: Table, seat: Seat): void {
  const dealt = seat.hand!.dealt;
  seat.hand = { dealt, spots: arrangeForBot(dealt, t.settings.bonuses), set: true };
}

// ---- A match

const canStart = (t: Table): boolean => t.seats.length >= 2 && t.seats.every((s) => s.connected && (s.ready || s.seat === hostOf(t)));

function startMatch(t: Table, env: Env): void {
  t.owner = hostOf(t);
  for (const s of t.seats) Object.assign(s, { total: 0, missed: 0 });
  t.round = 0;
  deal(t, env);
}

function deal(t: Table, { now, randomInt }: Env): void {
  const deck = shuffle(DECK, randomInt);
  t.phase = 'arranging';
  t.round++;
  t.deadline = now + t.settings.clock * SECOND;
  t.showdown = null;
  for (const s of t.seats) {
    s.ready = false;
    s.hand = s.out ? null : { dealt: deck.splice(0, SPOT_COUNT), spots: emptySpots(), set: false };
    if (s.bot) playBot(t, s);
  }
}

/** Move on if nothing is left to wait for. */
function advance(t: Table, env: Env): void {
  if (t.phase === 'arranging') {
    const waiting = t.seats.some((s) => s.hand && !s.hand.set && (s.connected || (!s.lapsed && !s.gone && !s.out)));
    if (!waiting) reveal(t, env.now);
  } else if (t.phase === 'standings' && !t.seats.some((s) => s.gone) && !enoughLeft(t)) {
    finish(t);
  } else if (t.phase === 'showdown' || t.phase === 'standings') {
    const here = t.seats.filter((s) => s.connected && !s.bot);
    if (here.length && here.every((s) => s.ready)) nextPhase(t, env, false);
  }
}

function nextPhase(t: Table, env: Env, timeIsUp: boolean): void {
  if (t.phase === 'showdown') {
    t.phase = 'standings';
    for (const s of t.seats) s.ready = false;
    t.deadline = env.now + STANDINGS_SECONDS * SECOND;
    return;
  }
  if (t.round >= t.settings.rounds) return finish(t);
  // The next round waits for the host to choose, but not for ever.
  if (t.seats.some((s) => s.gone)) {
    if (!timeIsUp) return;
    for (const s of t.seats) if (s.gone) playOnWithout(s);
  }
  if (!enoughLeft(t)) return finish(t);
  // Nobody to play for. The table waits here until someone is back, or it expires.
  if (!t.seats.some((s) => s.connected && !s.bot)) t.deadline = null;
  else deal(t, env);
}

const enoughLeft = (t: Table): boolean => t.seats.filter((s) => !s.out).length >= 2;

function reveal(t: Table, now: number): void {
  const dealt = t.seats.filter((s) => s.hand);
  const entries = dealt.map((s): Entry => {
    const rows = rowsFromSpots(s.hand!.spots);
    return rows ? { status: 'played', rows } : { status: s.connected ? 'out-of-time' : 'sat-out' };
  });
  const result = settle(entries, { bonuses: t.settings.bonuses });
  t.showdown = {
    seats: dealt.map((s) => s.seat),
    rows: entries.map((e) => (e.status === 'played' ? e.rows : null)),
    result,
    before: dealt.map((s) => s.total),
  };
  dealt.forEach((s, i) => {
    s.total += result.players[i]!.points;
    s.missed = entries[i]!.status === 'sat-out' ? s.missed + 1 : 0;
    if (s.missed >= MISSED_ROUNDS_BEFORE_GONE && !s.out) s.gone = true;
    s.hand = null;
  });
  for (const s of t.seats) s.ready = false;
  t.phase = 'showdown';
  t.deadline = now + SHOWDOWN_SECONDS * SECOND;
}

function finish(t: Table): void {
  t.phase = 'finished';
  t.deadline = null;
  for (const s of t.seats) Object.assign(s, { hand: null, gone: false, ready: false });
}

/** Play again: same people, back in the waiting room, points at zero. */
function backToWaiting(t: Table): void {
  t.owner = hostOf(t);
  t.seats = t.seats.filter((s) => !s.bot && !s.out && (s.connected || !s.lapsed));
  for (const s of t.seats) Object.assign(s, { ready: false, missed: 0, total: 0 });
  Object.assign(t, { phase: 'waiting', round: 0, showdown: null, deadline: null });
}

// ---- Time

function wake(t: Table, env: Env, out: Step): void {
  if (env.now >= t.expiresAt) {
    out.over = true;
    return;
  }
  for (const s of [...t.seats]) {
    if (s.heldUntil === null || s.lapsed || env.now < s.heldUntil) continue;
    out.tell = true;
    s.lapsed = true;
    if (t.phase === 'waiting') removeSeat(t, s);
    else handOver(t, s.seat);
  }
  if (out.tell) advance(t, env);
  if (t.deadline !== null && env.now >= endOf(t, t.deadline)) {
    out.tell = true;
    if (t.phase === 'arranging') reveal(t, env.now);
    else nextPhase(t, env, true);
  }
}

const endOf = (t: Table, deadline: number): number => deadline + (t.phase === 'arranging' ? GRACE_MS : 0);

/** Push the end of the table's life back. In big steps, so the host rarely has to move its alarm. */
function keep(t: Table, now: number): void {
  const until = now + (t.seats.some((s) => s.connected && !s.bot) ? QUIET_TABLE_MS : EMPTY_TABLE_MS);
  if (until < t.expiresAt || until > t.expiresAt + 10 * MINUTE) t.expiresAt = until;
}

export const seatAt = (t: Table, seat: SeatIndex): Seat | undefined => t.seats.find((s) => s.seat === seat);
