import { CLOSED_ELSEWHERE, STILL_HERE, STILL_HERE_ANSWER, type ClientMessage, type ServerMessage, type TableView } from '@scoop/protocol';
import { DEFAULT_SETTINGS, emptySpots, type Spots } from '@scoop/rules';
import { DECK } from 'poker-hands';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { TableClient } from '../contracts.ts';
import { connectTable } from './client.ts';
import { createNet, NetError } from './index.ts';

/** The server's clock is 5 seconds ahead of ours. */
const AHEAD = 5_000;
const dealt = DECK.slice(0, 13);

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: ClientMessage[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: (e: { code: number }) => void;
  constructor() { FakeSocket.all.push(this); }
  pulses = 0;
  /** Answer when asked the time. */
  tellsTime = false;
  send(text: string) {
    if (text === STILL_HERE) return void this.pulses++;
    const m = JSON.parse(text) as ClientMessage;
    this.sent.push(m);
    if (m.type === 'ping' && this.tellsTime) setTimeout(() => this.say({ type: 'pong', at: m.at, now: serverNow() }), 10);
  }
  close() { this.readyState = 3; }
  accept() { this.readyState = 1; this.onopen!(); }
  say(m: ServerMessage) { this.onmessage!({ data: JSON.stringify(m) }); }
  die(code = 1006) { this.readyState = 3; this.onclose!({ code }); }
  said(type: ClientMessage['type']) { return this.sent.filter((m) => m.type === type); }
}
const last = () => FakeSocket.all.at(-1)!;

let client: TableClient, stored: string | null;
const serverNow = () => Date.now() + AHEAD;

function view(part: Partial<TableView> = {}, me: { set?: boolean; ready?: boolean } = {}): TableView {
  const seat = { face: 'teo' as const, connected: true, heldUntil: null, away: false, returning: false, ready: false, set: false, placed: 0, total: 0 };
  return {
    code: 'K7QZ', phase: 'arranging', settings: DEFAULT_SETTINGS, round: 1, you: 0, host: 0, deadline: serverNow() + 90_000,
    hand: { dealt, spots: emptySpots() }, showdown: null, facts: null, seats: [{ ...seat, seat: 0, name: 'Me', ...me }, { ...seat, seat: 1, name: 'Teo' }], ...part,
  };
}
const spots = (n: number): Spots => dealt.map((c, i) => (i < n ? c : null));
function comeIn(v = view()) {
  last().accept();
  last().say({ type: 'welcome', token: 'secret', seat: 0, now: serverNow() });
  last().say({ type: 'table', view: v, now: serverNow() });
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.all = [];
  stored = null;
  client = connectTable({
    url: 'ws://x', me: { name: 'Me', face: 'teo' }, socket: FakeSocket as unknown as new (url: string) => WebSocket,
    token: { get: () => stored, set: (t) => { stored = t; } },
  });
});
afterEach(() => { client.close(); vi.useRealTimers(); });

test('says hello, keeps the token and uses it to come back', () => {
  comeIn();
  expect(last().sent[0]).toMatchObject({ type: 'hello', token: null });
  expect(client.state()).toMatchObject({ link: 'open', error: null });
  last().die();
  expect(client.state().link).toBe('lost');
  expect(client.state().view!.seats[0]).toMatchObject({ connected: false, heldUntil: serverNow() + 60_000 });
  vi.advanceTimersByTime(400);
  comeIn();
  expect(last().sent[0]).toMatchObject({ type: 'hello', token: 'secret' });
  expect(client.state().link).toBe('open');
});

test('waits longer between tries, up to about 8 seconds, and "try now" skips the wait', () => {
  comeIn();
  const waits: number[] = [];
  for (let i = 0; i < 7; i++) {
    const n = FakeSocket.all.length, from = Date.now();
    last().die();
    while (FakeSocket.all.length === n) vi.advanceTimersByTime(50);
    waits.push(Date.now() - from);
  }
  expect(waits[0]).toBeLessThan(500);
  expect(waits[6]).toBeGreaterThan(5_900);
  expect(waits[6]).toBeLessThanOrEqual(10_050);
  last().die();
  const n = FakeSocket.all.length;
  client.retry!();
  client.retry!();
  expect(FakeSocket.all).toHaveLength(n + 1);
});

test('shows it is still there now and then, and no answer counts as lost', () => {
  last().tellsTime = true;
  comeIn();
  for (let i = 1; i <= 4; i++) {
    vi.advanceTimersByTime(25_000);
    expect(last().pulses).toBe(i);
    last().onmessage!({ data: STILL_HERE_ANSWER });
    expect(client.state().link).toBe('open');
  }
  vi.advanceTimersByTime(25_000 + 8_000);
  expect(client.state().link).toBe('lost');
});

