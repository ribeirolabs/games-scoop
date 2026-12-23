import { CARDS_OPTIONS, cardsEach, settle, type Entry, type Rows } from '@scoop/rules';
import { describe, expect, test } from 'vitest';
import { shuffle } from 'poker-hands';
import { Host } from './harness.ts';

/** Four players dropping, leaving, fouling and running late, over whole matches. `Host` checks every message sent. */
export const randomMatches = (from: number, to: number) => describe('full random matches', () => {
  test.each(Array.from({ length: to - from }, (_, i) => from + i))('match %i', (seed) => {
    const players = 2 + (seed % 3);
    const h = new Host({ rounds: 5, bonuses: seed % 4 !== 0, cards: CARDS_OPTIONS[Math.floor(seed / 3) % 3]! }, seed);
    const pick = <T,>(items: readonly T[]): T => items[h.random(items.length)]!;
    const chance = (n: number) => h.random(100) < n;
    for (let i = 0; i < players; i++) h.join(`P${i}`);
    for (let i = 1; i < players; i++) h.say(i, { type: 'ready', ready: true });
    h.say(0, { type: 'start' });

    let settled = 0;
    for (let turn = 0; h.table.phase !== 'finished' && !h.over; turn++) {
      expect(turn).toBeLessThan(5000);
      const t = h.table, seat = pick(t.seats), i = seat.seat, wasRound = settled;
      const stopped = t.phase === 'standings' && t.deadline === null;
      if (!h.online.has(i)) {
        if (chance(15)) h.back(i);
      } else if (seat.away && !seat.returning && chance(50)) h.say(i, { type: 'back' });
      else if (stopped && chance(2)) h.say(i, { type: 'end' });
      else if (chance(3)) h.drop(i);
      else if (chance(1) && chance(40)) h.say(i, { type: 'leave' });
      else if (t.phase === 'arranging' && !seat.hand) continue;
      else if (t.phase === 'arranging' && !seat.hand!.set) {
        // Often a careless order, so there are fouls too.
        const spots = chance(50) ? h.good(i) : shuffle(seat.hand!.dealt, h.random).slice(0, 13);
        if (chance(60)) h.set(i, spots);
        else h.say(i, { type: 'arrange', round: t.round, spots: spots.map((c) => (chance(20) ? null : c)) });
      } else if (t.phase === 'arranging' && chance(10)) h.say(i, { type: 'edit', round: t.round });
      else if (t.phase !== 'arranging') h.next(i);
      h.pass(h.random(6_000));

      const now = h.table;
      if (now.showdown && now.phase === 'showdown' && now.round > wasRound) {
        settled = now.round;
        const { showdown: s } = now;
        // Worked out again from what was shown. It has to be what the table says.
        const entries = s.rows.map((rows, k): Entry => rows ? { status: 'played', rows: rows as Rows } : { status: s.result.players[k]!.status as 'sat-out' | 'out-of-time' });
        const again = settle(entries, { bonuses: now.settings.bonuses });
        expect(s.result).toEqual(again);
        s.seats.forEach((n, k) => expect(h.seat(n).total).toBe(s.before[k]! + again.players[k]!.points));
      }
      if (now.phase === 'arranging' && now.round !== t.round) {
        const hands = now.seats.flatMap((p) => p.hand ?? []);
        for (const { dealt } of hands) expect(dealt).toHaveLength(cardsEach(now.settings, hands.length));
        expect(new Set(hands.flatMap((p) => p.dealt)).size).toBe(hands.length * hands[0]!.dealt.length);
      }
      if (now.phase === 'arranging') for (const p of now.seats) if (p.away && !p.hand) expect(p.total).toBe(t.seats.find((x) => x.seat === p.seat)!.total);
      // Nobody plays on alone, and no clock runs for them.
      const able = now.seats.filter((p) => !p.away || p.returning).length, playing = now.seats.filter((p) => p.hand && !p.away).length;
      if (now.phase === 'arranging') expect(playing).toBeGreaterThan(1);
      if ((now.phase === 'showdown' || now.phase === 'standings') && now.round < now.settings.rounds && able < 2) expect(now).toMatchObject({ phase: 'standings', deadline: null });
      const host = now.seats.find((p) => p.seat === now.owner)!;
      expect(host.away && now.seats.some((p) => !p.away)).toBe(false);
      expect(now.seats).toHaveLength(players);
      expect(now.seats.reduce((sum, s) => sum + s.total, 0)).toBe(0);
    }
    expect(h.sent).toBeGreaterThan(20);
  });
});
