import { describe, expect, test } from 'vitest';
import { step } from '../src/index.ts';
import { Host } from './harness.ts';

const STOPPED = { phase: 'standings', deadline: null };
/** The two ways to be gone: at once, or when the held minute has run out. */
const WAYS = ['leave', 'drop'] as const;
function go(h: Host, how: (typeof WAYS)[number], ...seats: number[]): void {
  for (const s of seats) how === 'leave' ? h.say(s, { type: 'leave' }) : h.drop(s);
  if (how === 'drop') h.pass(60_000);
}
const everyone = (n: number) => Array.from({ length: n }, (_, i) => i);
const totals = (h: Host) => h.table.seats.map((s) => s.total);
const sum = (h: Host) => totals(h).reduce((a, b) => a + b, 0);

describe.each([2, 3, 4])('one of %i players is left', (n) => {
  const all = everyone(n), others = all.slice(1);
  /** One round done, so there are points to keep. */
  const second = () => {
    const h = new Host({ rounds: 5, clock: 120 }).start(n);
    h.toStandings(...all);
    h.next(...all);
    expect(h.table).toMatchObject({ phase: 'arranging', round: 2 });
    return h;
  };

  describe.each(WAYS)('they %s', (how) => {
    test('while arranging: the round is called off, no points, and its number is dealt again', () => {
      const h = second(), before = totals(h);
      go(h, how, ...others);
      expect(h.table).toMatchObject({ ...STOPPED, round: 1, showdown: null });
      expect(totals(h)).toEqual(before);
      expect(h.view(0)).toMatchObject({ hand: null, host: 0 });
      h.pass(10 * 60_000);
      expect(h.table).toMatchObject({ ...STOPPED, round: 1 });
      h.back(1);
      expect(h.table).toMatchObject(STOPPED); // looking in is not enough
      h.say(1, { type: 'back' });
      expect(h.table).toMatchObject({ phase: 'arranging', round: 2 });
      expect(h.table.seats.filter((s) => s.hand).map((s) => s.seat)).toEqual([0, 1]);
      expect(h.table.deadline).toBe(h.now + 120_000);
    });

    test('after the one left has set: still called off, nobody else had a hand', () => {
      const h = second();
      h.set(0);
      go(h, how, ...others);
      expect(h.table).toMatchObject({ ...STOPPED, showdown: null });
    });

    test.each(['showdown', 'standings'] as const)('at the %s: the round counts, and no clock runs', (stage) => {
      const h = new Host({ rounds: 5 }).start(n);
      for (const s of all) h.set(s);
      if (stage === 'standings') h.next(...all);
      const before = totals(h);
      go(h, how, ...others);
      expect(h.table).toMatchObject({ ...STOPPED, round: 1 });
      expect(totals(h)).toEqual(before);
      // From the standings the held minute can run into the next deal, which is then called off.
      if (how === 'leave' || stage === 'showdown') expect(h.table.showdown).not.toBeNull();
      h.pass(10 * 60_000);
      expect(h.table).toMatchObject({ ...STOPPED, round: 1 });
    });

    test('in the last round, once it is settled: on to the podium as always', () => {
      const h = new Host({ rounds: 5 }).start(n);
      for (let r = 1; r < 5; r++) { h.toStandings(...all); h.next(...all); }
      for (const s of all) h.set(s);
      go(h, how, ...others);
      h.pass(3 * 60_000);
      expect(h.table).toMatchObject({ phase: 'finished', round: 5 });
    });

    test('while arranging the last round: called off, and it can still be played', () => {
      const h = new Host({ rounds: 5 }).start(n);
      for (let r = 1; r < 5; r++) { h.toStandings(...all); h.next(...all); }
      go(h, how, ...others);
      expect(h.table).toMatchObject({ ...STOPPED, round: 4 });
      h.back(1);
      h.say(1, { type: 'back' });
      expect(h.table).toMatchObject({ phase: 'arranging', round: 5 });
    });

    test('ending it: final standings with the points so far, then a new match', () => {
      const h = second(), before = totals(h);
      go(h, how, ...others);
      expect(h.say(0, { type: 'end' }).error).toBeNull();
      expect(h.table).toMatchObject({ phase: 'finished', deadline: null, showdown: null });
      expect(totals(h)).toEqual(before);
      expect(h.view(0).facts).not.toBeNull();
      h.say(0, { type: 'start' });
      expect(h.table).toMatchObject({ phase: 'waiting', round: 0 });
      expect(h.table.seats.map((s) => s.seat)).toEqual([0]);
      expect(h.join().welcome?.seat).toBe(1);
    });

    test('ending it before any round is finished: everyone at zero', () => {
      const h = new Host().start(n);
      go(h, how, ...others);
      expect(h.table).toMatchObject({ ...STOPPED, round: 0 });
      h.say(0, { type: 'end' });
      expect(h.table.phase).toBe('finished');
      expect(totals(h)).toEqual(all.map(() => 0));
      expect(h.view(0).facts).toEqual({ bestRound: null, mostBonus: null, mostFouls: null });
    });

    test('a guest left alone has the table and may end it', () => {
      const h = second();
      go(h, how, ...all.slice(0, -1));
      expect(h.view(n - 1).host).toBe(n - 1);
      h.say(n - 1, { type: 'end' });
      expect(h.table.phase).toBe('finished');
    });
  });
});