test('measures the clock from the quickest answer', () => {
  comeIn();
  const { at } = last().said('ping')[0] as { at: number };
  vi.advanceTimersByTime(100);
  last().say({ type: 'pong', at, now: at + 50 + AHEAD });
  expect(client.state().clockOffset).toBe(-AHEAD);
  vi.advanceTimersByTime(500);
  const slow = last().said('ping')[1] as { at: number };
  vi.advanceTimersByTime(3_000);
  last().say({ type: 'pong', at: slow.at, now: serverNow() });
  expect(client.state().clockOffset).toBe(-AHEAD);
});

test('sends arranging at most once a second, always the latest, and only changes', () => {
  comeIn();
  const sent = () => last().said('arrange').map((m) => (m as { spots: Spots }).spots);
  for (let n = 1; n <= 10; n++) { client.send({ type: 'arrange', round: 1, spots: spots(n) }); vi.advanceTimersByTime(20); }
  expect(sent()).toEqual([spots(1)]);
  expect(client.state().view!.hand!.spots).toEqual(spots(10));
  vi.advanceTimersByTime(1_000);
  expect(sent()).toEqual([spots(1), spots(10)]);
  client.send({ type: 'arrange', round: 1, spots: spots(9) });
  client.send({ type: 'arrange', round: 1, spots: spots(10) });
  vi.advanceTimersByTime(1_000);
  expect(sent()).toHaveLength(2);
});

test('set carries the last arrangement, and nothing older follows it', () => {
  comeIn();
  client.send({ type: 'arrange', round: 1, spots: spots(11) });
  client.send({ type: 'arrange', round: 1, spots: spots(13) });
  client.send({ type: 'set', round: 1, spots: spots(13) });
  vi.advanceTimersByTime(3_000);
  expect(last().said('arrange')).toHaveLength(1);
  expect(last().sent.at(-1)).toEqual({ type: 'set', round: 1, spots: spots(13) });
});

test('holds nothing back in the last moments, counted on the server clock', () => {
  comeIn(view({ deadline: serverNow() + 1_500 }));
  for (let n = 1; n <= 5; n++) client.send({ type: 'arrange', round: 1, spots: spots(n) });
  expect(last().said('arrange')).toHaveLength(5);
});

test("a view that has not caught up does not undo the player's own cards", () => {
  comeIn();
  client.send({ type: 'arrange', round: 1, spots: spots(4) });
  last().say({ type: 'table', view: view(), now: serverNow() });
  expect(client.state().view!.hand!.spots).toEqual(spots(4));
  last().say({ type: 'table', view: view({ round: 2 }), now: serverNow() });
  expect(client.state().view!.hand!.spots).toEqual(emptySpots());
});

test('what was done without signal is sent once it is back', () => {
  comeIn();
  last().die();
  client.send({ type: 'arrange', round: 1, spots: spots(13) });
  client.send({ type: 'set', round: 1, spots: spots(13) });
  vi.advanceTimersByTime(400);
  comeIn();
  expect(last().said('set')).toEqual([{ type: 'set', round: 1, spots: spots(13) }]);
  last().die();
  client.send({ type: 'edit', round: 1 });
  vi.advanceTimersByTime(400);
  comeIn(view({ hand: { dealt, spots: spots(13) } }, { set: true }));
  expect(last().said('edit')).toHaveLength(1);
  // And arranging still gets through after all that.
  client.send({ type: 'arrange', round: 1, spots: spots(3) });
  client.send({ type: 'arrange', round: 1, spots: spots(2) });
  vi.advanceTimersByTime(1_000);
  expect(last().said('arrange').at(-1)).toMatchObject({ spots: spots(2) });
});

test('a set hand from an old round is not sent again', () => {
  comeIn();
  client.send({ type: 'set', round: 1, spots: spots(13) });
  last().die();
  vi.advanceTimersByTime(400);
  comeIn(view({ round: 2, hand: { dealt: DECK.slice(13, 26), spots: emptySpots() } }));
  expect([...last().said('set'), ...last().said('arrange'), ...last().said('edit')]).toEqual([]);
});

test('"next" says which screen it closes', () => {
  comeIn(view({ phase: 'showdown', hand: null }));
  client.send({ type: 'next', round: 1 });
  expect(last().said('next')).toEqual([{ type: 'next', round: 1, phase: 'showdown' }]);
});

test('stops for good when refused, replaced or left', () => {
  last().accept();
  last().say({ type: 'error', code: 'no-table' });
  expect(client.state()).toMatchObject({ link: 'closed', error: 'no-table' });

  for (const end of [() => last().die(CLOSED_ELSEWHERE), () => client.send({ type: 'leave' })]) {
    client = connectTable({ url: 'ws://x', me: { name: 'Me', face: 'teo' }, socket: FakeSocket as never, token: { get: () => null, set() {} } });
    comeIn();
    const n = FakeSocket.all.length;
    end();
    vi.advanceTimersByTime(60_000);
    expect(client.state()).toMatchObject({ link: 'closed', error: null });
    expect(FakeSocket.all).toHaveLength(n);
  }
  expect(last().said('leave')).toHaveLength(1);
});

