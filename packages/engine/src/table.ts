import { CODE_ALPHABET, PROTOCOL_VERSION, type ClientMessage, type ErrorCode, type Face, type Phase, type SeatIndex, type Showdown } from '@scoop/protocol';
import {
  CARDS_BEFORE, cardsEach, DEFAULT_SETTINGS, emptySpots, isLegalPlacement, MIN_PLAYERS, placedCount, rowsFromSpots, SEAT_HELD_SECONDS, settle, SHOWDOWN_SECONDS, SPOT_COUNT,
  STANDINGS_SECONDS, type Entry, type Spots, type TableSettings,
} from '@scoop/rules';
import { DECK, shuffle, type Card, type RandomInt } from 'poker-hands';
import { count, newTally, type Tally } from './facts.ts';
import { isFace } from './messages.ts';
import { arrangeOpen, dealOpen, giveUp, nextHands, nextTurn, runOut, type OpenPart } from './open.ts';

const SECOND = 1000, MINUTE = 60 * SECOND;
/** A hand sent just before the clock ends still counts when it lands this much later. */
export const GRACE_MS = SECOND;
/** A table with nobody there goes after this long. */
export const EMPTY_TABLE_MS = 30 * MINUTE;
/** A table where people are connected but nothing happens goes after this long. */
export const QUIET_TABLE_MS = 6 * 60 * MINUTE;
const TABLE_VERSION = 1;
const SEATS_MAX = 4;

/** `open` is there in open face. `dealt` is then only what its owner may know: see `open.ts`. */
export interface Hand { dealt: Card[]; spots: Spots; set: boolean; open?: OpenPart }

export interface Seat {
  seat: SeatIndex;
  /** Proves who you are when you come back. Only its owner ever sees it. */
  token: string;
  name: string;
  face: Face;
  connected: boolean;
  /** Set while a dropped seat is held. */
  heldUntil: number | null;
  /** Not in the game for now: nobody waits for them and they get no cards. They keep their seat and points. */
  away: boolean;
  /** Away, connected, and asked to be dealt in again. */
  returning: boolean;
  ready: boolean;
  total: number;
  /** For the facts at the end. Set when a match starts, so a table stored before this existed has none until its next match. */
  tally?: Tally;
  /** Cards this round. null when not dealt in. The ones not placed never leave the server, except to their owner. */
  hand: Hand | null;
  /** Their game knows open face. */
  knowsOpen?: boolean;
  /** The next hand of open face they are dealt is in Fantasyland. */
  fantasy?: boolean;
}

/** Everything about one table. Plain JSON, so a host can store it anywhere. Holds every card: never send it to anyone. */
export interface Table {
  v: number;
  code: string;
  phase: Phase;
  settings: TableSettings;
  round: number;
  /** Whose table it is. While their seat is held someone else acts as host: see `hostOf`. null while nobody is seated. */
  owner: SeatIndex | null;
  /** null in `standings` means the match has stopped: too few players to deal. No clock runs. */
  deadline: number | null;
  /** In seat order. */
  seats: Seat[];
  /** null in `standings` when the match stopped in a round that was called off. */
  showdown: Showdown | null;
  /** Open face: who deals, and whose turn it is. The dealer stays when the round is over, so that the next one is after them. */
  dealer?: SeatIndex;
  turn?: SeatIndex | null;
  /** How many times cards were dealt, over all matches. */
  deals?: number;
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

/**
 * A stored table, or null when there is none or an older version of the game wrote it.
 * One from before the choice of cards was dealing 13, and goes on doing so. No new TABLE_VERSION for that: it would end every match being played.
 */
export function restoreTable(stored: unknown): Table | null {
  const t = stored as Table | null;
  if (t?.v !== TABLE_VERSION) return null;
  return t.settings.cards && t.settings.turn ? t : { ...t, settings: { ...t.settings, cards: t.settings.cards ?? CARDS_BEFORE, open: false, turn: DEFAULT_SETTINGS.turn } };
}

/** When to send the next `wake`. */
export function wakeAt(t: Table): number {
  const times = [t.expiresAt];
  if (t.deadline !== null) times.push(endOf(t, t.deadline));
  for (const s of t.seats) if (s.heldUntil !== null) times.push(s.heldUntil);
  return Math.min(...times);
}

/** The owner. While they have no signal, the next player round the table, until they are back. */
export function hostOf(t: Table): SeatIndex | null {
  const { owner } = t;
  if (owner === null || seatAt(t, owner)?.connected) return owner;
  const here = t.seats.filter((s) => s.connected && !s.away);
  return (here.find((s) => s.seat > owner) ?? here[0])?.seat ?? owner;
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
      if (t.phase !== 'waiting' || me.away) return;
      me.ready = m.ready;
      break;

    case 'settings':
      if (!isHost || t.phase !== 'waiting' || m.settings.seats < t.seats.length || (m.settings.open && t.seats.some((s) => !s.knowsOpen))) return refuse(out, 'not-allowed');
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
      if (t.phase !== 'arranging' || m.round !== t.round || !me.hand || me.away) return;
      if (me.hand.open) {
        const did = arrangeOpen(t, me, m);
        if (did === 'refused') return refuse(out, 'bad-message');
        if (did === 'quiet') return;
        if (did === 'turn') nextTurn(t, env.now);
        break;
      }
      if (!isLegalPlacement(m.spots, me.hand.dealt)) return refuse(out, 'bad-message');
      const placed = placedCount(m.spots);
      if (m.type === 'arrange' ? me.hand.set : placed < SPOT_COUNT) return refuse(out, 'not-allowed');
      const seen = placedCount(me.hand.spots) !== placed || m.type === 'set';
      me.hand = { dealt: me.hand.dealt, spots: m.spots, set: m.type === 'set' };
      if (!seen) return;
      break;
    }

