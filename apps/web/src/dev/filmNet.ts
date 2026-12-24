import { createTable, step, viewFor, type Table, type TableEvent } from '@scoop/engine';
import { PROTOCOL_VERSION, type ClientMessage, type Face } from '@scoop/protocol';
import { emptySpots, type Rows, type Spots, type TableSettings } from '@scoop/rules';
import type { Net, TableState } from '../contracts.ts';
import { bestBoard } from '../solo/best.ts';
import { chance } from './chance.ts';

/** A table for the film: the real server's rules, here in the page, with friends who place their cards by themselves. */
export interface FilmTable {
  seed: number;
  settings: TableSettings;
  /** Where the match is: this round, and everyone's points before it, you first. */
  round: number;
  totals: number[];
  me: { name: string; face: Face };
  /** `pace`: seconds until their hand is set. `foul`: they put the stronger five in the middle. */
  friends: { name: string; face: Face; pace: number; foul?: boolean }[];
}

export const toSpots = ([top, middle, bottom]: Rows, foul = false): Spots => [...top, ...(foul ? bottom : middle), ...(foul ? middle : bottom)];

export function filmNet(film: FilmTable): Net {
  const { friends, settings } = film, code = 'K7Q2';
  let table: Table = createTable(code, settings, { now: Date.now() }), state: TableState = { link: 'open', view: null, clockOffset: 0, error: null };
  const listeners = new Set<() => void>();
  let planned = '';
  const send = (event: TableEvent) => {
    const out = step(table, event, { now: Date.now(), randomInt: chance(film.seed * 1000 + table.round) });
    if (out.error) throw new Error(`The table said ${out.error}`);
    table = out.table;
    state = { ...state, view: viewFor(table, 0) };
    for (const tell of listeners) tell();
    play();
  };
  const from = (seat: number, message: ClientMessage) => send({ type: 'message', seat, message });
  /** The friends: a card now and then, then all of it. They are quick to go on afterwards. */
  const play = () => {
    const now = `${table.phase} ${table.round}`, { round, phase } = table;
    if (now === planned) return;
    planned = now;
    friends.forEach((f, i) => {
      const seat = i + 1, later = (s: number, run: () => void) => setTimeout(() => { if (`${table.phase} ${table.round}` === now) run(); }, s * 1000);
      if (phase === 'showdown') later(0.1, () => from(seat, { type: 'next', round }));
      if (phase === 'standings') later(3.5 + i * 0.9, () => from(seat, { type: 'next', round }));
      if (phase !== 'arranging') return;
      const spots = toSpots(bestBoard(table.seats[seat]!.hand!.dealt).boards[0]!, f.foul), order = [8, 9, 10, 11, 12, 3, 4, 5, 6, 7, 0, 1, 2], moves = [2, 5, 7, 10, 11, 13];
      moves.forEach((n, k) => later((f.pace * (k + 1)) / 7, () => from(seat, { type: 'arrange', round, spots: emptySpots().map((_, s) => (order.indexOf(s) < n ? spots[s]! : null)) })));
      later(f.pace, () => from(seat, { type: 'set', round, spots }));
    });
  };

  const begin = () => {
    for (const { name, face } of [film.me, ...friends]) send({ type: 'message', seat: null, message: { type: 'hello', version: PROTOCOL_VERSION, token: null, name, face } });
    friends.forEach((_, i) => from(i + 1, { type: 'ready', ready: true }));
    planned = 'arranging 1'; // not yet: first the match is put where it should be
    from(0, { type: 'start' });
    table = { ...table, round: film.round, seats: table.seats.map((s, i) => ({ ...s, total: film.totals[i]! })) };
    state = { ...state, view: viewFor(table, 0) };
    play();
  };
  return {
    online: true,
    createTable: async () => code,
    peekTable: async () => null,
    joinTable() {
      if (!table.seats.length) begin();
      return { state: () => state, subscribe: (tell) => { listeners.add(tell); return () => listeners.delete(tell); }, send: (m) => from(0, m), close() {} };
    },
  };
}
