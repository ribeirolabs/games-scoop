import { DEFAULT_SETTINGS, earnsFantasy, emptySpots, isLegalTurn, OPEN_WITH_FRIENDS, placedCount, settle, type Entry } from '@scoop/rules';
import { parseCards, type Card } from 'poker-hands';
import { describe, expect, test } from 'vitest';
import { GRACE_MS, readMessage, readSettings, restoreTable, type Table } from '../src/index.ts';
import { Host, placeTurn, setTurn } from './harness.ts';

const open = (more: object = {}, seed = 1) => new Host({ open: true, turn: 30, ...more }, seed);
const TURN = 30_000;
/** Whose turn it is, until the round is over. */
function playOut(h: Host): number[] {
  const order: number[] = [];
  while (h.table.phase === 'arranging') {
    const { turn } = h.table;
    if (turn == null) for (const s of h.table.seats) { if (s.hand && !s.hand.set && h.table.phase === 'arranging') setTurn(h, s.seat); }
    else { order.push(turn); expect(setTurn(h, turn).error).toBeNull(); }
  }
  return order;
}
/** Changes the stored table, for hands that hardly ever come. */
function edit(h: Host, how: (t: Table) => void): void {
  const t = h.table;
  how(t);
  h.stored = JSON.stringify(t);
}
/** These 13 as someone's board, from the first card dealt on. */
function give(h: Host, seat: number, board: string): void {
  edit(h, (t) => {
    const cards = parseCards(board), { hand } = t.seats.find((s) => s.seat === seat)!, o = hand!.open!;
    o.before = cards; o.turn = 5; hand!.set = true; hand!.spots = [...cards]; hand!.dealt = cards;
  });
}