describe('a round cut short with hands already set', () => {
  test('two set hands count; whoever was still arranging sits it out, with no foul', () => {
    const h = new Host().start(3);
    h.set(1); h.set(2);
    h.say(1, { type: 'leave' });
    expect(h.table.phase).toBe('arranging');
    h.say(2, { type: 'leave' });
    expect(h.table).toMatchObject({ ...STOPPED, round: 1 });
    expect(h.table.showdown!.result.players.map((p) => p.status)).toEqual(['sat-out', 'played', 'played']);
    expect(h.seat(0).total).toBe(0);
    expect(h.table.showdown!.result.pairs.length).toBeGreaterThan(0);
    expect(sum(h)).toBe(0);
  });

  test('all 13 down but not set does not count for the one still arranging', () => {
    const h = new Host().start(3);
    h.say(0, { type: 'arrange', round: 1, spots: h.good(0) });
    h.set(1); h.set(2);
    h.say(1, { type: 'leave' }); h.say(2, { type: 'leave' });
    expect(h.table.showdown!.result.players[0]!.status).toBe('sat-out');
  });

  test('all 13 left behind on the table is a hand, as always', () => {
    const h = new Host().start(2);
    h.say(1, { type: 'arrange', round: 1, spots: h.good(1) });
    h.set(0);
    h.say(1, { type: 'leave' });
    expect(h.table).toMatchObject({ ...STOPPED, round: 1 });
    expect(h.table.showdown!.result.players.map((p) => p.status)).toEqual(['played', 'played']);
    expect(sum(h)).toBe(0);
  });

  test('one set and one left behind unfinished is called off', () => {
    const h = new Host().start(4);
    h.set(1);
    for (const s of [1, 2, 3]) h.say(s, { type: 'leave' });
    expect(h.table).toMatchObject({ ...STOPPED, round: 0, showdown: null });
  });
});

