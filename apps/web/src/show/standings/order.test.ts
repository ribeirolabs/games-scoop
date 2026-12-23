import type { SeatView, Showdown } from '@scoop/protocol';
import { describe, expect, it } from 'vitest';
import { cases, seat, ends } from './samples.ts';
import { againstYou, applyPass, crownMoves, leaders, passes, places, podium, reveals, standings } from './order.ts';
import { boardLayout, shownHands } from './hands.ts';
import { againstLine, factNames, isPaused, noteFor, winnerTitle } from './words.ts';

const run = (values: number[]) => {
  const order = [...values];
  for (const at of passes(values)) applyPass(order, at);
  return order;
};

describe('passes', () => {
  it('sorts any table, one neighbour at a time', () => {
    for (let k = 0; k < 500; k++) {
      const values = Array.from({ length: 2 + (k % 3) }, () => Math.floor(Math.random() * 7) - 3);
      const rows = values.map((v, i) => ({ v, i })), order = [...rows];
      for (const at of passes(values)) {
        const { up, down } = applyPass(order, at);
        expect(up.v).toBeGreaterThan(down.v);
      }
      // A stable sort: level players keep the order they had.
      expect(order).toEqual([...rows].sort((a, b) => b.v - a.v || a.i - b.i));
    }
  });
  it('goes in the order of the feel test', () => {
    expect(passes([54, 21, 3, -78])).toEqual([]);
    expect(passes([21, 54, 3, -78])).toEqual([0]);
    expect(passes([1, 2, 3, 4])).toEqual([2, 1, 0, 2, 1, 2]);
    expect(run([1, 2, 3, 4])).toEqual([4, 3, 2, 1]);
  });
  it('does not pass on a tie', () => expect(passes([5, 5, 5])).toEqual([]));
});

describe('places and the crown', () => {
  it('shares a place and skips the next', () => {
    expect(places([9, 9, 3, 1])).toEqual([1, 1, 3, 4]);
    expect(places([9, 3, 3, 3])).toEqual([1, 2, 2, 2]);
    expect(places([9, 3, 1, 1])).toEqual([1, 2, 3, 3]);
    expect(places([0, 0])).toEqual([1, 1]);
  });
  const at = (...points: number[]) => leaders(points.map((p, seat) => ({ seat, points: p })));
  it('crowns every leader, but nobody while all are level', () => {
    expect(at(0, 0, 0)).toEqual([]);
    expect(at(4, 9, 9)).toEqual([1, 2]);
    expect(at(4, 9, 2)).toEqual([1]);
  });
  it('moves, adds and takes away crowns', () => {
    expect(crownMoves([0], [1])).toEqual({ hop: [[0, 1]], drop: [], lift: [] });
    expect(crownMoves([0], [0, 1])).toEqual({ hop: [], drop: [1], lift: [] });
    expect(crownMoves([0, 1], [1])).toEqual({ hop: [], drop: [], lift: [0] });
    expect(crownMoves([0, 1], [2])).toEqual({ hop: [[0, 2]], drop: [], lift: [1] });
    expect(crownMoves([], [3])).toEqual({ hop: [], drop: [3], lift: [] });
    expect(crownMoves([2], [2])).toEqual({ hop: [], drop: [], lift: [] });
  });
});

describe('the round in 1-rules.md', () => {
  const { showdown, seats, you } = cases['The round in the rules']!;
  it('has the numbers in the document', () => {
    expect(standings(showdown, seats).map((r) => [r.name, r.was, r.add, r.total])).toEqual([
      ['Marina', 22, -1, 21], ['Igor', 14, 40, 54], ['Bia', -5, 8, 3], ['Teo', -31, -47, -78],
    ]);
  });
  it('explains you against each player', () => {
    const all = againstYou(showdown, you, seats.map((s) => s.seat));
    expect(all.map((a) => [seats.find((s) => s.seat === a.seat)!.name, againstLine(a), a.total])).toEqual([
      ['Teo', 'Fouled +6, bonus +15', 21], ['Marina', 'Rows +1, bonus +9', 10], ['Bia', 'Rows +2, bonus +7', 9],
    ]);
  });
});

describe('every sample', () => {
  it.each(Object.entries(cases))('%s: adds up and ends on the server total', (_, { showdown, seats, you }) => {
    for (const r of standings(showdown, seats)) if (r.add !== null) expect(r.was + r.add).toBe(r.total);
    const pairs = againstYou(showdown, you, seats.map((s) => s.seat)), me = showdown.seats.indexOf(you);
    expect(pairs.reduce((n, p) => n + p.total, 0)).toBe(showdown.result.players[me]?.points ?? 0);
    for (const { pair } of pairs) if (pair) expect(pair.rowPoints).toBe(pair.rows[0] + pair.rows[1] + pair.rows[2]);
  });
});

describe('words', () => {
  const line = (name: string) => {
    const { showdown, seats, you } = cases[name]!;
    return againstYou(showdown, you, seats.map((s) => s.seat)).map(againstLine);
  };
  it('names a sat-out, a foul and a scoop', () => {
    expect(line('You sat out')).toEqual(['You sat out, no points', 'You sat out, no points', 'You sat out, no points']);
    expect(line('Bia lost signal and sat out')).toContain('Sat out, no points');
    expect(line('You fouled, and so did Teo')).toEqual(['You both fouled', 'You fouled −6', 'You fouled −6, bonus −12']);
    expect(line('Two players, you were scooped')).toEqual(['Rows −3, scoop −3, bonus −14']);
  });
  it('puts away and a lost signal before ready', () => {
    expect(noteFor(seat(0, 'A', 'teo', 0, { away: true, ready: true }), true)).toBe('Away');
    expect(noteFor(seat(0, 'A', 'teo', 0, { away: true, returning: true }), true)).toBe('Back next round');
    expect(noteFor(seat(0, 'A', 'teo', 0, { connected: false, ready: true }), true)).toBe('No signal');
    expect(noteFor(seat(0, 'A', 'teo', 0, { ready: true }), false)).toBe('');
  });
});

