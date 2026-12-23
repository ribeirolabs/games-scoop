import type { ServerMessage, TableView } from '@scoop/protocol';
import { emptySpots, settle, type Entry, type Rows } from '@scoop/rules';
import { isCard } from 'poker-hands';
import { expect, test } from 'vitest';
import type { TableClient } from '../../web/src/contracts.ts';
import { connectTable } from '../../web/src/net/client.ts';
import { legalHand } from '../../../packages/engine/test/legal.ts';
import { localServer, makeTable, until } from './server.ts';

const server = localServer();

/** A player using the game's own client, with everything it receives read as an attacker would. */
class Player {
  token: string | null = null;
  sockets: WebSocket[] = [];
  received = 0;
  leaks: string[] = [];
  client!: TableClient;
  readonly name: string;
  readonly code: string;

  constructor(name: string, code: string) {
    this.name = name;
    this.code = code;
    this.connect();
  }
  connect(): void {
    const player = this;
    class Watched extends WebSocket {
      constructor(url: string) {
        super(url);
        player.sockets.push(this);
        this.addEventListener('message', (e) => player.inspect(String(e.data)));
      }
    }
    this.client = connectTable({
      url: new URL(`/api/tables/${this.code}/socket`, server.url).href.replace('http', 'ws'),
      me: { name: this.name, face: 'teo' },
      token: { get: () => this.token, set: (t) => { this.token = t; } },
      socket: Watched,
    });
  }
  inspect(text: string): void {
    this.received++;
    const m = JSON.parse(text) as ServerMessage;
    if (m.type === 'table' && m.view.phase !== 'arranging') return;
    const mine = m.type === 'table' ? (m.view.hand?.dealt ?? []) : [];
    for (const [word] of text.matchAll(/\b[2-9TJQKA][shdc]\b/g)) if (isCard(word) && !mine.includes(word)) this.leaks.push(word);
  }
  get view(): TableView { return this.client.state().view!; }
  is(phase: TableView['phase'], round: number): boolean {
    const { link, view } = this.client.state();
    return link === 'open' && view?.phase === phase && view.round === round;
  }
}

test('four clients finish a 5-round match, one of them dropping and coming back', async () => {
  const code = await makeTable(server.url, { rounds: 5, clock: 60 });
  const players: Player[] = [];
  for (const name of ['Igor', 'Marina', 'Bia', 'Teo']) {
    const p = new Player(name, code);
    players.push(p);
    await until(() => p.client.state().link === 'open', `${name} to sit down`);
  }
  const all = (phase: TableView['phase'], round: number, who = players) => until(() => who.every((p) => p.is(phase, round)), `${phase} ${round}`);
  const [host, , , teo] = players as [Player, Player, Player, Player];
  expect(players.map((p) => p.view.you)).toEqual([0, 1, 2, 3]);

  const extra = new Player('Late', code);
  await until(() => extra.client.state().link === 'closed', 'a fifth player to be refused');
  expect(extra.client.state().error).toBe('full');

  for (const p of players.slice(1)) p.client.send({ type: 'ready', ready: true });
  await until(() => host.view.seats.every((s) => s.ready), 'everyone ready');
  host.client.send({ type: 'start' });

  const totals = [0, 0, 0, 0];
  for (let round = 1; round <= 5; round++) {
    await all('arranging', round);
    expect(new Set(players.flatMap((p) => p.view.hand!.dealt)).size).toBe(52);

    if (round === 2) {
      // Teo places five cards, loses signal, and finds them where they were.
      const dealt = teo.view.hand!.dealt, spots = emptySpots().map((_, i) => (i < 5 ? dealt[i]! : null));
      teo.client.send({ type: 'arrange', round, spots });
      await until(() => host.view.seats[3]!.placed === 5, 'five placed');
      const { deadline } = teo.view;
      teo.sockets.at(-1)!.close();
      await until(() => teo.client.state().link === 'lost', 'Teo to notice');
      await until(() => !host.view.seats[3]!.connected, 'the others to see it');
      expect(host.view.seats[3]!.heldUntil).toBeGreaterThan(Date.now());
      await until(() => teo.is('arranging', round), 'Teo to be back');
      await until(() => host.view.seats[3]!.connected, 'the others to see that too');
      expect(teo.view.hand).toEqual({ dealt, spots });
      expect(teo.view.deadline).toBe(deadline);
    }
    if (round === 4) {
      // Teo leaves for a round, then presses "I'm back".
      teo.client.send({ type: 'leave' });
      await until(() => host.view.seats[3]!.away, 'Teo to be away');
      teo.connect();
      await until(() => teo.client.state().link === 'open', 'Teo to look in');
      expect(teo.view.hand).toBeNull();
      expect(teo.view.you).toBe(3);
      expect(teo.view.seats[3]).toMatchObject({ away: true, returning: false, total: totals[3] });
      teo.client.send({ type: 'back' });
      await until(() => host.view.seats[3]!.returning, 'Teo to be returning');
    }
    if (round === 3) {
      // The page is closed and opened again: a new client that has only the token.
      teo.client.close();
      await until(() => !host.view.seats[3]!.connected, 'Teo gone');
      teo.connect();
      await all('arranging', round);
      expect(teo.view.you).toBe(3);
    }

    for (const p of players) if (p.view.hand) p.client.send({ type: 'set', round, spots: legalHand(p.view.hand!.dealt) });
    await all('showdown', round);
    const { rows, result, before } = host.view.showdown!;
    expect(result).toEqual(settle(rows.map((r): Entry => (r ? { status: 'played', rows: r as Rows } : { status: 'sat-out' }))));
    expect(before).toEqual(totals);
    result.players.forEach((p, i) => { totals[i]! += p.points; });
    for (const p of players) expect(p.view.seats.map((s) => s.total)).toEqual(totals);

    for (const p of players) p.client.send({ type: 'next', round });
    await all('standings', round);
    for (const p of players) p.client.send({ type: 'next', round });
  }
  await all('finished', 5);
  expect(totals.reduce((a, b) => a + b)).toBe(0);
  for (const p of players) {
    expect(p.leaks).toEqual([]);
    expect(p.received).toBeGreaterThan(30);
    p.client.close();
  }
});
