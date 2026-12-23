import type { ClientMessage, Phase } from '@scoop/protocol';
import { emptySpots } from '@scoop/rules';
import { describe, expect, test } from 'vitest';
import { EMPTY_TABLE_MS, GRACE_MS, QUIET_TABLE_MS, wakeAt } from '../src/index.ts';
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
  test('deals 13 different cards each', () => {
    const h = new Host().start(4);
    expect(new Set(cardsOf(h.table)).size).toBe(52);
    expect(h.view(2).hand!.dealt).toEqual(h.seat(2).hand!.dealt);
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

  test('setting needs all 13 cards', () => {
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
    h.pass(30_000);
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
    const h = new Host().start(2);
    h.drop(1);
    h.set(0);
    expect(h.table.phase).toBe('arranging');
    h.pass(60_000);
    expect(h.table.phase).toBe('showdown');
    expect(h.table.showdown!.result.players.map((p) => [p.status, p.points])).toEqual([['played', 0], ['sat-out', 0]]);
  });

  test('all 13 placed counts, even when they are away', () => {
    const h = new Host().start(2);
    h.say(1, { type: 'arrange', round: 1, spots: h.good(1) });
    h.drop(1);
    h.pass(CLOCK + GRACE_MS);
    expect(h.table.showdown!.result.players[1]!.status).toBe('played');
    expect(h.seat(1).missed).toBe(0);
  });

  test('gone after two missed rounds in a row, and the next round waits for the host', () => {
    const h = new Host().start(3);
    h.drop(2);
    h.pass(60_000);
    h.toStandings(0, 1);
    expect(h.view(0).seats[2]!.gone).toBe(false);
    h.next(0, 1);
    h.toStandings(0, 1);
    expect(h.view(0).seats[2]!.gone).toBe(true);
    h.next(0, 1);
    expect(h.table.phase).toBe('standings');
    expect(h.say(1, { type: 'choose', seat: 2, choice: 'play-on' }).error).toBe('not-allowed');
    h.say(0, { type: 'choose', seat: 2, choice: 'play-on' });
    expect(h.table).toMatchObject({ phase: 'arranging', round: 3 });
    expect(h.view(0).seats[2]).toMatchObject({ gone: false, out: true, connected: false });
    expect(h.back(2).error).toBe('started');
    h.toStandings(0, 1);
    expect(h.table.showdown!.seats).toEqual([0, 1]);
  });

  test('coming back before the host chooses settles it', () => {
    const h = new Host().start(3);
    h.say(2, { type: 'leave' });
    expect(h.view(0).seats[2]!.gone).toBe(true);
    h.back(2);
    expect(h.view(0).seats[2]).toMatchObject({ gone: false, connected: true });
    expect(h.say(0, { type: 'choose', seat: 2, choice: 'computer' }).error).toBe('not-allowed');
  });

  test('a host who never chooses cannot stall the table', () => {
    const h = new Host().start(3);
    h.toStandings(0, 1, 2);
    h.pass(29_000);
    h.say(2, { type: 'leave' });
    h.pass(29_000);
    expect(h.table.phase).toBe('standings');
    h.pass(1_000);
    expect(h.table.phase).toBe('arranging');
    expect(h.view(0).seats[2]!.out).toBe(true);
  });

  test('the computer takes the seat, mid-round too, and plays to the end', () => {
    const h = new Host({ rounds: 5 }).start(3);
    h.say(1, { type: 'leave' });
    h.say(0, { type: 'choose', seat: 1, choice: 'computer' });
    expect(h.view(0).seats[1]).toMatchObject({ bot: true, set: true, placed: 13, gone: false });
    for (let r = 1; r <= 5; r++) {
      h.toStandings(0, 2);
      expect(h.table.showdown!.result.players[1]!.status).toBe('played');
      h.next(0, 2);
    }
    expect(h.table.phase).toBe('finished');
    expect(h.back(1).error).toBe('started');
  });

  test('ending the match makes the standings final', () => {
    const h = new Host().start(3);
    h.toStandings(0, 1, 2);
    const totals = h.table.seats.map((s) => s.total);
    h.say(1, { type: 'leave' });
    h.say(0, { type: 'choose', seat: 1, choice: 'end-match' });
    expect(h.table.phase).toBe('finished');
    expect(h.table.seats.map((s) => s.total)).toEqual(totals);
  });

  test('with one player left there is no match', () => {
    const h = new Host().start(2);
    h.set(0);
    h.say(1, { type: 'leave' });
    expect(h.table.phase).toBe('showdown');
    h.next(0);
    h.say(0, { type: 'choose', seat: 1, choice: 'play-on' });
    expect(h.table.phase).toBe('finished');
  });

  test('when the host drops the next seat acts, and it goes back if they return in time', () => {
    const h = new Host().start(4);
    h.drop(0);
    expect(h.view(1).host).toBe(1);
    h.drop(1);
    expect(h.view(2).host).toBe(2);
    h.back(0);
    expect(h.view(2).host).toBe(0);
    h.drop(0);
    h.pass(60_000);
    h.back(0);
    expect(h.view(0).host).toBe(2);
  });

  test('a table with nobody there stops dealing, and goes on when someone is back', () => {
    const h = new Host().start(2);
    h.drop(0); h.drop(1);
    h.pass(10 * 60_000);
    expect(h.table).toMatchObject({ phase: 'standings', round: 1, deadline: null });
    h.back(1);
    expect(h.table.deadline).toBe(h.now + 30_000);
    h.next(1);
    expect(h.table.round).toBe(2);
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

describe('dropping and coming back at every stage', () => {
  const stages: [Phase, (h: Host) => void][] = [
    ['waiting', (h) => { h.join('P0'); h.join('P1'); h.join('P2'); }],
    ['arranging', (h) => { h.start(3); }],
    ['arranging', (h) => { h.start(3); h.set(1); }],
    ['showdown', (h) => { h.start(3); h.set(0); h.set(1); h.set(2); }],
    ['standings', (h) => { h.start(3); h.toStandings(0, 1, 2); }],
    ['finished', (h) => { h.start(3); h.say(2, { type: 'leave' }); h.say(0, { type: 'choose', seat: 2, choice: 'end-match' }); }],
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
      });
});

describe('hostile messages', () => {
  test('nonsense is refused and changes nothing', async () => {
    const { readMessage } = await import('../src/index.ts');
    const deep = '['.repeat(1900);
    for (const text of ['', 'x', 'null', '[]', '{}', '1', deep, 'a'.repeat(5000), new ArrayBuffer(8), undefined, '{"type":"__proto__"}', '{"type":"constructor"}',
      '{"type":"arrange","round":1}', '{"type":"arrange","round":1,"spots":[]}', '{"type":"set","round":"1","spots":null}', '{"type":"set","round":1.5}',
      '{"type":"settings","settings":{"rounds":1,"clock":90,"seats":4,"bonuses":true}}', '{"type":"choose","seat":-1,"choice":"play-on"}',
      '{"type":"choose","seat":1,"choice":"kick"}', '{"type":"ready","ready":"yes"}', '{"type":"next","round":1,"phase":"waiting"}'])
      expect(readMessage(text), String(text).slice(0, 60)).toBeNull();

    const h = new Host().start(3);
    const stored = h.stored;
    expect(h.run({ type: 'message', seat: 0, message: null }).error).toBe('bad-message');
    expect(h.stored).toBe(stored);
  });

  test("other people's cards, twice the same card, and acting for others", () => {
    const h = new Host().start(3);
    const mine = h.seat(0).hand!.dealt, theirs = h.seat(1).hand!.dealt, stored = h.stored;
    const tries: ClientMessage[] = [
      { type: 'arrange', round: 1, spots: [theirs[0]!, ...emptySpots().slice(1)] },
      { type: 'set', round: 1, spots: [...theirs] },
      { type: 'set', round: 1, spots: mine.map(() => mine[0]!) },
      { type: 'start' },
      { type: 'settings', settings: h.table.settings },
      { type: 'choose', seat: 1, choice: 'computer' },
      { type: 'choose', seat: 9, choice: 'computer' },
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
