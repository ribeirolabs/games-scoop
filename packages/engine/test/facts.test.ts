import type { MatchFacts } from '@scoop/protocol';
import { emptySpots, isFoul, rowsFromSpots, type Spots } from '@scoop/rules';
import { describe, expect, test } from 'vitest';
import { count, factsOf, newTally, type Seat } from '../src/index.ts';
import { Host } from './harness.ts';

const seats = (...tallies: [bestRound: number, bonus: number, fouls: number][]) =>
  tallies.map(([bestRound, bonus, fouls], seat) => ({ seat, tally: { bestRound, bonus, fouls } }) as Seat);

describe('facts', () => {
  test('names who did most, and everyone level with them', () => {
    expect(factsOf(seats([40, 10, 0], [12, 74, 1], [40, 3, 3]))).toEqual({
      bestRound: { seats: [0, 2], value: 40 }, mostBonus: { seats: [1], value: 74 }, mostFouls: { seats: [2], value: 3 },
    });
  });
  test('leaves out what nobody has', () => {
    expect(factsOf(seats([0, 0, 0], [0, 0, 0]))).toEqual({ bestRound: null, mostBonus: null, mostFouls: null });
  });
  test('counts a round', () => {
    const t = newTally();
    count(t, { status: 'played', points: 21, bonuses: [9, 0, 6] });
    count(t, { status: 'foul', points: -18, bonuses: [0, 0, 0] });
    count(t, { status: 'out-of-time', points: -6, bonuses: [0, 0, 0] });
    count(t, { status: 'sat-out', points: 0, bonuses: [0, 0, 0] });
    count(t, { status: 'played', points: 4, bonuses: [0, 2, 0] });
    expect(t).toEqual({ bestRound: 21, bonus: 17, fouls: 2 });
  });
});

/** The best row in the middle. */
function foulHand(h: Host, seat: number): Spots {
  const g = h.good(seat), spots = [...g.slice(0, 3), ...g.slice(8), ...g.slice(3, 8)] as Spots;
  if (isFoul(rowsFromSpots(spots)!)) return spots;
  throw new Error('no foul in this deal');
}

describe('over a match', () => {
  /** Every round's results, added up here from what everyone was shown. */
  function play(h: Host, players: number, act: (round: number) => void): MatchFacts {
    const best = Array(players).fill(0), bonus = Array(players).fill(0), fouls = Array(players).fill(0);
    for (let r = 1; r <= h.table.settings.rounds; r++) {
      expect(h.view(0).facts).toBeNull();
      act(r);
      const { showdown } = h.view(0);
      showdown!.seats.forEach((s, i) => {
        const p = showdown!.result.players[i]!;
        best[s] = Math.max(best[s], p.points);
        bonus[s] += p.bonuses.reduce((a, b) => a + b, 0);
        if (p.status === 'foul' || p.status === 'out-of-time') fouls[s]++;
      });
      expect(h.table.phase).toBe('showdown');
      h.next(...h.online);
      expect(h.view(0).facts).toBeNull();
      h.next(...h.online);
    }
    expect(h.table.phase).toBe('finished');
    const most = (all: number[]) => { const value = Math.max(...all); return value > 0 ? { seats: all.flatMap((v, s) => (v === value ? [s] : [])), value } : null; };
    const facts = h.view(0).facts!;
    expect(facts).toEqual({ bestRound: most(best), mostBonus: most(bonus), mostFouls: most(fouls) });
    return facts;
  }

  test('fouls and running out of time count, being away does not', () => {
    const h = new Host({ rounds: 5 }).start(3);
    const facts = play(h, 3, (r) => {
      if (r === 1) { h.set(0, foulHand(h, 0)); h.set(1); h.set(2); }
      else if (r === 2) { h.set(0); h.set(1); h.pass(92_000); } // seat 2 is there, with cards in hand
      else if (r === 3) { h.set(0); h.say(1, { type: 'arrange', round: 3, spots: emptySpots() }); h.set(2); h.pass(92_000); }
      else if (r === 4) { h.set(0); h.set(1); h.drop(2); h.pass(92_000); } // seat 2 lost signal: sat out, then away
      else { h.set(0); h.set(1); }
    });
    expect(facts.mostFouls).toEqual({ seats: [0, 1, 2], value: 1 });
  });

  test('a new match starts from nothing', () => {
    const h = new Host({ rounds: 5 }).start(2);
    play(h, 2, () => { h.set(0); h.pass(92_000); });
    expect(h.view(1).facts!.mostFouls).toEqual({ seats: [1], value: 5 });
    h.say(0, { type: 'start' });
    expect(h.view(0).facts).toBeNull();
    h.say(1, { type: 'ready', ready: true });
    h.say(0, { type: 'start' });
    expect(play(h, 2, () => { h.set(0); h.set(1); }).mostFouls).toBeNull();
  });

  test('stay as they are when someone leaves afterwards', () => {
    const h = new Host({ rounds: 5 }).start(3), facts = play(h, 3, () => { h.set(0); h.set(1); h.set(2); });
    h.say(2, { type: 'leave' });
    expect(h.view(0).facts).toEqual(facts);
  });

  test('a table stored before tallies goes on, without facts until its next match', () => {
    const h = new Host({ rounds: 5 }).start(2);
    h.toStandings(0, 1);
    const old = JSON.parse(h.stored);
    for (const s of old.seats) delete s.tally;
    h.stored = JSON.stringify(old);
    h.next(0, 1);
    for (let r = 2; r <= 5; r++) { h.toStandings(0, 1); h.next(0, 1); }
    expect(h.table.phase).toBe('finished');
    expect(h.view(0).facts).toBeNull();
    h.say(0, { type: 'start' }); h.say(1, { type: 'ready', ready: true }); h.say(0, { type: 'start' });
    play(h, 2, () => { h.set(0); h.set(1); });
  });
});