describe('who is left', () => {
  test('two left is a game: it goes on', () => {
    const h = new Host().start(4);
    h.say(1, { type: 'leave' }); h.say(2, { type: 'leave' });
    expect(h.table).toMatchObject({ phase: 'arranging', round: 1 });
  });

  test('a held seat still counts, until its minute is over', () => {
    const h = new Host({ clock: 120 }).start(2);
    h.drop(1);
    h.pass(59_999);
    expect(h.table.phase).toBe('arranging');
    expect(h.say(0, { type: 'end' }).tell).toBe(false);
    h.pass(1);
    expect(h.table).toMatchObject(STOPPED);
  });

  test('both drop: the one with signal again first is asked, and the other can still come back', () => {
    const h = new Host({ clock: 120 }).start(2);
    h.drop(1);
    h.pass(10_000);
    h.drop(0);
    h.pass(50_000);
    expect(h.table).toMatchObject(STOPPED);
    expect(h.seat(0)).toMatchObject({ away: false, connected: false });
    h.back(0);
    expect(h.table).toMatchObject(STOPPED);
    expect(h.view(0).seats.map((s) => s.away)).toEqual([false, true]);
    h.back(1); h.say(1, { type: 'back' });
    expect(h.table).toMatchObject({ phase: 'arranging', round: 1 });
  });

  test('both gone for good: "I\'m back" makes you the one left, who can end it', () => {
    const h = new Host({ clock: 120 }).start(2);
    h.drop(0); h.drop(1);
    h.pass(5 * 60_000);
    h.back(1);
    expect(h.say(1, { type: 'end' }).tell).toBe(false); // still away
    h.say(1, { type: 'back' });
    expect(h.view(1)).toMatchObject({ ...STOPPED, host: 1, seats: [{ away: true }, { away: false, returning: false }] });
    h.say(1, { type: 'end' });
    expect(h.table.phase).toBe('finished');
  });

  test('the one left reloads: still stopped, still theirs to end', () => {
    const h = new Host().start(2);
    h.say(1, { type: 'leave' });
    h.drop(0);
    h.pass(2_000);
    h.back(0);
    expect(h.view(0)).toMatchObject(STOPPED);
    h.say(0, { type: 'end' });
    expect(h.table.phase).toBe('finished');
  });

  test('someone is back just before "end" arrives: the match goes on', () => {
    const h = new Host().start(2);
    h.say(1, { type: 'leave' });
    h.back(1); h.say(1, { type: 'back' });
    expect(h.say(0, { type: 'end' })).toMatchObject({ error: null, tell: false });
    expect(h.table.phase).toBe('arranging');
  });

  test('someone already on their way back: the round is cut short and the next one starts at once', () => {
    const h = new Host().start(3);
    h.say(2, { type: 'leave' });
    h.back(2); h.say(2, { type: 'back' });
    h.say(1, { type: 'leave' });
    expect(h.table).toMatchObject({ phase: 'arranging', round: 1 });
    expect(h.table.seats.filter((s) => s.hand).map((s) => s.seat)).toEqual([0, 2]);
  });

  test('only someone on their way back is left: they are in, and may end it', () => {
    const h = new Host().start(3);
    h.say(2, { type: 'leave' });
    h.back(2); h.say(2, { type: 'back' });
    h.drop(0); h.drop(1);
    h.pass(60_000);
    expect(h.view(2)).toMatchObject({ ...STOPPED, host: 2 });
    expect(h.seat(2)).toMatchObject({ away: false, returning: false });
    h.say(2, { type: 'end' });
    expect(h.table.phase).toBe('finished');
  });

  test('"end" means nothing while a match is going on, in the waiting room or after it', () => {
    const h = new Host().start(2), stored = h.stored;
    expect(h.say(0, { type: 'end' })).toMatchObject({ error: null, tell: false });
    expect(h.stored).toBe(stored);
    const room = new Host();
    room.join();
    expect(room.say(0, { type: 'end' }).tell).toBe(false);
  });

  test('a table stored by the version before, with one player still arranging, stops at the next event', () => {
    const h = new Host().start(2), old = h.table;
    Object.assign(old.seats[1]!, { away: true, connected: false });
    const out = step(old, { type: 'message', seat: 0, message: { type: 'arrange', round: 1, spots: h.good(0) } }, { now: h.now, randomInt: h.random });
    expect(out.table).toMatchObject({ ...STOPPED, round: 0 });
  });
});