describe('open face', () => {
  test.each([[2, 5], [3, 5], [4, 9]])('%i players take %i turns each, left of the dealer first, and the dealer moves', (players, turns) => {
    const h = open({ rounds: 5 }).start(players), round = (dealer: number) => Array.from({ length: players }, (_, i) => (dealer + 1 + i) % players);
    for (let n = 0; n < 3; n++) {
      const dealer = n % players;
      edit(h, (t) => { for (const s of t.seats) if (s.hand!.open!.fantasy) throw new Error('pick another seed'); });
      expect(h.table.dealer).toBe(dealer);
      expect(playOut(h)).toEqual(Array.from({ length: turns }, () => round(dealer)).flat());
      expect(h.table.phase).toBe('showdown');
      expect(h.table.showdown!.rows.every((rows) => rows!.flat().length === 13)).toBe(true);
      edit(h, (t) => { for (const s of t.seats) s.fantasy = false; });
      h.next(...h.online);
      h.next(...h.online);
    }
  });

  test('a turn: only its owner has the cards, and the others see them once they are set, without the discard', () => {
    const h = open().start(3);
    expect(h.table.turn).toBe(1);
    expect(h.view(1).hand!.dealt).toHaveLength(5);
    expect([h.view(0).hand!.dealt, h.view(2).hand!.dealt]).toEqual([[], []]);
    const spots = placeTurn(h, 1, [8, 9, 10, 3, 0]);
    h.say(1, { type: 'arrange', round: 1, spots, turn: 0 });
    expect(h.view(0).seats[1]).toMatchObject({ placed: 0, board: emptySpots() });
    expect(h.view(1).hand!.spots).toEqual(spots);
    setTurn(h, 1, spots);
    expect(h.view(0).seats[1]).toMatchObject({ placed: 5, board: spots, set: false });
    expect(h.table.turn).toBe(2);
    setTurn(h, 2); setTurn(h, 0);
    const { hand } = h.view(1), out = hand!.dealt.at(-1)!;
    expect(hand).toMatchObject({ dealt: { length: 8 }, open: { turn: 1, turns: 5, place: 2, fixed: { length: 5 } } });
    setTurn(h, 1);
    for (const i of [0, 1, 2]) expect(JSON.stringify(h.view(i))).not.toContain(out);
  });

  test('refuses moved cards, too few, too many and cards to come. Out of turn or late is quietly nothing', () => {
    const h = open().start(2), round = 1, first = placeTurn(h, 1);
    expect(setTurn(h, 1, first.map((c, i) => (i < 2 ? c : null))).error).toBe('bad-message');
    setTurn(h, 1, first);
    const was = h.stored;
    expect(h.say(1, { type: 'set', round, spots: first, turn: 1 }).error).toBeNull(); // not their turn
    expect(h.say(1, { type: 'arrange', round, spots: first, turn: 0 }).error).toBeNull(); // sent before the turn was over
    expect(h.say(1, { type: 'edit', round }).error).toBeNull(); // a turn is not taken back
    expect(h.stored).toBe(was);
    setTurn(h, 0);
    const next = placeTurn(h, 1), o = h.seat(1).hand!.open!, i = first.findIndex(Boolean);
    expect(setTurn(h, 1, next.with(i, null)).error).toBe('bad-message');
    expect(setTurn(h, 1, next.with(12, o.cards[7]!)).error).toBe('bad-message'); // all three
    expect(setTurn(h, 1, first.with(11, o.cards[8]!).with(12, o.cards[5]!)).error).toBe('bad-message');
    expect(setTurn(h, 1, next).error).toBeNull();
  });

  test('a clock that runs out finishes the turn, keeps what was placed, and goes on', () => {
    const h = open().start(2), [a, b] = h.view(1).hand!.dealt;
    h.say(1, { type: 'arrange', round: 1, spots: emptySpots().with(0, b!), turn: 0 });
    h.pass(TURN + GRACE_MS - 1);
    expect(h.table.turn).toBe(1);
    h.pass(1);
    const board = h.view(0).seats[1]!.board!;
    expect([placedCount(board), board[0], board[8]]).toEqual([5, b, a]);
    expect(h.table.turn).toBe(0);
    expect(h.view(0).deadline).toBe(h.now + TURN);
    h.pass(10 * (TURN + GRACE_MS));
    expect(h.table.phase).not.toBe('arranging');
    expect(h.table.seats.every((s) => s.away === false)).toBe(true);
  });

  test('a lost player’s turns run out, and once away they are passed by and sit the round out', () => {
    const h = open().start(3);
    h.drop(1);
    h.pass(TURN + GRACE_MS);
    expect([h.table.turn, placedCount(h.view(0).seats[1]!.board!)]).toEqual([2, 5]);
    setTurn(h, 2); setTurn(h, 0);
    expect(h.table.turn).toBe(1);
    h.pass(TURN); // the held minute ends in the middle of their turn
    expect(h.seat(1).away).toBe(true);
    expect(h.table.turn).toBe(2);
    expect(playOut(h)).not.toContain(1);
    const { result, seats } = h.table.showdown!;
    expect(result.players[seats.indexOf(1)]).toMatchObject({ status: 'sat-out', points: 0 });
    h.next(0, 2); h.next(0, 2);
    expect(h.table.seats.map((s) => !!s.hand)).toEqual([true, false, true]);
    expect(h.table.dealer).toBe(2); // past the one who is away
  });

  test('leaving in your own turn hands it on, and the last one left stops the match', () => {
    const h = open().start(3);
    h.say(1, { type: 'leave' });
    expect(h.table.turn).toBe(2);
    h.say(2, { type: 'leave' });
    expect(h.table).toMatchObject({ phase: 'standings', deadline: null, turn: null });
    h.back(1);
    h.say(1, { type: 'back' });
    expect(h.table).toMatchObject({ phase: 'arranging', round: 1 });
    expect(h.table.turn).not.toBeNull();
  });

  test('four play one card at a time, and three of the four seats play Pineapple with all five down first', () => {
    const h = open().start(4);
    expect(h.view(1).hand!.open).toMatchObject({ turns: 9, place: 5 });
    for (let i = 0; i < 4; i++) setTurn(h, h.table.turn!);
    expect(h.view(1).hand!.open).toMatchObject({ turn: 1, place: 1 });
    expect(h.view(1).hand!.dealt).toHaveLength(6);
    h.say(3, { type: 'leave' });
    playOut(h);
    h.next(0, 1, 2); h.next(0, 1, 2);
    expect(h.seat(0).hand!.open!.form).toBe('tight');
    expect(h.view(1).hand!.open).toMatchObject({ least: 5, place: 5, turns: 5 });
  });
});

