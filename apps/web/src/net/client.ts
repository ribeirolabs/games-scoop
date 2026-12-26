import { CLOSED_ELSEWHERE, PROTOCOL_VERSION, STILL_HERE, STILL_HERE_ANSWER, type ClientMessage, type ErrorCode, type Face, type ServerMessage, type TableView } from '@scoop/protocol';
import { isLegalPlacement, SEAT_HELD_SECONDS, type Spots } from '@scoop/rules';
import type { TableClient, TableState } from '../contracts.ts';

// Every message counts against the free plan's daily limit, so nothing here talks more than it needs to.
/** At most one `arrange` in this long. */
const ARRANGE_EVERY = 1_000;
/** This close to the end of the clock nothing is held back. */
const LAST_MOMENTS = 2_000;
const STILL_HERE_EVERY = 25_000;
/** No answer for this long means the signal is gone, whatever the socket says. */
const ANSWER_WITHIN = 8_000;
const RETRY_AFTER = [300, 1_000, 2_000, 4_000, 8_000];
const RETRY_WHEN_BLOCKED = 15_000;
const CLOCK_SAMPLES = 8;

export interface TableOptions {
  /** ws:// or wss:// */
  url: string;
  me: { name: string; face: Face };
  /** What proves this device had a seat here before. */
  token: { get(): string | null; set(token: string): void };
  /** For tests. */
  socket?: new (url: string) => WebSocket;
}

/**
 * One table over a socket that reconnects by itself. What the player last did is kept here,
 * so anything lost with the signal is sent again when it is back.
 */
