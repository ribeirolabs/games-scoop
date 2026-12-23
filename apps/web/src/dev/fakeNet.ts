/** A pretend server with scripted friends, for trying the menus alone. Scoring is real, manners are not. */
import type { ClientMessage, ErrorCode, Face, SeatView, Showdown, TablePeek, TableView } from '@scoop/protocol';
import { cardsEach, DEFAULT_SETTINGS, emptySpots, isLegalPlacement, placedCount, rowsFromSpots, settle, SPOT_COUNT, type Entry, type Spots, type TableSettings } from '@scoop/rules';
import { DECK, shuffle, type Card } from 'poker-hands';
import type { Net, TableClient, TableState } from '../contracts.ts';

const FRIENDS: { name: string; face: Face }[] = [{ name: 'Bia', face: 'bia' }, { name: 'Marina', face: 'marina' }, { name: 'Teo', face: 'teo' }];
export const seat = (index: number, name: string, face: Face, more: Partial<SeatView> = {}): SeatView =>
  ({ seat: index, name, face, connected: true, heldUntil: null, away: false, returning: false, ready: false, set: false, placed: 0, total: 0, ...more });

/** What the demo's bar can do to the table you are sitting at. */
export interface Tricks {
  loseMySignal(seconds: number): void;
  dropFriend(): void;
  friendAway(): void;
  friendsBack(): void;
  meAway(): void;
  nextPhase(): void;
  error(code: ErrorCode): void;
}

export function makeFakeNet(): Net & { tricks: Tricks | null } {
  const tables = new Map<string, TableView>();
  const net: Net & { tricks: Tricks | null } = {
    online: true,
    tricks: null,
    async createTable(settings) {
      await wait(400);
      tables.set('K7Q2', blank('K7Q2', settings));
      return 'K7Q2';
    },
    async peekTable(code) {
      await wait(400);
      if (code === 'DEAD') throw new Error('No server');
      const peek = (open: number, phase: TablePeek['phase']): TablePeek => ({ seats: [{ name: 'Igor', face: 'you' }, FRIENDS[0]!], open, phase, host: { name: 'Igor', face: 'you' }, settings: DEFAULT_SETTINGS });
      return code === 'K7Q2' ? peek(2, 'waiting') : code === 'FULL' ? peek(0, 'waiting') : code === 'PLAY' ? peek(1, 'arranging') : null;
    },
    joinTable(code, me) {
      const no = ({ FULL: 'full', PLAY: 'started' } as Record<string, ErrorCode>)[code];
      if (no) return refused(no);
      const made = tables.get(code);
      const table = sit(made ?? { ...blank(code, DEFAULT_SETTINGS), you: 2, host: 0, seats: [seat(0, 'Igor', 'you', { ready: true }), seat(1, 'Bia', 'bia', { ready: true })] }, me, (view) => tables.set(code, view));
      net.tricks = table.tricks;
      return table.client;
    },
  };
  return net;
}

/** Outside the seat, so that losing the signal does not lose the cards. */
let deals: Card[][] = [];
const refused = (error: ErrorCode): TableClient => {
  const state: TableState = { link: 'closed', view: null, clockOffset: 0, error };
  return { state: () => state, subscribe: () => () => {}, send() {}, close() {} };
};
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const blank = (code: string, settings: TableSettings): TableView => ({ code, phase: 'waiting', settings, round: 0, you: 0, host: 0, seats: [], deadline: null, hand: null, showdown: null, facts: null });