describe('the first five', () => {
  test('three may do. The others are gone for good, unseen, and an extra turn makes up for them', () => {
    const h = open().start(2), five = h.view(1).hand!.dealt, three = emptySpots().with(0, five[0]!).with(3, five[1]!).with(8, five[2]!);
    expect(h.view(1).hand!.open).toMatchObject({ turn: 0, turns: null, least: 3, place: 5 });
    expect(setTurn(h, 1, three.with(8, null)).error).toBe('bad-message');
    expect(setTurn(h, 1, three).error).toBeNull();
    expect(h.view(1).hand).toMatchObject({ dealt: five.slice(0, 3), open: { turn: 1, turns: 6, least: 2, place: 2 } });
    for (const i of [0, 1]) for (const c of five.slice(3)) expect(JSON.stringify(h.view(i))).not.toContain(c);
    setTurn(h, 0);
    const now = h.view(1).hand!.dealt.slice(3), two = three.with(9, now[0]!).with(10, now[1]!);
    expect(setTurn(h, 1, two.with(11, five[3]!)).error).toBe('bad-message'); // gone is gone
    expect(setTurn(h, 1, two.with(11, now[2]!)).error).toBe('bad-message'); // never all three
    expect(setTurn(h, 1, two).error).toBeNull();
    // The other one had all five down, and is done a turn earlier.
    expect([h.view(0).hand!.open!.turns, h.view(1).hand!.open!.turns]).toEqual([5, 6]);
    expect(playOut(h)).toEqual([0, 1, 0, 1, 0, 1, 0, 1]);
    expect(h.table.showdown!.rows.map((r) => r!.flat().length)).toEqual([13, 13]);
  });
  test('three and four players need all five', () => {
    for (const players of [3, 4]) {
      const h = open().start(players);
      expect(h.view(1).hand!.open).toMatchObject({ least: 5, place: 5 });
      expect(setTurn(h, 1, placeTurn(h, 1, undefined, 4)).error).toBe('bad-message');
    }
  });
});

describe('giving up', () => {
  test('a foul at once, in your turn or not, for good, and the others go on', () => {
    const h = open().start(3), give = (seat: number) => h.say(seat, { type: 'give-up', round: 1 });
    give(1); // in their turn
    expect(h.table.turn).toBe(2);
    expect(h.view(0).seats[1]).toMatchObject({ gaveUp: true, set: true });
    const five = h.view(2).hand!.dealt;
    setTurn(h, 2, emptySpots().map((_, i) => five[i] ?? null));
    give(2); // not in their turn
    expect(h.view(2).hand!.dealt).toHaveLength(5);
    expect(h.table.turn).toBe(0);
    const was = h.stored;
    give(1);
    h.say(1, { type: 'edit', round: 1 });
    expect(h.stored).toBe(was);
    expect(playOut(h)).toEqual([0, 0, 0, 0, 0]);
    const { rows, result } = h.table.showdown!;
    expect(rows.map(Boolean)).toEqual([true, false, false]);
    expect(result.players.slice(1)).toMatchObject([{ status: 'foul' }, { status: 'foul' }]);
    expect(result.pairs[1]![2]).toMatchObject({ foul: 0, total: 0 });
  });
  test('leaving afterwards does not undo it, and a round everyone gave up is over', () => {
    const h = open().start(3);
    h.say(1, { type: 'give-up', round: 1 });
    h.say(1, { type: 'leave' });
    playOut(h);
    expect(h.table.showdown!.result.players[1]).toMatchObject({ status: 'foul' });
    const two = open().start(2);
    for (const i of [0, 1]) two.say(i, { type: 'give-up', round: 1 });
    expect(two.table.phase).toBe('showdown');
    expect(two.table.showdown!.result.players.map((p) => p.points)).toEqual([0, 0]);
  });
  test('means nothing in the closed game', () => {
    const h = new Host().start(2), was = h.stored;
    expect(h.say(0, { type: 'give-up', round: 1 }).error).toBeNull();
    expect(h.stored).toBe(was);
  });
});