describe('away players', () => {
  it('keep their total, show no change and are not scored against', () => {
    const { showdown, seats, you } = cases['Bia is away, Teo is coming back']!;
    expect(standings(showdown, seats).filter((r) => r.seat > 1).map((r) => [r.add, r.was, r.total])).toEqual([[null, -20, -20], [null, -32, -32]]);
    expect(againstYou(showdown, you, showdown.seats).map((a) => a.seat)).toEqual([1]);
  });
  it('pause the match only when fewer than 2 can play and the clock is off', () => {
    const table = (...more: Partial<SeatView>[]) => more.map((m, i) => seat(i, 'A', 'teo', 0, m));
    expect(isPaused(table({}, { away: true }), null)).toBe(true);
    expect(isPaused(table({}, { away: true }), 5)).toBe(false);
    expect(isPaused(table({}, { away: true, returning: true }), null)).toBe(false);
    expect(isPaused(table({}, { connected: false }), null)).toBe(false);
  });
});

describe('the hands', () => {
  it('are everyone dealt in, you first, with names, bonuses and marks', () => {
    const { showdown, seats, you } = cases['The round in the rules']!, all = shownHands(showdown, seats, you);
    expect(all.map((h) => [h.label, h.points, h.mark, h.rows!.map((r) => r.bonus)])).toEqual([
      ['You', 40, '', [7, 4, 4]], ['Marina', -1, '', [0, 0, 6]], ['Bia', 8, '', [0, 4, 4]], ['Teo', -47, 'Foul', [0, 0, 0]],
    ]);
    expect(all[0]!.rows!.map((r) => r.hand)).toEqual(['Pair of queens', 'Straight', 'Flush']);
    expect(shownHands(showdown, seats, 2)[0]!.label).toBe('You');
  });
  it('never invent cards for someone who did not place them all', () => {
    const { showdown, seats, you } = cases['Hands: time’s up and sat out']!;
    expect(shownHands(showdown, seats, you).map((h) => [h.mark, h.rows?.length ?? null])).toEqual([['', 3], ['Time’s up', null], ['Sat out', null]]);
  });
  it.each([[390, 740], [390, 589], [482, 635], [1040, 560], [1100, 556], [390, 560]])('fit a %i by %i stage', (W, H) => {
    for (const n of [1, 2, 3, 4]) {
      const { s, w, h, at } = boardLayout(W, H, n);
      expect(s).toBeGreaterThan(0.45);
      for (const [x, y] of at) {
        expect(Math.min(x, y)).toBeGreaterThan(4);
        expect(x + w).toBeLessThan(W - 4);
        expect(y + h).toBeLessThan(H - 4);
      }
    }
  });
});

describe('match facts', () => {
  const names = (seats: number[], you: number, n = 4) => factNames({ seats, value: 1 }, podium(['A', 'B', 'C', 'D'].slice(0, n).map((x, i) => seat(i, x, 'teo', i))), you);
  it('name everyone level, you first', () => {
    expect(names([2], 0).names).toBe('C');
    expect(names([0, 2], 2)).toEqual({ names: 'You and A', short: '2 players' });
    expect(names([0, 1, 3], 2)).toEqual({ names: 'A, B and D', short: '3 players' });
    expect(names([0, 1, 2, 3], 2).names).toBe('Everyone');
    expect(names([0, 1], 0, 2).names).toBe('You and B');
  });
});

describe('match end', () => {
  const title = (seats: SeatView[], you: number) => winnerTitle(podium(seats), you).join(' ');
  const of = (...totals: number[]) => totals.map((t, i) => seat(i, 'ABCD'[i]!, 'teo', t));
  it('reveals level players together, winners last', () => {
    const steps = (...t: number[]) => reveals(podium(of(...t))).map((g) => g.map((r) => r.seat));
    expect(steps(118, 36, -41, -113)).toEqual([[3], [2], [1], [0]]);
    expect(steps(-10, 5, 5, 0)).toEqual([[0], [3], [1, 2]]);
    expect(steps(9, -3, -3, -3)).toEqual([[1, 2, 3], [0]]);
    expect(steps(0, 0)).toEqual([[0, 1]]);
  });
  it('says who won', () => {
    expect(title(of(5, -5), 0)).toBe('You take the table');
    expect(title(of(5, -5), 1)).toBe('A takes the table');
    expect(title(of(5, 5, -10), 1)).toBe('You and A share the table');
    expect(title(of(5, 5, -10), 2)).toBe('A and B share the table');
    expect(title(of(5, 5, 5, -15), 3)).toBe('Three players share the table');
    expect(title(of(0, 0, 0), 0)).toBe('Everyone shares the table');
  });
  it('totals in the samples add up to zero', () => {
    for (const { seats } of Object.values(ends)) expect(seats.reduce((n, s) => n + s.total, 0)).toBe(0);
  });
});

it('keeps someone who was not dealt in', () => {
  const { showdown, seats } = cases['The round in the rules']!;
  const without: Showdown = { ...showdown, seats: showdown.seats.map((s) => (s === 1 ? 9 : s)) };
  expect(standings(without, seats).find((r) => r.seat === 1)).toMatchObject({ add: null, status: null, was: seats[1]!.total });
});