export function connectTable({ url, me, token, socket: Socket = WebSocket }: TableOptions): TableClient {
  let state: TableState = { link: 'connecting', view: null, clockOffset: 0, error: null };
  const listeners = new Set<() => void>();
  const change = (part: Partial<TableState>) => {
    state = { ...state, ...part };
    for (const tell of [...listeners]) tell();
  };

  let ws: WebSocket | null = null;
  let tries = 0;
  let retryTimer: Timer, answerTimer: Timer, arrangeTimer: Timer;
  /** Said hello and waiting for the first view, to compare it with what we have here. */
  let comparing = false;

  /** This round's cards as the player last had them. */
  let mine: { round: number; spots: Spots; set: boolean; turn?: number | undefined } | null = null;
  let arrangeSent = 0;
  /** The last arrangement the server has from us. */
  let arranged: Spots | null = null;
  let ready: boolean | null = null;
  /** Pressed "I'm back" and not dealt in yet. The server forgets it when the signal drops. */
  let back = false;
  let seen: { round: number; phase: string } | null = null;

  // ---- The socket

  function open(): void {
    clearTimeout(retryTimer);
    if (state.link === 'closed') return;
    abandon();
    const socket = new Socket(url);
    ws = socket;
    // Also covers a socket that never opens.
    expectAnswer();
    socket.onopen = () => {
      if (ws !== socket) return;
      samples = [];
      transmit({ type: 'hello', version: PROTOCOL_VERSION, token: token.get(), name: me.name, face: me.face, open: true });
      ping();
    };
    socket.onmessage = (event) => {
      if (ws !== socket) return;
      clearTimeout(answerTimer);
      if (event.data === STILL_HERE_ANSWER) return;
      receive(JSON.parse(String(event.data)) as ServerMessage);
    };
    socket.onclose = (event) => {
      if (ws !== socket) return;
      if (event.code === CLOSED_ELSEWHERE) stop(null);
      else lost();
    };
  }

  /** Forget the socket without hearing from it again. */
  function abandon(): void {
    clearTimeout(answerTimer);
    clearTimeout(arrangeTimer);
    arrangeTimer = undefined;
    const old = ws;
    ws = null;
    comparing = false;
    try {
      old?.close();
    } catch {
      /* never opened */
    }
  }

  function lost(wait = RETRY_AFTER[Math.min(tries, RETRY_AFTER.length - 1)]!): void {
    abandon();
    tries++;
    clearTimeout(retryTimer);
    // Spread out, so a whole table does not come back in the same instant.
    retryTimer = setTimeout(open, wait * (0.75 + Math.random() * 0.5));
    if (state.view && state.link !== 'lost') change({ link: 'lost', view: withoutMe(state.view, Date.now() - state.clockOffset) });
  }

  function stop(error: ErrorCode | null): void {
    clearTimeout(retryTimer);
    clearInterval(pulse);
    abandon();
    globalThis.removeEventListener?.('online', retry);
    globalThis.removeEventListener?.('pagehide', sendArrange);
    globalThis.document?.removeEventListener('visibilitychange', onVisible);
    if (state.link !== 'closed') change({ link: 'closed', error });
  }

  const isOpen = () => ws?.readyState === 1;
  function transmit(message: ClientMessage): boolean {
    if (!isOpen()) return false;
    ws!.send(JSON.stringify(message));
    return true;
  }

  function expectAnswer(): void {
    clearTimeout(answerTimer);
    answerTimer = setTimeout(() => lost(), ANSWER_WITHIN);
  }
  /** Ask the time. */
  function ping(): void {
    if (transmit({ type: 'ping', at: Date.now() })) expectAnswer();
  }
  function stillHere(): void {
    if (!isOpen()) return;
    ws!.send(STILL_HERE);
    expectAnswer();
  }
  const pulse = setInterval(stillHere, STILL_HERE_EVERY);

  function retry(): void {
    if (state.link === 'open') return stillHere();
    // An attempt that is under way gets its chance, however often the button is pressed.
    if (state.link === 'closed' || ws) return;
    tries = 0;
    open();
  }
  /** Phones put sockets to sleep in the background without saying so. */
  function onVisible(): void {
    if (document.visibilityState === 'visible') retry();
  }
  globalThis.addEventListener?.('online', retry);
  // The page is going: what still waits for its turn goes now.
  globalThis.addEventListener?.('pagehide', sendArrange);
  globalThis.document?.addEventListener('visibilitychange', onVisible);

  // ---- What the server says

  function receive(message: ServerMessage): void {
    switch (message.type) {
      case 'welcome':
        token.set(message.token);
        if (!samples.length) change({ clockOffset: Date.now() - message.now });
        comparing = true;
        break;
      case 'table': {
        const { view } = message;
        forgetOld(view);
        const first = comparing;
        comparing = false;
        tries = 0;
        change({ link: 'open', view: withMine(view), error: first ? null : state.error });
        if (first) catchUp(view);
        break;
      }
      case 'pong':
        measure(message.at, message.now);
        break;
      case 'error':
        refused(message.code);
        break;
    }
  }

  function refused(code: ErrorCode): void {
    const playing = state.link === 'open';
    if (code === 'too-many-tries' && state.view) lost(RETRY_WHEN_BLOCKED);
    else if (!playing || code === 'no-table') stop(code);
    else change({ error: code });
  }

  /** The quickest answers tell the time best: half the trip each way. */
  let samples: { trip: number; offset: number }[] = [];
  function measure(at: number, serverNow: number): void {
    const now = Date.now();
    samples = [...samples, { trip: now - at, offset: Math.round((at + now) / 2 - serverNow) }].slice(-CLOCK_SAMPLES);
    const { offset } = samples.reduce((a, b) => (b.trip < a.trip ? b : a));
    if (Math.abs(offset - state.clockOffset) > 20) change({ clockOffset: offset });
    if (samples.length < 3) setTimeout(ping, 500);
  }

  // ---- What the player did

  function forgetOld(view: TableView): void {
    if (view.phase !== 'arranging' || mine?.round !== view.round || mine.turn !== view.hand?.open?.turn || !isLegalPlacement(mine.spots, view.hand?.dealt ?? [])) mine = arranged = null;
    if (view.phase !== 'waiting') ready = null;
    if (!view.seats.find((s) => s.seat === view.you)?.away) back = false;
    if (view.phase !== seen?.phase || view.round !== seen.round) seen = null;
  }

  /** The server hears about moves a little late. Show the player their own. */
  const withMine = (view: TableView): TableView => (mine && view.hand ? { ...view, hand: { ...view.hand, spots: mine.spots } } : view);

  /** Just back. Send again whatever the server missed. */
  function catchUp(view: TableView): void {
    arranged = mine?.spots ?? view.hand?.spots ?? null;
    const seat = view.seats.find((s) => s.seat === view.you);
    if (mine && seat && view.hand) {
      if (seat.set && !mine.set) transmit({ type: 'edit', round: view.round });
      if (mine.set ? !seat.set : !sameSpots(mine.spots, view.hand.spots)) transmit({ type: mine.set ? 'set' : 'arrange', round: view.round, spots: mine.spots, ...(mine.turn !== undefined && { turn: mine.turn }) });
    }
    if (back && !seat?.returning) transmit({ type: 'back' });
    if (ready !== null) transmit({ type: 'ready', ready });
    if (seen) transmit({ type: 'next', ...seen } as ClientMessage);
  }

  function sendArrange(): void {
    clearTimeout(arrangeTimer);
    arrangeTimer = undefined;
    if (!mine || mine.set || comparing || sameSpots(mine.spots, arranged)) return;
    arrangeSent = Date.now();
    arranged = mine.spots;
    transmit({ type: 'arrange', round: mine.round, spots: mine.spots, ...(mine.turn !== undefined && { turn: mine.turn }) });
  }

  function send(message: ClientMessage): void {
    if (state.link === 'closed') return;
    const { view } = state;
    if (state.error) change({ error: null });
    switch (message.type) {
      // This client says these itself.
      case 'hello':
      case 'ping':
        return;

      case 'arrange': {
        if (view?.phase !== 'arranging' || view.round !== message.round || mine?.set) return;
        mine = { round: message.round, spots: [...message.spots], set: false, turn: message.turn };
        change({ view: withMine(view) });
        const left = (view.deadline ?? Infinity) + state.clockOffset - Date.now();
        const wait = left < LAST_MOMENTS ? 0 : Math.min(arrangeSent + ARRANGE_EVERY - Date.now(), left - LAST_MOMENTS);
        if (wait <= 0) sendArrange();
        else arrangeTimer ??= setTimeout(sendArrange, wait);
        return;
      }

      case 'set':
        if (view?.phase !== 'arranging' || view.round !== message.round || (message.turn === undefined && message.spots.includes(null))) return;
        // Carries every card, so it stands in for an `arrange` still waiting to go.
        clearTimeout(arrangeTimer);
        arrangeTimer = undefined;
        arranged = message.spots;
        mine = { round: message.round, spots: [...message.spots], set: true, turn: message.turn };
        change({ view: withMine(view) });
        break;

      case 'edit':
        if (view?.phase !== 'arranging' || view.round !== message.round) return;
        mine = { round: message.round, spots: mine?.spots ?? view.hand?.spots ?? [], set: false, turn: view.hand?.open?.turn };
        break;

      case 'next': {
        const phase = message.phase ?? view?.phase;
        if (phase !== 'showdown' && phase !== 'standings') return;
        seen = { round: message.round, phase };
        transmit({ ...message, phase });
        return;
      }

      case 'ready':
        ready = message.ready;
        break;

      case 'back':
        back = true;
        break;

      case 'leave':
        transmit(message);
        return stop(null);
    }
    // Without signal the ones worth keeping wait in the variables above, for `catchUp`.
    if (!comparing) transmit(message);
  }

  open();
  return {
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    send,
    retry,
    close: () => stop(null),
  };
}

const sameSpots = (a: Spots, b: Spots | null): boolean => b !== null && a.every((c, i) => c === b[i]);

type Timer = ReturnType<typeof setTimeout> | undefined;

/** Our own seat as the others see it while we have no signal. */
const withoutMe = (view: TableView, serverNow: number): TableView => ({
  ...view,
  seats: view.seats.map((s) => (s.seat === view.you ? { ...s, connected: false, returning: false, heldUntil: s.away ? null : serverNow + SEAT_HELD_SECONDS * 1000 } : s)),
});