function sit(from: TableView, me: { name: string; face: Face }, keep: (view: TableView) => void): { client: TableClient; tricks: Tricks } {
  let state: TableState = { link: 'connecting', view: null, clockOffset: 0, error: null };
  let view = from;
  const listeners = new Set<() => void>(), timers = new Set<ReturnType<typeof setTimeout>>();
  const emit = (change: Partial<TableState>) => { state = { ...state, ...change }; for (const tell of listeners) tell(); };
  const show = (change: Partial<TableView>) => { view = { ...view, ...change }; keep(view); if (state.link === 'open') emit({ view }); };
  const later = (ms: number, run: () => void) => { const id = setTimeout(() => { timers.delete(id); run(); }, ms); timers.add(id); };
  const change = (index: number, more: Partial<SeatView>) => show({ seats: view.seats.map((s) => (s.seat === index ? { ...s, ...more } : s)) });
  const friends = () => view.seats.filter((s) => s.seat !== view.you && !s.away);

  const arrive = () => {
    const free = Array.from({ length: view.settings.seats }, (_, i) => i).find((i) => !view.seats.some((s) => s.seat === i));
    const who = FRIENDS.find((f) => !view.seats.some((s) => s.name === f.name));
    if (free === undefined || !who || view.phase !== 'waiting') return;
    show({ seats: [...view.seats, seat(free, who.name, who.face)].sort((a, b) => a.seat - b.seat) });
    later(1800, () => change(free, { ready: true }));
  };
  const deal = () => {
    // Whoever said "I'm back" is in again. Too few players and the match waits.
    show({ seats: view.seats.map((s) => (s.returning ? { ...s, away: false, returning: false } : s)) });
    if (view.seats.filter((s) => !s.away).length < 2) return show({ phase: 'standings', deadline: null });
    const dealtIn = !view.seats.find((s) => s.seat === view.you)!.away;
    const deck = shuffle(DECK);
    const each = cardsEach(view.settings, view.seats.filter((s) => !s.away).length);
    deals = Array.from({ length: 4 }, (_, i) => deck.slice(i * each, i * each + each));
    show({ phase: 'arranging', round: view.round + 1, showdown: null, hand: dealtIn ? { dealt: deals[view.you]!, spots: emptySpots() } : null, deadline: Date.now() + view.settings.clock * 1000, seats: view.seats.map((s) => ({ ...s, set: false, placed: 0, ready: false })) });
    friendsPlay();
  };
  const friendsPlay = () => {
    const round = view.round;
    friends().forEach((f, i) => {
      later(1500 + i * 700, () => view.round === round && change(f.seat, { placed: 8 }));
      later(4000 + i * 1500, () => { if (view.round === round && view.phase === 'arranging') { change(f.seat, { placed: 13, set: true }); settleIfReady(); } });
    });
  };
  /** Nobody plays on alone. */
  const stopIfAlone = () => {
    if (view.phase === 'waiting' || view.phase === 'finished' || view.seats.filter((s) => !s.away).length > 1) return;
    show({ phase: 'standings', deadline: null, hand: null, ...(view.phase === 'arranging' ? { round: view.round - 1, showdown: null } : {}) });
  };
  const settleIfReady = () => { if (view.phase === 'arranging' && view.seats.every((s) => s.set || s.away)) reveal(); };
  const reveal = () => {
    const playing = view.seats.filter((s) => !s.away);
    // Friends play their cards as dealt, sorted into rows by nobody in particular.
    const rows = playing.map((s) => rowsFromSpots(s.seat === view.you && view.hand ? view.hand.spots : deals[s.seat]!.slice(0, SPOT_COUNT).sort((a, b) => DECK.indexOf(a) % 13 - DECK.indexOf(b) % 13)));
    const result = settle(rows.map((r): Entry => (r ? { status: 'played', rows: r } : { status: 'out-of-time' })), { bonuses: view.settings.bonuses });
    const showdown: Showdown = { seats: playing.map((s) => s.seat), rows, result, before: playing.map((s) => s.total) };
    show({ phase: 'showdown', showdown, hand: null, deadline: Date.now() + 30_000, seats: view.seats.map((s) => ({ ...s, ready: false, total: s.total + (result.players[playing.indexOf(s)]?.points ?? 0) })) });
  };
  const advance = () => {
    if (view.phase === 'waiting') deal();
    else if (view.phase === 'arranging') reveal();
    else if (view.phase === 'showdown') {
      show({ phase: 'standings', deadline: Date.now() + 20_000, seats: view.seats.map((s) => ({ ...s, ready: false })) });
      friends().forEach((f, i) => later(1500 + i * 1500, () => view.phase === 'standings' && change(f.seat, { ready: true })));
    }
    else if (view.phase === 'standings') view.round >= view.settings.rounds ? show({ phase: 'finished', deadline: null }) : deal();
  };

  later(300, () => {
    const mine = view.seats.find((s) => s.name === me.name);
    if (!mine) {
      const free = [0, 1, 2, 3].find((i) => !view.seats.some((s) => s.seat === i))!;
      view = { ...view, you: free, seats: [...view.seats, seat(free, me.name, me.face, { ready: free === view.host })].sort((a, b) => a.seat - b.seat) };
    }
    keep(view);
    emit({ link: 'open', view });
    [1500, 3500, 6000].forEach((ms) => later(ms, arrive));
    // Someone else's table: the host starts a moment after everyone is ready.
    const hostStarts = () => later(1500, () => { if (view.phase === 'waiting' && view.seats.every((s) => s.ready)) deal(); else hostStarts(); });
    if (view.you !== view.host) hostStarts();
    if (view.phase === 'arranging') friendsPlay();
  });

  const act = (m: ClientMessage) => {
    const host = view.you === view.host;
    switch (m.type) {
      case 'ready':
        change(view.you, { ready: m.ready });
        break;
      case 'settings': if (host) show({ settings: m.settings }); break;
      case 'start': if (view.phase === 'finished') show({ phase: 'waiting', round: 0, showdown: null, seats: view.seats.map((s) => ({ ...s, total: 0, ready: s.seat === view.host })) }); else deal(); break;
      case 'arrange': if (view.hand && isLegalPlacement(m.spots, view.hand.dealt)) { show({ hand: { ...view.hand, spots: m.spots } }); change(view.you, { placed: placedCount(m.spots) }); } break;
      case 'set': setMine(m.spots); break;
      case 'edit': change(view.you, { set: false }); break;
      case 'next': {
        const { phase } = view;
        change(view.you, { ready: true });
        later(2500, () => view.phase === phase && advance());
        break;
      }
      case 'end': show({ phase: 'finished', deadline: null }); break;
      case 'back':
        if (view.phase === 'waiting' || view.phase === 'finished') change(view.you, { away: false });
        else change(view.you, { returning: true });
        if (view.phase === 'standings' && view.deadline === null) later(1500, deal);
        break;
    }
  };
  const setMine = (spots: Spots) => { if (!view.hand) return; show({ hand: { ...view.hand, spots } }); change(view.you, { set: true, placed: 13 }); settleIfReady(); };

  return {
    client: {
      state: () => state,
      subscribe: (tell) => { listeners.add(tell); return () => listeners.delete(tell); },
      send: act,
      close: () => { timers.forEach(clearTimeout); timers.clear(); listeners.clear(); },
    },
    tricks: {
      loseMySignal: (seconds) => { emit({ link: 'lost' }); later(seconds * 1000, () => emit({ link: 'open', view })); },
      dropFriend: () => {
        const who = friends().find((f) => f.connected);
        if (!who) return;
        change(who.seat, { connected: false, heldUntil: Date.now() + 60_000 });
        later(9000, () => change(who.seat, { connected: true, heldUntil: null }));
      },
      friendAway: () => { const who = friends().at(-1); if (who) { change(who.seat, { connected: false, away: true, heldUntil: null }); stopIfAlone(); settleIfReady(); } },
      friendsBack: () => { show({ seats: view.seats.map((s) => (s.away && s.seat !== view.you ? { ...s, connected: true, returning: true } : s)) }); if (view.phase === 'standings' && view.deadline === null) later(1500, deal); },
      meAway: () => { change(view.you, { away: true, returning: false, set: false }); if (view.phase === 'arranging') { stopIfAlone(); show({ hand: null }); settleIfReady(); } },
      nextPhase: advance,
      error: (code) => emit({ error: code }),
    },
  };
}