    case 'give-up':
      if (t.phase !== 'arranging' || m.round !== t.round || !me.hand?.open || me.hand.set || me.away) return;
      giveUp(me.hand);
      if (t.turn === from) nextTurn(t, env.now);
      break;

    case 'edit':
      if (t.phase !== 'arranging' || m.round !== t.round || !me.hand || me.away || (me.hand.open && (!me.hand.open.fantasy || me.hand.open.gaveUp))) return;
      me.hand.set = false;
      break;

    case 'next':
      if ((t.phase !== 'showdown' && t.phase !== 'standings') || m.round !== t.round || (m.phase ?? t.phase) !== t.phase || me.away) return;
      me.ready = true;
      break;

    case 'back':
      if (!me.away) return;
      // No round going on to wait for.
      if (t.phase === 'finished' || t.phase === 'waiting' || isStopped(t)) me.away = false;
      else me.returning = true;
      break;

    case 'end':
      // Someone came back just before this arrived: the match goes on.
      if (!isStopped(t) || me.away || ableToPlay(t).length >= MIN_PLAYERS) return;
      finish(t);
      break;

    case 'leave':
      if (t.phase === 'waiting') removeSeat(t, me);
      else goAway(me);
      out.left = true;
      break;
  }
  out.tell = true;
  advance(t, env);
}

function hello(t: Table, m: Extract<ClientMessage, { type: 'hello' }>, env: Env, out: Step): void {
  if (m.version !== PROTOCOL_VERSION) return refuse(out, 'old-version');
  if (!m.name || !isFace(m.face)) return refuse(out, 'bad-message');
  if (t.settings.open && !m.open) return refuse(out, 'old-version');
  let me = m.token ? t.seats.find((s) => s.token === m.token) : undefined;
  if (!me) {
    if (t.phase !== 'waiting') return refuse(out, 'started');
    const free = Array.from({ length: SEATS_MAX }, (_, i) => i).find((i) => !seatAt(t, i));
    if (free === undefined || t.seats.length >= t.settings.seats) return refuse(out, 'full');
    me = {
      seat: free, token: newToken(env.randomInt), name: '', face: m.face, connected: true, heldUntil: null,
      away: false, returning: false, ready: false, total: 0, hand: null,
    };
    t.seats.push(me);
    t.seats.sort((a, b) => a.seat - b.seat);
    t.owner ??= me.seat;
  }
  Object.assign(me, { name: m.name, face: m.face, connected: true, heldUntil: null, knowsOpen: !!m.open });
  out.welcome = { seat: me.seat, token: me.token };
  out.tell = true;
  advance(t, env);
}