test('a refusal during play is shown, and goes with the next move', () => {
  comeIn();
  last().say({ type: 'error', code: 'not-allowed' });
  expect(client.state()).toMatchObject({ link: 'open', error: 'not-allowed' });
  client.send({ type: 'arrange', round: 1, spots: spots(1) });
  expect(client.state().error).toBeNull();
});

test('"I\'m back" is said again when the signal drops before the next deal, and not after it', () => {
  const me = (part: object) => { const v = view({ hand: null }); Object.assign(v.seats[0]!, part); return v; };
  const again = (v: TableView) => { last().die(); vi.advanceTimersByTime(20_000); comeIn(v); };
  comeIn(me({ away: true }));
  client.send({ type: 'back' });
  expect(last().said('back')).toHaveLength(1);
  again(me({ away: true }));
  expect(last().said('back')).toHaveLength(1);
  again(me({ away: true, returning: true }));
  expect(last().said('back')).toHaveLength(0);
  last().say({ type: 'table', view: view({ round: 2 }), now: serverNow() });
  again(me({ away: true }));
  expect(last().said('back')).toHaveLength(0);
});

test('after leaving, the same link gives the same seat: the token stays on the device', () => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
  vi.stubGlobal('WebSocket', FakeSocket);
  const on = createNet('https://play.example');
  const first = on.joinTable('k7qz ', { name: 'Me', face: 'teo' });
  comeIn();
  first.send({ type: 'leave' });
  const again = on.joinTable('K7QZ', { name: 'Me', face: 'teo' });
  last().accept();
  expect(last().sent[0]).toMatchObject({ type: 'hello', token: 'secret' });
  again.close();
  const other = on.joinTable('ABCD', { name: 'Me', face: 'teo' });
  last().accept();
  expect(last().sent[0]).toMatchObject({ type: 'hello', token: null });
  other.close();
  vi.unstubAllGlobals();
});

test('with no server nothing tries to connect', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch'), socket = vi.fn();
  vi.stubGlobal('WebSocket', socket);
  const off = createNet(undefined);
  expect(off.online).toBe(false);
  await expect(off.createTable(DEFAULT_SETTINGS)).rejects.toThrow(NetError);
  await expect(off.peekTable('K7QZ')).rejects.toThrow(NetError);
  expect(() => off.joinTable('K7QZ', { name: 'A', face: 'teo' })).toThrow(NetError);
  expect(fetch).not.toHaveBeenCalled();
  expect(socket).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

test('a card placed just before the page closes or reloads is still sent', () => {
  const page = new EventTarget();
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('removeEventListener', page.removeEventListener.bind(page));
  client.close();
  client = connectTable({ url: 'ws://x', me: { name: 'Me', face: 'teo' }, socket: FakeSocket as unknown as new (url: string) => WebSocket, token: { get: () => stored, set: (t) => { stored = t; } } });
  comeIn();
  client.send({ type: 'arrange', round: 1, spots: spots(1) });
  client.send({ type: 'arrange', round: 1, spots: spots(2) });
  expect(last().said('arrange')).toHaveLength(1);
  page.dispatchEvent(new Event('pagehide'));
  expect(last().said('arrange').map((m) => (m as { spots: Spots }).spots)).toEqual([spots(1), spots(2)]);
  vi.unstubAllGlobals();
});

test('open face: a turn is sent with its number, may leave spots empty, and is forgotten with the next one', () => {
  const open = (turn: number, fixed = 0): Partial<TableView> => ({ open: { deal: 1, dealer: 1, turn: 0 }, hand: { dealt, spots: spots(fixed), open: { turn, turns: 5, place: turn ? 2 : 5, least: turn ? 2 : 3, fixed: dealt.slice(0, fixed) } } });
  comeIn(view(open(0)));
  expect(last().said('hello')).toMatchObject([{ open: true }]);
  client.send({ type: 'arrange', round: 1, spots: spots(3), turn: 0 });
  vi.advanceTimersByTime(1_000);
  expect(last().said('arrange').at(-1)).toMatchObject({ spots: spots(3), turn: 0 });
  // Set without signal: it goes as soon as there is some.
  last().die();
  client.send({ type: 'set', round: 1, spots: spots(5), turn: 0 });
  vi.advanceTimersByTime(400);
  comeIn(view(open(0)));
  expect(last().said('set')).toEqual([{ type: 'set', round: 1, spots: spots(5), turn: 0 }]);
  expect(client.state().view!.hand!.spots).toEqual(spots(5));
  // The next turn: what was moved in the last one is not laid over it, nor sent again.
  last().say({ type: 'table', view: view(open(1, 7)), now: serverNow() });
  expect(client.state().view!.hand!.spots).toEqual(spots(7));
  last().die();
  vi.advanceTimersByTime(400);
  comeIn(view(open(1, 7)));
  expect([...last().said('set'), ...last().said('arrange')]).toEqual([]);
});
