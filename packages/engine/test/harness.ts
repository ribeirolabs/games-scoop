import { PROTOCOL_VERSION, type ClientMessage, type SeatIndex, type ServerMessage, type TableView } from '@scoop/protocol';
import { DEFAULT_SETTINGS, type TableSettings } from '@scoop/rules';
import { isCard, type Card, type RandomInt } from 'poker-hands';
import { expect } from 'vitest';
import { createTable, readMessage, restoreTable, seatAt, step, viewFor, wakeAt, type Step, type Table, type TableEvent } from '../src/index.ts';
import { legalHand } from './legal.ts';

/** Repeatable, for tests only. */
export function seeded(seed: number): RandomInt {
  let a = seed >>> 0;
  return (below) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * below);
  };
}

/**
 * Stands in for a host. Stores the table as text after every step, sends views, keeps the clock,
 * and checks every message to every player for cards that are not theirs to see.
 */
export class Host {
  now = 1_000_000;
  stored: string;
  tokens: string[] = [];
  /** Who has a connection, by seat. */
  online = new Set<SeatIndex>();
  sent = 0;
  over = false;
  readonly random: RandomInt;

  constructor(settings: Partial<TableSettings> = {}, seed = 1) {
    this.random = seeded(seed);
    this.stored = JSON.stringify(createTable('K7QZ', { ...DEFAULT_SETTINGS, ...settings }, this));
  }

  get table(): Table {
    return restoreTable(JSON.parse(this.stored))!;
  }
  seat(i: SeatIndex) {
    return seatAt(this.table, i)!;
  }
  view(i: SeatIndex): TableView {
    return viewFor(this.table, i);
  }

  run(event: TableEvent): Step {
    const before = this.table, text = this.stored;
    const out = step(before, event, { now: this.now, randomInt: this.random });
    expect(JSON.stringify(before)).toBe(text); // the table passed in is never touched
    if (this.sent % 10 === 0) expect(JSON.parse(JSON.stringify(out.table))).toStrictEqual(out.table); // nothing JSON would lose
    if (out.error) expect(out.table).toBe(before);
    this.stored = JSON.stringify(out.table);
    this.over = out.over;
    if (out.welcome) {
      this.online.add(out.welcome.seat);
      this.tokens[out.welcome.seat] = out.welcome.token;
      this.check(out.welcome.seat, { type: 'welcome', ...out.welcome, now: this.now });
    }
    if (out.left && event.type === 'message') this.online.delete(event.seat!);
    if (out.tell) for (const seat of this.online) if (this.seat(seat)) this.check(seat, { type: 'table', view: viewFor(out.table, seat), now: this.now });
    return out;
  }

  /** Reads the message as an attacker would: as text. */
  check(seat: SeatIndex, message: ServerMessage): void {
    this.sent++;
    const text = JSON.stringify(message), t = this.table;
    for (const other of t.seats) if (other.seat !== seat && text.includes(other.token)) throw new Error(`Seat ${seat} was sent the token of seat ${other.seat}`);
    const words = [...text.matchAll(/\b[2-9TJQKA][shdc]\b/g)].map(([word]) => word).filter(isCard);
    if (t.phase !== 'arranging') {
      // Only what was placed is ever shown: not what was left over, discarded or still to come.
      const placed = new Set(t.showdown?.rows.flatMap((rows) => rows?.flat() ?? []));
      for (const word of words) if (!placed.has(word)) throw new Error(`Seat ${seat} was sent ${word}, which nobody placed`);
      return;
    }
    const mine = new Set(this.seat(seat).hand?.dealt);
    // Open face: also the cards others have set for good. Nothing of anyone in Fantasyland.
    for (const s of t.seats) if (s.hand?.open && !s.hand.open.fantasy) for (const c of s.hand.open.before) if (c) mine.add(c);
    for (const word of words) if (!mine.has(word)) throw new Error(`Seat ${seat} was sent ${word}, which is not theirs`);
    expect(message.type === 'table' && message.view.showdown).toBeFalsy();
  }

  join(name = 'Bia', token: string | null = null): Step {
    return this.run({ type: 'message', seat: null, message: { type: 'hello', version: PROTOCOL_VERSION, token, name, face: 'bia', open: true } });
  }
  back(seat: SeatIndex): Step {
    return this.join(`P${seat}`, this.tokens[seat]!);
  }
  say(seat: SeatIndex, message: ClientMessage): Step {
    return this.run({ type: 'message', seat, message: readMessage(JSON.stringify(message), true) });
  }
  drop(seat: SeatIndex): Step {
    this.online.delete(seat);
    return this.run({ type: 'drop', seat });
  }
  /** Let time pass, waking the table exactly when it asked. */
  pass(ms: number): void {
    const end = this.now + ms;
    while (!this.over && wakeAt(this.table) <= end) {
      this.now = Math.max(this.now, wakeAt(this.table));
      this.run({ type: 'wake' });
      if (!this.over) expect(wakeAt(this.table)).toBeGreaterThan(this.now);
    }
    this.now = end;
  }

  start(players: number): this {
    for (let i = 0; i < players; i++) this.join(`P${i}`);
    for (let i = 1; i < players; i++) this.say(i, { type: 'ready', ready: true });
    expect(this.say(0, { type: 'start' }).error).toBeNull();
    return this;
  }
  good(seat: SeatIndex): (Card | null)[] {
    return legalHand(this.seat(seat).hand!.dealt);
  }
  set(seat: SeatIndex, spots = this.good(seat)): Step {
    return this.say(seat, { type: 'set', round: this.table.round, spots });
  }
  next(...seats: SeatIndex[]): void {
    for (const s of seats) this.say(s, { type: 'next', round: this.table.round });
  }
  /** Everyone given sets and goes on to the standings. */
  toStandings(...seats: SeatIndex[]): void {
    for (const s of seats) this.set(s);
    this.next(...seats);
    expect(this.table.phase).toBe('standings');
  }
}

/** Open face: as many as this turn takes into the first free places, or into the ones given. */
export function placeTurn(h: Host, seat: SeatIndex, at?: number[], most = 13): (Card | null)[] {
  const { dealt } = h.seat(seat).hand!, { place, fixed } = h.view(seat).hand!.open!, spots = [...h.seat(seat).hand!.open!.before], now = dealt.filter((c) => !fixed.includes(c)).slice(0, Math.min(place, most));
  const free = at ?? spots.flatMap((c, i) => (c ? [] : [i]));
  free.slice(0, now.length).forEach((i, k) => { spots[i] = now[k]!; });
  return spots;
}
export const setTurn = (h: Host, seat: SeatIndex, spots = placeTurn(h, seat)): Step => h.say(seat, { type: 'set', round: h.table.round, spots, turn: h.view(seat).hand!.open!.turn });

export const cardsOf = (t: Table): Card[] => t.seats.flatMap((s) => s.hand?.dealt ?? []);
