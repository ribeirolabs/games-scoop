import type { ClientMessage, Phase } from '@scoop/protocol';
import { DEFAULT_SETTINGS, emptySpots } from '@scoop/rules';
import { describe, expect, test } from 'vitest';
import { EMPTY_TABLE_MS, GRACE_MS, QUIET_TABLE_MS, readSettings, wakeAt } from '../src/index.ts';
import { cardsOf, Host } from './harness.ts';

const CLOCK = 90_000;

describe('waiting room', () => {
  test('seats fill in order, then the table is full', () => {
    const h = new Host({ seats: 3 });
    expect([h.join(), h.join(), h.join()].map((s) => s.welcome?.seat)).toEqual([0, 1, 2]);
    expect(h.join().error).toBe('full');
    expect(new Set(h.tokens).size).toBe(3);
  });

  test('needs two people, all ready, and the host', () => {
    const h = new Host();
    h.join();
    expect(h.say(0, { type: 'start' }).error).toBe('not-allowed');
    h.join();
    expect(h.say(0, { type: 'start' }).error).toBe('not-allowed');
    h.say(1, { type: 'ready', ready: true });
    expect(h.view(0).seats.every((s) => s.ready)).toBe(true);
    expect(h.say(1, { type: 'start' }).error).toBe('not-allowed');
    expect(h.say(0, { type: 'start' }).error).toBeNull();
    expect(h.table.phase).toBe('arranging');
  });

  test('only the host changes settings, and never below the people seated', () => {
    const h = new Host();
    h.join(); h.join(); h.join();
    const settings = { ...h.table.settings, rounds: 5 as const };
    expect(h.say(1, { type: 'settings', settings }).error).toBe('not-allowed');
    expect(h.say(0, { type: 'settings', settings: { ...settings, seats: 2 } }).error).toBe('not-allowed');
    expect(h.say(0, { type: 'settings', settings }).error).toBeNull();
    expect(h.table.settings.rounds).toBe(5);
  });

  test('the number of cards has to be on the list, and an older client that leaves it out means 13', () => {
    const { cards, ...older } = DEFAULT_SETTINGS;
    expect(cards).toBe(15);
    expect(readSettings(older)).toEqual({ ...older, cards: 13 });
    expect(readSettings(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
    for (const bad of [12, 14, 16, 18, 52, 0, -13, '15', null, [15]]) expect(readSettings({ ...older, cards: bad }), String(bad)).toBeNull();
    const h = new Host();
    h.join();
    expect(h.say(0, { type: 'settings', settings: { ...DEFAULT_SETTINGS, cards: 52 as never } }).error).toBe('bad-message');
  });

  test('a match stored before there was a choice goes on with 13', () => {
    const h = new Host({ cards: 13 }).start(2), old = JSON.parse(h.stored) as { settings: { cards?: number } };
    delete old.settings.cards;
    h.stored = JSON.stringify(old);
    expect(h.table.settings.cards).toBe(13);
    h.stored = JSON.stringify(h.table);
    h.toStandings(0, 1);
    h.next(0, 1);
    expect(h.table.round).toBe(2);
    expect(cardsOf(h.table)).toHaveLength(26);
  });

  test('a dropped seat is held for a minute, blocks the start, then is free', () => {
    const h = new Host();
    h.join(); h.join();
    h.say(1, { type: 'ready', ready: true });
    h.drop(1);
    expect(h.view(0).seats[1]).toMatchObject({ connected: false, heldUntil: h.now + 60_000, ready: false });
    expect(h.say(0, { type: 'start' }).error).toBe('not-allowed');
    h.pass(59_999);
    h.back(1);
    expect(h.view(0).seats[1]).toMatchObject({ connected: true, heldUntil: null, ready: true });
    h.drop(1);
    h.pass(60_000);
    expect(h.table.seats).toHaveLength(1);
  });

  test('when the host leaves, the next seat has the table', () => {
    const h = new Host();
    h.join(); h.join(); h.join();
    expect(h.say(0, { type: 'leave' }).left).toBe(true);
    expect(h.view(1).host).toBe(1);
    h.say(1, { type: 'leave' }); h.say(2, { type: 'leave' });
    expect(h.join().welcome?.seat).toBe(0);
    expect(h.view(0).host).toBe(0);
  });
});

describe('a round', () => {
  test.each([[13, 2, 13], [13, 4, 13], [15, 2, 15], [15, 3, 15], [15, 4, 13], [17, 2, 17], [17, 3, 17], [17, 4, 13]] as const)('set to %i with %i players, deals %i different cards each', (cards, players, each) => {
    const h = new Host({ cards }).start(players);
    expect(new Set(cardsOf(h.table)).size).toBe(players * each);
    for (let i = 0; i < players; i++) {
      expect(h.seat(i).hand!.dealt).toHaveLength(each);
      expect(h.view(i).hand!.dealt).toEqual(h.seat(i).hand!.dealt);
    }
  });

  test('goes back to 15 when a fourth player leaves, and to 13 when they return', () => {
    const h = new Host().start(4), sizes = () => h.table.seats.map((s) => s.hand?.dealt.length ?? null);
    expect(sizes()).toEqual([13, 13, 13, 13]);
    h.say(3, { type: 'leave' });
    h.toStandings(0, 1, 2);
    h.next(0, 1, 2);
    expect(h.table.round).toBe(2);
    expect(sizes()).toEqual([15, 15, 15, null]);
    h.back(3);
    h.say(3, { type: 'back' });
    expect(sizes()).toEqual([15, 15, 15, null]);
    h.toStandings(0, 1, 2);
    h.next(0, 1, 2, 3);
    expect(sizes()).toEqual([13, 13, 13, 13]);
    expect(h.table.settings.cards).toBe(15);
  });

  test('any 13 of the cards dealt make a hand, and nobody is ever told about the rest', () => {
    const h = new Host({ cards: 17 }).start(2);
    const { dealt } = h.seat(0).hand!, spots = h.good(0), unused = [0, 1].map((i) => h.seat(i).hand!.dealt.filter((c) => !h.good(i).includes(c)));
    expect(unused.map((u) => u.length)).toEqual([4, 4]);
    const swapped = [...spots]; swapped[0] = unused[0]![0]!;
    expect(h.say(0, { type: 'arrange', round: 1, spots: swapped }).error).toBeNull();
    expect(h.set(0, [unused[1]![0]!, ...spots.slice(1)]).error).toBe('bad-message');
    expect(h.set(0, [...dealt] as never).error).toBe('bad-message');
    h.set(0, spots); h.set(1);
    expect(h.table.phase).toBe('showdown');
    for (const view of [h.view(0), h.view(1)]) {
      expect(view.showdown!.result.players.map((p) => p.status)).toEqual(['played', 'played']);
      for (const card of unused.flat()) expect(JSON.stringify(view)).not.toContain(card);
    }
  });

  test('others see how many cards are placed, and only when that changes', () => {
    const h = new Host().start(2);
    const [a, b] = h.seat(0).hand!.dealt, spots = emptySpots();
    spots[0] = a!; spots[5] = b!;
    expect(h.say(0, { type: 'arrange', round: 1, spots }).tell).toBe(true);
    expect(h.view(1).seats[0]!.placed).toBe(2);
    [spots[0], spots[5]] = [spots[5]!, spots[0]!];
    expect(h.say(0, { type: 'arrange', round: 1, spots }).tell).toBe(false);
    expect(h.view(0).hand!.spots).toEqual(spots);
  });

  test('ends when all are set, and a set hand can be taken back until then', () => {
    const h = new Host().start(2);
    h.set(0);
    expect(h.view(1).seats[0]!.set).toBe(true);
    h.say(0, { type: 'edit', round: 1 });
    h.set(1);
    expect(h.table.phase).toBe('arranging');
    h.set(0);
    expect(h.table.phase).toBe('showdown');
    expect(h.say(0, { type: 'edit', round: 1 })).toMatchObject({ error: null, tell: false });
  });

  test('setting needs all 13 spots filled', () => {
    const h = new Host().start(2);
    const spots = h.good(0);
    spots[12] = null;
    expect(h.set(0, spots).error).toBe('not-allowed');
  });

  test('when the clock ends, 13 placed counts and fewer is a foul for someone connected', () => {
    const h = new Host().start(3);
    h.say(0, { type: 'arrange', round: 1, spots: h.good(0) });
    h.set(2);
    h.pass(CLOCK);
    expect(h.table.phase).toBe('arranging'); // a last message may still be on its way
    h.pass(GRACE_MS);
    expect(h.table.showdown!.result.players.map((p) => p.status)).toEqual(['played', 'out-of-time', 'played']);
    expect(h.table.showdown!.rows[1]).toBeNull();
  });

  test('late messages after the clock change nothing and are not errors', () => {
    const h = new Host().start(2);
    const spots = h.good(0);
    h.pass(CLOCK + GRACE_MS);
    const stored = h.stored;
    expect(h.say(0, { type: 'set', round: 1, spots })).toMatchObject({ error: null, tell: false });
    expect(h.stored).toBe(stored);
  });

  test('showdown and standings each wait for everyone, but not for ever', () => {
    const h = new Host().start(2);
    h.set(0); h.set(1);
    h.next(0);
    expect(h.table.phase).toBe('showdown');
    h.pass(60_000);
    expect(h.table.phase).toBe('standings');
    // A late "seen the showdown" does not count as ready for the next round.
    h.say(0, { type: 'next', round: 1, phase: 'showdown' });
    expect(h.view(0).seats[0]!.ready).toBe(false);
    h.next(1);
    h.pass(45_000);
    expect(h.table).toMatchObject({ phase: 'arranging', round: 2 });
  });
});

describe('losing signal', () => {
  test('back in time: same cards, same arrangement, same clock', () => {
    const h = new Host().start(3);
    const spots = emptySpots();
    spots[3] = h.seat(1).hand!.dealt[4]!;
    h.say(1, { type: 'arrange', round: 1, spots });
    const before = h.view(1);
    h.drop(1);
    h.pass(50_000);
    h.back(1);
    expect(h.view(1).hand).toEqual(before.hand);
    expect(h.view(1).deadline).toBe(before.deadline);
  });

  test('the round waits while the seat is held, then goes on without them', () => {
    const h = new Host().start(3);
    h.drop(1);
    h.set(0); h.set(2);
    expect(h.table.phase).toBe('arranging');
    h.pass(60_000);
    expect(h.table.phase).toBe('showdown');
    expect(h.table.showdown!.result.players[1]).toMatchObject({ status: 'sat-out', points: 0 });
  });

  test('all 13 placed counts, even when they are away', () => {
    const h = new Host().start(3);
    h.say(1, { type: 'arrange', round: 1, spots: h.good(1) });
    h.drop(1);
    h.pass(CLOCK + GRACE_MS);
    expect(h.table.showdown!.result.players[1]!.status).toBe('played');
  });

  test('after the minute they are away: seat and points kept, no cards, nobody waits', () => {
    const h = new Host({ rounds: 5 }).start(3);
    h.toStandings(0, 1, 2);
    const total = h.seat(2).total;
    h.drop(2);
    h.pass(1_000);
    h.next(0, 1);
    expect(h.table).toMatchObject({ phase: 'arranging', round: 2 }); // still held, so still dealt in
    h.set(0); h.set(1);
    expect(h.table.phase).toBe('arranging');
    h.pass(59_000);
    expect(h.table.phase).toBe('showdown');
    expect(h.table.showdown!.result.players[2]).toMatchObject({ status: 'sat-out', points: 0 });
    expect(h.view(0).seats[2]).toMatchObject({ away: true, returning: false, connected: false, heldUntil: null, total });
    for (let r = 2; r <= 5; r++) {
      if (r > 2) { h.set(0); h.set(1); expect(h.table.showdown!.seats).toEqual([0, 1]); }
      h.next(0, 1); h.next(0, 1);
    }
    expect(h.table.phase).toBe('finished');
    expect(h.view(0).seats[2]).toMatchObject({ away: true, total });
  });

  test('leaving is away at once, and the others can finish early', () => {
    const h = new Host().start(3);
    h.set(0); h.set(1);
    expect(h.say(2, { type: 'leave' }).left).toBe(true);
    expect(h.table.phase).toBe('showdown');
    expect(h.seat(2)).toMatchObject({ away: true, heldUntil: null });
  });

  test('leaving with all 13 placed still counts', () => {
    const h = new Host().start(3);
    h.say(1, { type: 'arrange', round: 1, spots: h.good(1) });
    h.say(1, { type: 'leave' });
    h.set(0); h.set(2);
    expect(h.table.showdown!.result.players[1]!.status).toBe('played');
  });

  test('reconnecting is not enough: "I\'m back" deals them in next round', () => {
    const h = new Host().start(3);
    h.say(2, { type: 'leave' });
    h.back(2);
    expect(h.view(2)).toMatchObject({ hand: null, seats: [{}, {}, { connected: true, away: true, returning: false }] });
    // Nothing they send touches this round.
    const { spots } = h.seat(2).hand!, good = h.good(2);
    for (const m of [{ type: 'arrange', round: 1, spots: good }, { type: 'set', round: 1, spots: good }, { type: 'edit', round: 1 }] as ClientMessage[])
      expect(h.say(2, m)).toMatchObject({ error: null, tell: false });
    expect(h.seat(2).hand!.spots).toEqual(spots);
    h.toStandings(0, 1);
    expect(h.table.showdown!.result.players[2]!.status).toBe('sat-out'); // connected, but not out of time
    h.next(0, 1);
    expect(h.table).toMatchObject({ phase: 'arranging', round: 2 });
    expect(h.seat(2)).toMatchObject({ away: true, hand: null });

    h.say(2, { type: 'back' });
    expect(h.view(0).seats[2]).toMatchObject({ away: true, returning: true });
    h.toStandings(0, 1);
    h.next(0, 1); // nobody waits for the one returning either
    expect(h.table.round).toBe(3);
    expect(h.view(2).hand!.dealt).toHaveLength(15);
    expect(h.view(0).seats[2]).toMatchObject({ away: false, returning: false });
  });

  test('dropping again before the deal takes "I\'m back" away', () => {
    const h = new Host().start(3);
    h.say(2, { type: 'leave' });
    h.back(2);
    h.say(2, { type: 'back' });
    h.drop(2);
    expect(h.seat(2)).toMatchObject({ away: true, returning: false, heldUntil: null });
    h.back(2);
    h.toStandings(0, 1);
    h.next(0, 1);
    expect(h.seat(2)).toMatchObject({ away: true, hand: null });
  });

  test('"I\'m back" from someone who never went changes nothing', () => {
    const h = new Host().start(2);
    expect(h.say(1, { type: 'back' })).toMatchObject({ error: null, tell: false });
    expect(h.seat(1).returning).toBe(false);
  });

  test('a dropped host is replaced at once, and has the table again if back within the minute', () => {
    const h = new Host({ clock: 120 }).start(4);
    h.drop(0);
    expect(h.view(1).host).toBe(1);
    h.say(1, { type: 'leave' });
    expect(h.view(2).host).toBe(2); // not 1, who is away
    h.pass(59_000);
    h.back(0);
    expect(h.view(2).host).toBe(0);
  });

  test('once the host is away the new host stays', () => {
    const h = new Host({ clock: 120 }).start(4);
    h.drop(0);
    h.pass(60_000);
    h.back(0);
    h.say(0, { type: 'back' });
    h.toStandings(1, 2, 3);
    h.next(1, 2, 3);
    expect(h.seat(0).away).toBe(false);
    expect(h.view(0).host).toBe(1);
  });

  test('back after the minute but before the clock ends: still away, and 13 placed cards count', () => {
    const h = new Host().start(3);
    h.say(2, { type: 'arrange', round: 1, spots: h.good(2) });
    h.drop(2);
    h.pass(65_000);
    h.back(2);
    expect(h.seat(2)).toMatchObject({ away: true, connected: true });
    h.set(0); h.set(1);
    expect(h.table.showdown!.result.players[2]!.status).toBe('played');
    expect(h.seat(2).away).toBe(true);
  });

  test('going away and coming back works as often as it takes', () => {
    const h = new Host().start(3);
    for (let r = 1; r <= 4; r++) {
      h.say(2, { type: 'leave' });
      expect(h.back(2).welcome?.seat).toBe(2);
      h.say(2, { type: 'back' });
      h.toStandings(0, 1);
      h.next(0, 1);
      expect(h.seat(2)).toMatchObject({ away: false, returning: false });
      expect(h.seat(2).hand).not.toBeNull();
    }
  });

  test.each(['drop', 'leave'] as const)('everyone goes at once (%s): the match stops, and two coming back is enough', (how) => {
    const h = new Host({ rounds: 5 }).start(4);
    h.toStandings(0, 1, 2, 3);
    h.next(0, 1, 2, 3);
    const totals = h.table.seats.map((s) => s.total);
    for (const i of [0, 1, 2, 3]) how === 'drop' ? h.drop(i) : h.say(i, { type: 'leave' });
    h.pass(10 * 60_000);
    expect(h.table).toMatchObject({ phase: 'standings', deadline: null, round: 1, showdown: null }); // round 2 is called off
    expect(h.table.seats.map((s) => [s.away, s.total])).toEqual(totals.map((n) => [true, n]));
    h.back(3);
    h.say(3, { type: 'back' });
    expect(h.table.phase).toBe('standings');
    h.back(1);
    h.say(1, { type: 'back' });
    expect(h.table).toMatchObject({ phase: 'arranging', round: 2 });
    expect(h.table.seats.filter((s) => s.hand).map((s) => s.seat)).toEqual([1, 3]);
    expect([1, 3]).toContain(h.view(1).host);
  });

  test('everyone gone and nobody back: the table goes after a while', () => {
    const h = new Host().start(3);
    for (const i of [0, 1, 2]) h.drop(i);
    h.pass(EMPTY_TABLE_MS);
    expect(h.over).toBe(true);
  });

  test('everyone drops for a moment between rounds: whoever is back first plays on', () => {
    const h = new Host().start(2);
    h.toStandings(0, 1);
    h.pass(40_000);
    h.drop(0); h.drop(1);
    h.pass(10_000);
    expect(h.table).toMatchObject({ phase: 'standings', deadline: null });
    h.back(1);
    expect(h.table).toMatchObject({ phase: 'arranging', round: 2 });
    expect(h.seat(0).hand).not.toBeNull(); // still held
  });
});

describe('the end', () => {
  test('play again brings the same people back at zero', () => {
    const h = new Host({ rounds: 5 }).start(3);
    for (let r = 1; r <= 5; r++) { h.toStandings(0, 1, 2); h.next(0, 1, 2); }
    expect(h.table.phase).toBe('finished');
    expect(h.table.showdown).not.toBeNull();
    expect(h.join().error).toBe('started');
    h.say(2, { type: 'leave' });
    expect(h.say(1, { type: 'start' }).error).toBe('not-allowed');
    h.say(0, { type: 'start' });
    expect(h.table).toMatchObject({ phase: 'waiting', round: 0, showdown: null });
    expect(h.table.seats.map((s) => [s.seat, s.total])).toEqual([[0, 0], [1, 0]]);
    expect(h.join().welcome?.seat).toBe(2);
  });

  test('someone away can say they are back after the match, and join the next', () => {
    const h = new Host({ rounds: 5 }).start(3);
    h.say(1, { type: 'leave' });
    h.back(1);
    for (let r = 1; r <= 5; r++) { h.toStandings(0, 2); h.next(0, 2); }
    expect(h.table.phase).toBe('finished');
    h.say(1, { type: 'back' });
    expect(h.view(0).seats[1]).toMatchObject({ away: false, connected: true });
    h.say(0, { type: 'start' });
    expect(h.table.seats).toHaveLength(3);
  });

  test('idle tables go', () => {
    const h = new Host();
    h.join();
    h.pass(QUIET_TABLE_MS - 1);
    expect(h.over).toBe(false);
    h.pass(1);
    expect(h.over).toBe(true);

    const empty = new Host();
    empty.pass(EMPTY_TABLE_MS);
    expect(empty.over).toBe(true);
  });

  test('ordinary play hardly moves the wake time', () => {
    const h = new Host().start(2);
    const at = wakeAt(h.table);
    h.pass(5_000);
    h.say(0, { type: 'arrange', round: 1, spots: h.good(0) });
    expect(wakeAt(h.table)).toBe(at);
  });
});

describe('play again with someone away', () => {
  /** 1 is away but looking on, 2 is away and gone. */
  const again = () => {
    const h = new Host({ rounds: 5 }).start(4);
    for (let r = 1; r < 5; r++) { h.toStandings(0, 1, 2, 3); h.next(0, 1, 2, 3); }
    h.say(1, { type: 'leave' }); h.say(2, { type: 'leave' });
    h.back(1);
    h.toStandings(0, 3);
    h.next(0, 3);
    h.say(0, { type: 'start' });
    return h;
  };

  test('they keep the seat, still away, and nobody waits for them', () => {
    const h = again();
    expect(h.table.seats.map((s) => [s.seat, s.away])).toEqual([[0, false], [1, true], [3, false]]);
    h.say(3, { type: 'ready', ready: true });
    expect(h.say(0, { type: 'start' }).error).toBeNull();
    expect(h.table.seats.filter((s) => s.hand).map((s) => s.seat)).toEqual([0, 3]);
    h.say(1, { type: 'back' });
    h.toStandings(0, 3);
    h.next(0, 3);
    expect(h.seat(1).hand).not.toBeNull();
  });

  test('back in the waiting room, they play from the start and are waited for', () => {
    const h = again();
    h.say(1, { type: 'back' });
    h.say(3, { type: 'ready', ready: true });
    expect(h.say(0, { type: 'start' }).error).toBe('not-allowed');
    h.say(1, { type: 'ready', ready: true });
    expect(h.say(0, { type: 'start' }).error).toBeNull();
    expect(h.table.seats.filter((s) => s.hand)).toHaveLength(3);
  });

  test('dropping while away frees the seat', () => {
    const h = again();
    h.drop(1);
    expect(h.table.seats.map((s) => s.seat)).toEqual([0, 3]);
  });

  test('they do not count towards the two it takes', () => {
    const h = again();
    h.say(3, { type: 'leave' });
    expect(h.say(0, { type: 'start' }).error).toBe('not-allowed');
  });
});

describe('dropping and coming back at every stage', () => {
  const stages: [Phase, (h: Host) => void][] = [
    ['waiting', (h) => { h.join('P0'); h.join('P1'); h.join('P2'); }],
    ['arranging', (h) => { h.start(3); }],
    ['arranging', (h) => { h.start(3); h.set(1); }],
    ['showdown', (h) => { h.start(3); h.set(0); h.set(1); h.set(2); }],
    ['standings', (h) => { h.start(3); h.toStandings(0, 1, 2); }],
    ['finished', (h) => { h.start(3); for (let r = 1; r <= 10; r++) { h.toStandings(0, 1, 2); h.next(0, 1, 2); } }],
  ];
  for (const [phase, setUp] of stages)
    for (const seat of [0, 1])
      test(`${phase}, ${seat ? 'a guest' : 'the host'}`, () => {
        const h = new Host();
        setUp(h);
        expect(h.table.phase).toBe(phase);
        const before = h.view(seat);
        h.drop(seat);
        expect(h.view(1 - seat).seats[seat]!.connected).toBe(false);
        h.pass(5_000);
        expect(h.back(seat).welcome?.seat).toBe(seat);
        expect(h.view(seat)).toEqual(before);

        // And again, for longer than the seat is held.
        h.drop(seat);
        h.pass(61_000);
        if (phase === 'waiting') return expect(h.table.seats).toHaveLength(2);
        expect(h.back(seat).welcome?.seat).toBe(seat);
        expect(h.view(seat).seats[seat]).toMatchObject({ connected: true, away: true, total: h.seat(seat).total });
      });
});

describe('hostile messages', () => {
  test('nonsense is refused and changes nothing', async () => {
    const { readMessage } = await import('../src/index.ts');
    const deep = '['.repeat(1900);
    for (const text of ['', 'x', 'null', '[]', '{}', '1', deep, 'a'.repeat(5000), new ArrayBuffer(8), undefined, '{"type":"__proto__"}', '{"type":"constructor"}',
      '{"type":"arrange","round":1}', '{"type":"arrange","round":1,"spots":[]}', '{"type":"set","round":"1","spots":null}', '{"type":"set","round":1.5}',
      '{"type":"settings","settings":{"rounds":1,"clock":90,"seats":4,"bonuses":true}}', '{"type":"choose","seat":-1,"choice":"play-on"}',
      '{"type":"ready","ready":"yes"}', '{"type":"next","round":1,"phase":"waiting"}'])
      expect(readMessage(text), String(text).slice(0, 60)).toBeNull();

    const h = new Host().start(3);
    const stored = h.stored;
    expect(h.run({ type: 'message', seat: 0, message: null }).error).toBe('bad-message');
    expect(h.stored).toBe(stored);
  });

  test("other people's cards, twice the same card, and acting for others", () => {
    const h = new Host().start(3);
    const mine = h.seat(0).hand!.dealt.slice(0, 13), theirs = h.seat(1).hand!.dealt.slice(0, 13), stored = h.stored;
    const tries: ClientMessage[] = [
      { type: 'arrange', round: 1, spots: [theirs[0]!, ...emptySpots().slice(1)] },
      { type: 'set', round: 1, spots: [...theirs] },
      { type: 'set', round: 1, spots: mine.map(() => mine[0]!) },
      { type: 'start' },
      { type: 'settings', settings: h.table.settings },
      { type: 'hello', version: 1, token: h.tokens[1]!, name: 'X', face: 'teo' },
    ];
    for (const m of tries) expect(h.say(0, m).error, JSON.stringify(m)).not.toBeNull();
    for (const m of [{ type: 'set', round: 9, spots: mine }, { type: 'next', round: 1 }, { type: 'ready', ready: true }] as ClientMessage[])
      expect(h.say(0, m)).toMatchObject({ error: null, tell: false });
    expect(h.stored).toBe(stored);
  });

  test('before hello nothing else works, and hello is checked', () => {
    const h = new Host();
    const from = (message: ClientMessage) => h.run({ type: 'message', seat: null, message });
    expect(from({ type: 'start' }).error).toBe('bad-message');
    expect(from({ type: 'hello', version: 0, token: null, name: 'A', face: 'teo' }).error).toBe('old-version');
    expect(from({ type: 'hello', version: 1, token: null, name: '', face: 'teo' }).error).toBe('bad-message');
    expect(from({ type: 'hello', version: 1, token: null, name: 'A', face: 'x' as 'teo' }).error).toBe('bad-message');
    expect(from({ type: 'hello', version: 1, token: 'made-up', name: 'A', face: 'teo' }).welcome?.token).not.toBe('made-up');
  });

  test('names are cleaned', async () => {
    const { cleanName } = await import('../src/index.ts');
    expect(cleanName('  Zé \n\t Carlos\u202e\u200b ')).toBe('Zé Carlos');
    expect(cleanName('🂡'.repeat(20))).toBe('🂡'.repeat(12));
    expect(cleanName('\u200b\u0000')).toBe('');
    expect(cleanName({})).toBe('');
  });
});