describe('Fantasyland', () => {
  const QUEENS = 'Qc Qs 2c 5h 5d 8c 9d 9h Ks Kh Kd 4s 4d', PLAIN = '3c 4c 6c Jh Jd 7s 8s 9s Ac Ad 7d 8d 9c';
  /** Seat 0 of two goes to Fantasyland for round 2. */
  function there() {
    const h = open({ rounds: 5 }).start(2);
    give(h, 0, QUEENS); give(h, 1, PLAIN);
    edit(h, (t) => { t.turn = null; t.deadline = h.now; });
    h.pass(GRACE_MS);
    expect(h.table.phase).toBe('showdown');
    expect(h.table.showdown!.fantasy).toEqual([0]);
    h.next(0, 1); h.next(0, 1);
    return h;
  }
  test('14 cards at once, next to the others’ turns, and nobody sees any of it', () => {
    const h = there();
    expect(h.table.round).toBe(2);
    expect(h.view(0).hand).toMatchObject({ dealt: { length: 14 }, open: { turn: 0, turns: 1, place: 13, fixed: [] } });
    expect(h.view(1).seats[0]).toMatchObject({ fantasy: true, board: emptySpots() });
    expect(h.table.turn).toBe(1);
    const spots = [...h.view(0).hand!.dealt.slice(0, 13)] as Card[];
    h.say(0, { type: 'arrange', round: 2, spots: spots.map((c, i) => (i < 4 ? c : null)), turn: 0 });
    expect(h.view(1).seats[0]).toMatchObject({ placed: 4, set: false, board: emptySpots() });
    setTurn(h, 0, spots);
    expect(h.view(1).seats[0]).toMatchObject({ set: true, board: emptySpots() });
    h.say(0, { type: 'edit', round: 2 }); // the only turn that can be taken back
    expect(h.seat(0).hand!.set).toBe(false);
    while (h.table.turn === 1) setTurn(h, 1);
    // Only Fantasyland is left, with three turns' time.
    expect(h.table).toMatchObject({ phase: 'arranging', turn: null, deadline: h.now + 3 * TURN });
    h.pass(3 * TURN + GRACE_MS);
    expect(h.table.phase).toBe('showdown');
    expect(h.table.showdown!.rows[0]!.flat()).toEqual(spots);
  });
  test('stays or ends by its own rules, and is over with the match', () => {
    const h = there();
    give(h, 0, QUEENS); give(h, 1, PLAIN);
    edit(h, (t) => { t.turn = null; t.deadline = h.now; });
    h.pass(GRACE_MS);
    expect(h.table.showdown!.fantasy).toEqual([]); // queens get you in, and do not keep you there
    h.next(0, 1); h.next(0, 1);
    edit(h, (t) => { t.round = 5; });
    give(h, 0, QUEENS); give(h, 1, PLAIN);
    edit(h, (t) => { t.turn = null; t.deadline = h.now; });
    h.pass(GRACE_MS);
    expect(h.table.showdown!.fantasy).toEqual([]);
  });
});

