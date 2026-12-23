import type { Showdown } from '@scoop/protocol';
import { isFoul, settle, type Entry, type Rows } from '@scoop/rules';
import { DECK, shuffle, type RandomInt } from 'poker-hands';

/** Repeatable random numbers for tests. */
export function seeded(seed: number): RandomInt {
  let s = seed;
  return (below) => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * below);
  };
}

/** A round nobody planned: 2 to 4 players, some fouls, some late, some away, bonuses sometimes off. */
export function randomRound(random: RandomInt): { showdown: Showdown; you: number } {
  const count = 2 + random(3), deck = shuffle(DECK, random);
  const entries = Array.from({ length: count }, (_, i): Entry => {
    const luck = random(20), hand = deck.slice(i * 13, i * 13 + 13);
    if (luck === 0) return { status: 'sat-out' };
    if (luck === 1) return { status: 'out-of-time' };
    const deal = (): Rows => { const h = shuffle(hand, random); return [h.slice(0, 3), h.slice(3, 8), h.slice(8)]; };
    let rows = deal();
    // most people do not foul
    if (luck > 3) for (let k = 0; k < 60 && isFoul(rows); k++) rows = deal();
    return { status: 'played', rows };
  });
  const seats = [0, 1, 2, 3].slice(4 - count);
  return {
    you: seats[random(count)]!,
    showdown: {
      seats, rows: entries.map((e) => (e.status === 'played' ? e.rows : null)),
      result: settle(entries, { bonuses: random(5) > 0 }), before: seats.map(() => random(100) - 50),
    },
  };
}
