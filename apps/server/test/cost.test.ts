import { createTable, readMessage, step, viewFor, wakeAt, type Table, type TableEvent } from '@scoop/engine';
import { STILL_HERE, STILL_HERE_ANSWER } from '@scoop/protocol';
import { CLOCK, DEFAULT_SETTINGS, emptySpots } from '@scoop/rules';
import { secureRandomInt } from 'poker-hands';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { TableClient } from '../../web/src/contracts.ts';
import { connectTable } from '../../web/src/net/client.ts';
import { legalHand } from '../../../packages/engine/test/legal.ts';

/** What the free plan counts. */
const count: Record<string, number> = {};
const add = (what: string) => { count[what] = (count[what] ?? 0) + 1; };

/** The table object's job without the network, so a 20-minute match takes a moment. One alarm, moved as needed. */
class Room {
  table: Table = createTable('K7QZ', { ...DEFAULT_SETTINGS }, { now: Date.now() });
  sockets = new Set<Line>();
  alarm: ReturnType<typeof setTimeout> | undefined;
  alarmAt = 0;
  do(event: TableEvent, from?: Line) {
    const now = Date.now(), out = step(this.table, event, { now, randomInt: secureRandomInt });
    if (out.error) throw new Error(out.error);
    this.table = out.table;
    if (from && out.welcome) { from.seat = out.welcome.seat; from.tell({ type: 'welcome', ...out.welcome, now }); }
    if (out.tell) for (const s of this.sockets) if (s.seat !== null) s.tell({ type: 'table', view: viewFor(out.table, s.seat), now });
    const at = wakeAt(out.table);
    if (at === this.alarmAt) return;
    this.alarmAt = at;
    clearTimeout(this.alarm);
    // setTimeout cannot wait for weeks, but a table never does.
    this.alarm = setTimeout(() => { add('alarms'); this.do({ type: 'wake' }); }, at - now);
  }
}
let room: Room;

class Line {
  readyState = 0;
  seat: number | null = null;
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  constructor() {
    add('http');
    room.sockets.add(this);
    setTimeout(() => { this.readyState = 1; this.onopen!(); }, 40);
  }
  tell(message: object) { const data = JSON.stringify(message); setTimeout(() => this.onmessage!({ data }), 40); }
  send(text: string) {
    if (text === STILL_HERE) {
      add('still here');
      return void setTimeout(() => this.onmessage!({ data: STILL_HERE_ANSWER }), 80);
    }
    const message = readMessage(text)!;
    add(message.type);
    setTimeout(() => (message.type === 'ping' ? this.tell({ type: 'pong', at: message.at, now: Date.now() }) : room.do({ type: 'message', seat: this.seat, message }, this)), 40);
  }
  close() { this.readyState = 3; }
}

beforeEach(() => { vi.useFakeTimers(); for (const what in count) delete count[what]; room = new Room(); });
afterEach(() => vi.useRealTimers());

test.each([
  { clock: 90, thinks: 0, limit: 1_500 },
  // Everyone uses nearly all of the longest clock. More of "still here", and nothing else.
  { clock: CLOCK.max, thinks: 215_000, limit: 2_000 },
])('a full match of 4 players and 10 rounds stays cheap with $clock seconds a hand', async ({ clock, thinks, limit }) => {
  room.table.settings.clock = clock;
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const start = Date.now(), players: TableClient[] = [];
  for (let i = 0; i < 4; i++) {
    players.push(connectTable({ url: 'ws://x', me: { name: `P${i}`, face: 'teo' }, token: { get: () => null, set() {} }, socket: Line as never }));
    await wait(5_000);
    if (i) players[i]!.send({ type: 'ready', ready: true });
  }
  await wait(1_000);
  players[0]!.send({ type: 'start' });
  await wait(1_000);

  for (let round = 1; round <= 10; round++) {
    await wait(thinks);
    // Each places 13 cards, thinks, swaps ten times, sets, and takes 70 seconds over it.
    const hands = players.map((p) => ({ spots: emptySpots(), goal: legalHand(p.state().view!.hand!.dealt) }));
    for (let move = 0; move < 23; move++) {
      for (const [i, { spots, goal }] of hands.entries()) {
        if (move < 13) spots[move] = goal[move]!;
        else [spots[move - 13], spots[move - 12]] = [spots[move - 12]!, spots[move - 13]!];
        players[i]!.send({ type: 'arrange', round, spots });
        await wait(750);
      }
    }
    for (const [i, p] of players.entries()) p.send({ type: 'set', round, spots: hands[i]!.goal });
    await wait(25_000);
    for (const p of players) p.send({ type: 'next', round });
    await wait(15_000);
    for (const p of players) p.send({ type: 'next', round });
    await wait(1_000);
  }
  expect(room.table.phase).toBe('finished');
  for (const p of players) p.close();

  const total = Object.values(count).reduce((a, b) => a + b);
  console.log(`${Math.round((Date.now() - start) / 60_000)} minutes, ${total} counted, ${Math.floor(100_000 / total)} matches a day`, count);
  expect(total).toBeLessThan(limit);
  // Moving the alarm is not the same as it going off: when everyone presses on it never does.
  expect(count.alarms ?? 0).toBe(0);
});