describe('until Igor says yes', () => {
  const settings = { ...DEFAULT_SETTINGS, open: true };
  test('no table can be set to open face', () => {
    expect(OPEN_WITH_FRIENDS).toBe(false); // turning it on is a decision: change this with it
    expect(readSettings(settings)).toBeNull();
    expect(readMessage(JSON.stringify({ type: 'settings', settings }))).toBeNull();
    expect(readSettings(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });
});

describe('older games', () => {
  test('one that does not know open face cannot sit down there, and keeps the host from switching to it', () => {
    const hello = (h: Host) => h.run({ type: 'message', seat: null, message: { type: 'hello', version: 1, token: null, name: 'Old', face: 'teo' } });
    expect(hello(open()).error).toBe('old-version');
    const h = new Host();
    h.join();
    expect(hello(h).error).toBeNull();
    expect(h.say(0, { type: 'settings', settings: { ...DEFAULT_SETTINGS, open: true } }).error).toBe('not-allowed');
    h.say(1, { type: 'leave' });
    expect(h.say(0, { type: 'settings', settings: { ...DEFAULT_SETTINGS, open: true } }).error).toBeNull();
  });
  test('settings without it mean the closed game, and a stored table goes on', () => {
    const { open: _, turn: __, ...older } = DEFAULT_SETTINGS;
    expect(readSettings(older)).toEqual(DEFAULT_SETTINGS);
    for (const turn of [0, 14, 31, 95, '30', null]) expect(readSettings({ ...older, open: true, turn }, true)).toBeNull();
    expect(readSettings({ ...older, open: 'yes' }, true)).toBeNull();
    const h = new Host().start(2), t = JSON.parse(h.stored) as Table;
    Object.assign(t, { settings: older });
    expect(restoreTable(t)!.settings).toEqual(DEFAULT_SETTINGS);
  });
});

describe('random matches', () => {
  test.each(Array.from({ length: 60 }, (_, i) => i))('match %i', (seed) => {
    const players = 2 + (seed % 3), h = open({ rounds: 5, turn: 15 }, seed).start(players), chance = (n: number) => h.random(100) < n;
    let settled = 0;
    for (let i = 0; h.table.phase !== 'finished' && !h.over; i++) {
      expect(i).toBeLessThan(8000);
      const t = h.table, s = t.seats[h.random(t.seats.length)]!, me = s.seat, boards = t.seats.map((p) => p.hand?.open?.before);
      if (!h.online.has(me)) { if (chance(15)) h.back(me); }
      else if (s.away && !s.returning && chance(50)) h.say(me, { type: 'back' });
      else if (t.phase === 'standings' && t.deadline === null && chance(2)) h.say(me, { type: 'end' });
      else if (chance(2)) h.drop(me);
      else if (chance(1) && chance(40)) h.say(me, { type: 'leave' });
      else if (t.phase !== 'arranging') h.next(me);
      else if (s.hand && !s.hand.set && chance(1)) h.say(me, { type: 'give-up', round: t.round });
      else if (s.hand && !s.hand.set && (t.turn === me || s.hand.open!.fantasy)) {
        // Sometimes queens and aces on top, so that Fantasyland comes up.
        const { fixed, place, least } = h.view(me).hand!.open!, high = s.hand.dealt.filter((c) => !fixed.includes(c)).sort((a, b) => 'AKQ'.includes(b[0]!) ? 1 : 'AKQ'.includes(a[0]!) ? -1 : 0);
        const spots = [...s.hand.open!.before], n = least + h.random(place - least + 1), free = spots.flatMap((c, k) => (c ? [] : [k]));
        if (chance(50)) free.reverse();
        for (const c of high.slice(0, n)) spots[free.shift()!] = c;
        if (chance(80)) expect(setTurn(h, me, spots).error).toBeNull();
        else h.say(me, { type: 'arrange', round: t.round, spots: spots.map((c, k) => (s.hand!.open!.before[k] ? c : chance(50) ? null : c)), turn: h.view(me).hand!.open!.turn });
      }
      h.pass(h.random(5_000));
      const now = h.table;
      if (now.phase === 'arranging') {
        if (now.round === t.round && t.phase === 'arranging' && now.dealer === t.dealer) boards.forEach((was, k) => {
          const is = now.seats[k]!.hand?.open?.before;
          if (was && is && !was.every((c, spot) => c === null || is[spot] === c)) throw new Error('a placed card moved');
        });
        const all = now.seats.flatMap((p) => p.hand?.open?.cards ?? []);
        expect(new Set(all).size).toBe(all.length);
        for (const p of now.seats) if (p.hand) expect(isLegalTurn(p.hand.spots, p.hand.open!.before, { now: p.hand.dealt.filter((c) => !p.hand!.open!.before.includes(c)), place: 13, least: 0 })).toBe(true);
        expect(now.turn === null || now.seats.find((p) => p.seat === now.turn)!.away === false).toBe(true);
        expect(now.deadline).toBeGreaterThan(h.now - GRACE_MS);
      }
      const { showdown: end } = now;
      if (end && now.round > settled) {
        settled = now.round;
        const entries = end.rows.map((rows, k): Entry => (rows ? { status: 'played', rows } : { status: end.result.players[k]!.status === 'foul' ? 'gave-up' : 'sat-out' }));
        expect(end.result).toEqual(settle(entries));
        expect(end.result.players.some((p) => p.status === 'out-of-time')).toBe(false);
        if (now.round < 5) for (const [k, rows] of end.rows.entries()) if (rows && earnsFantasy(rows, true) && earnsFantasy(rows, false)) expect(end.fantasy).toContain(end.seats[k]);
      }
      expect(now.seats.reduce((sum, p) => sum + p.total, 0)).toBe(0);
    }
  });
});