/** 130 random bits. */
const newToken = (randomInt: RandomInt): string => Array.from({ length: 26 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

function refuse(out: Step, code: ErrorCode): void {
  out.error = code;
}

// ---- Coming and going

function drop(t: Table, seat: SeatIndex, env: Env, out: Step): void {
  const them = seatAt(t, seat);
  if (!them?.connected) return;
  // Someone away has no seat being held: they already lost their place in the round.
  Object.assign(them, { connected: false, returning: false, heldUntil: them.away ? null : env.now + SEAT_HELD_SECONDS * SECOND });
  if (them.away && t.phase === 'waiting') removeSeat(t, them);
  out.tell = true;
  advance(t, env);
}

function goAway(seat: Seat): void {
  Object.assign(seat, { connected: false, heldUntil: null, away: true, returning: false });
}

function removeSeat(t: Table, seat: Seat): void {
  t.seats = t.seats.filter((s) => s !== seat);
}

/** When the owner is away or gone, the next player round the table takes over, for good. With nobody to take over it stays. */
function checkHost(t: Table): void {
  if (!t.seats.length) t.owner = null;
  const owner = t.owner;
  if (owner === null || seatAt(t, owner)?.away === false) return;
  const able = t.seats.filter((s) => !s.away), here = able.filter((s) => s.connected);
  const next = here.length ? here : able;
  t.owner = (next.find((s) => s.seat > owner) ?? next[0])?.seat ?? owner;
}

// ---- A match

/** Someone still away after the last match keeps their seat, but nobody waits for them. */
function canStart(t: Table): boolean {
  const playing = t.seats.filter((s) => !s.away);
  return playing.length >= MIN_PLAYERS && playing.every((s) => s.connected && (s.ready || s.seat === hostOf(t)));
}

function startMatch(t: Table, env: Env): void {
  for (const s of t.seats) Object.assign(s, { total: 0, tally: newTally(), fantasy: false });
  t.round = 0;
  delete t.dealer;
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
    if (s.returning) Object.assign(s, { away: false, returning: false });
  }
  if (t.settings.open) {
    dealOpen(t, deck);
    nextTurn(t, now);
    return checkHost(t);
  }
  const each = cardsEach(t.settings, t.seats.filter((s) => !s.away).length);
  for (const s of t.seats) {
    s.hand = s.away ? null : { dealt: deck.splice(0, each), spots: emptySpots(), set: false };
  }
  checkHost(t);
}

/** After anything that happened: a new host if needed, then move on if nothing is left to wait for. */
function advance(t: Table, env: Env): void {
  checkHost(t);
  if (t.phase === 'arranging') {
    const dealt = t.seats.filter((s) => s.hand);
    // Nobody plays on alone. A dropped player is still here while their seat is held.
    if (dealt.filter((s) => !s.away).length < MIN_PLAYERS) cutShort(t, env.now);
    else if (dealt.every((s) => s.hand!.set || s.away)) reveal(t, env.now);
    // Whoever's turn it was has gone, or nobody else is left before Fantasyland.
    else if (t.settings.open && t.turn != null && seatAt(t, t.turn)?.away !== false) nextTurn(t, env.now);
  }
  // After the last round there is nothing left to play, so that one runs on to the podium.
  if ((t.phase === 'showdown' || t.phase === 'standings') && t.round < t.settings.rounds && ableToPlay(t).length < MIN_PLAYERS) stop(t);

  if (isStopped(t)) {
    if (canDeal(t)) deal(t, env);
  } else if (t.phase === 'showdown' || t.phase === 'standings') {
    const here = t.seats.filter((s) => s.connected && !s.away);
    if (here.length && here.every((s) => s.ready)) nextPhase(t, env);
  }
}

function nextPhase(t: Table, env: Env): void {
  if (t.phase === 'showdown') {
    t.phase = 'standings';
    for (const s of t.seats) s.ready = false;
    t.deadline = env.now + STANDINGS_SECONDS * SECOND;
  } else if (t.round >= t.settings.rounds) finish(t);
  else if (canDeal(t)) deal(t, env);
  else stop(t);
}

const isStopped = (t: Table): boolean => t.phase === 'standings' && t.deadline === null;

/** No clock, no deal. Goes on by itself once there are enough players: see `advance`. */
function stop(t: Table): void {
  t.phase = 'standings';
  t.deadline = null;
  // No round to wait for, so whoever said they are back is back.
  for (const s of t.seats) if (s.returning) Object.assign(s, { away: false, returning: false });
  checkHost(t);
}

/** Everyone the next round would be dealt to. */
const ableToPlay = (t: Table): Seat[] => t.seats.filter((s) => !s.away || s.returning);

/** Enough players, and at least one of them with signal. */
function canDeal(t: Table): boolean {
  const able = ableToPlay(t);
  return able.length >= MIN_PLAYERS && able.some((s) => s.connected);
}

/** A hand that is finished: set, or left behind with every spot filled. */
const isDone = ({ hand, away }: Seat): boolean => !!hand && (hand.set || (away && placedCount(hand.spots) === SPOT_COUNT));

/**
 * One player is left in the round, or none. With two finished hands it counts, and whoever was still arranging sits it out.
 * Otherwise it is called off: no points, and its number is dealt again.
 */
function cutShort(t: Table, now: number): void {
  if (t.seats.filter(isDone).length >= MIN_PLAYERS) return reveal(t, now, true);
  t.round--;
  t.turn = null;
  for (const s of t.seats) Object.assign(s, { hand: null, ready: false });
  stop(t);
}

function reveal(t: Table, now: number, short = false): void {
  const dealt = t.seats.filter((s) => s.hand);
  const entries = dealt.map((s): Entry => {
    if (s.hand!.open?.gaveUp) return { status: 'gave-up' };
    const rows = short && !isDone(s) ? null : rowsFromSpots(s.hand!.spots);
    return rows ? { status: 'played', rows } : { status: s.connected && !s.away && !short ? 'out-of-time' : 'sat-out' };
  });
  const result = settle(entries, { bonuses: t.settings.bonuses });
  t.showdown = {
    seats: dealt.map((s) => s.seat),
    rows: entries.map((e) => (e.status === 'played' ? e.rows : null)),
    result,
    before: dealt.map((s) => s.total),
    ...(t.settings.open && { fantasy: nextHands(t, dealt, entries) }),
  };
  t.turn = null;
  dealt.forEach((s, i) => {
    s.total += result.players[i]!.points;
    if (s.tally) count(s.tally, result.players[i]!);
    s.hand = null;
  });
  for (const s of t.seats) s.ready = false;
  t.phase = 'showdown';
  t.deadline = now + SHOWDOWN_SECONDS * SECOND;
}

function finish(t: Table): void {
  t.phase = 'finished';
  t.deadline = null;
  for (const s of t.seats) Object.assign(s, { hand: null, ready: false });
}

/** Play again: back in the waiting room, points at zero. Someone looking on while away stays away until they say they are back. */
function backToWaiting(t: Table): void {
  t.seats = t.seats.filter((s) => s.connected || !s.away);
  for (const s of t.seats) Object.assign(s, { returning: false, ready: false, total: 0, fantasy: false });
  Object.assign(t, { phase: 'waiting', round: 0, showdown: null, deadline: null });
}

// ---- Time

function wake(t: Table, env: Env, out: Step): void {
  if (env.now >= t.expiresAt) {
    out.over = true;
    return;
  }
  for (const s of [...t.seats]) {
    if (s.heldUntil === null || env.now < s.heldUntil) continue;
    out.tell = true;
    if (t.phase === 'waiting') removeSeat(t, s);
    else goAway(s);
  }
  if (out.tell) advance(t, env);
  if (t.deadline !== null && env.now >= endOf(t, t.deadline)) {
    out.tell = true;
    if (t.phase === 'arranging' && t.settings.open) {
      runOut(t);
      nextTurn(t, env.now);
      advance(t, env);
    } else if (t.phase === 'arranging') reveal(t, env.now);
    else nextPhase(t, env);
  }
}

const endOf = (t: Table, deadline: number): number => deadline + (t.phase === 'arranging' ? GRACE_MS : 0);

/** Push the end of the table's life back. In big steps, so the host rarely has to move its alarm. */
function keep(t: Table, now: number): void {
  const until = now + (t.seats.some((s) => s.connected) ? QUIET_TABLE_MS : EMPTY_TABLE_MS);
  if (until < t.expiresAt || until > t.expiresAt + 10 * MINUTE) t.expiresAt = until;
}

export const seatAt = (t: Table, seat: SeatIndex): Seat | undefined => t.seats.find((s) => s.seat === seat);
