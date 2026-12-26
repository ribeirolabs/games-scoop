import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { marksFor } from '@scoop/rules';
import type { Game } from '../src/solo/run.ts';
import { marksOf } from '../src/solo/sleeve.ts';
import { LIVE_RUN, playOut } from './live-run.ts';
import { Device, fakeServer } from './devices.ts';

const GAME: Game = { mode: 'one', cards: 15 };
let net: ReturnType<typeof fakeServer>, a: Device, b: Device;
beforeEach(async () => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 24) });
  net = fakeServer();
  a = await new Device(net.server).open();
  b = await new Device(net.server).open();
});
afterEach(() => vi.useRealTimers());

const later = (ms = 1_000) => vi.setSystemTime(Date.now() + ms);
/** Plays hands of the open run, or of a new one. */
const play = (d: Device, hands = 1, game = GAME) => d.on((g) => {
  for (let i = 0; i < hands; i++) {
    later();
    if (g.readRun(game)?.done.length === 10) { g.endRun(game); g.clearRun(game); }
    g.openRun(game);
    if (!g.readRun(game)!.deal) g.nextHand(game);
    const { id, dealt } = g.readRun(game)!.deal!;
    g.setHand(game, id, [dealt.slice(0, 13)]);
  }
});
const getCode = (d: Device) => d.on(async (g) => { await g.createCode(); return g.syncState().code!; });
const use = (d: Device, code: string) => d.on(async (g) => g.join(await g.findPlayer(code)));
/** Until nobody has anything new. */
const settle = async (...all: Device[]) => { for (let i = 0; i < 3; i++) for (const d of all) await d.sync(); };
const linked = async () => { const code = await getCode(a); await use(b, code); await settle(a, b); return code; };
/** What they all show. */
async function same(...all: Device[]) {
  const first = await all[0]!.look();
  for (const d of all.slice(1)) expect(await d.look()).toEqual(first);
  return first;
}

describe('joining', () => {
  it('puts both together: experience, the best records, both open runs. Name, face and back from the code', async () => {
    await a.on((g) => { g.savePlayer({ name: 'Igor', face: 'teo' }); g.changeSettings({ back: 'moon', room: 'aquarium' }); });
    await b.on((g) => { g.savePlayer({ name: 'Phone', face: 'bia' }); g.changeSettings({ back: 'palm', sound: false }); });
    await play(a, 3); await play(b, 12);
    const was = [await a.look(), await b.look()] as const, code = await getCode(a);
    await use(b, code);
    await settle(a, b);
    const now = await same(a, b);
    expect(now.player).toEqual({ name: 'Igor', face: 'teo' });
    expect([now.back, now.room]).toEqual(['moon', 'aquarium']);
    expect(now.xp).toBe(was[0].xp + was[1].xp);
    expect(now.records[1]!.one.bestHand).toBe(Math.max(was[0].records[1]!.one.bestHand!, was[1].records[1]!.one.bestHand!));
    expect(now.records[1]!.one.bestRun).toBe(was[1].records[1]!.one.bestRun);
    expect(now.runs).toEqual({ ...was[0].runs, ...was[1].runs });
    expect(now.first[2]).toBe(Object.keys(was[0].runs)[0]); // the code's run goes first
    expect(await b.on((g) => g.settings().sound)).toBe(false); // stays with the device
    expect(await a.on((g) => g.settings().sound)).toBe(true);
  });
  it('looking at a code joins nothing, and a wrong one makes nothing', async () => {
    const code = await getCode(a);
    await play(b, 1);
    const was = await b.look();
    expect(await b.on(async (g) => (await g.findPlayer(code)).level)).toBe(1);
    await expect(b.on((g) => g.findPlayer('AAAAAAAAAAAA'))).rejects.toMatchObject({ code: 'no-player' });
    expect(await b.look()).toEqual(was);
    expect(net.all.size).toBe(1);
    expect(await b.on((g) => g.syncState().code)).toBeNull();
  });
  it('records from before joining count, even when the player with the code had reset theirs', async () => {
    await play(a, 2);
    const code = await getCode(a);
    await a.on((g) => g.resetRecords());
    await play(b, 1);
    const best = (await b.look()).records[1]!.one.bestHand;
    await b.on((g) => { for (let i = 0; i < 3; i++) g.resetRecords(); });
    await play(b, 1);
    const mine = (await b.look()).records[1]!.one.bestHand;
    await settle(a);
    await use(b, code);
    await settle(a, b);
    expect((await same(a, b)).records[1]!.one.bestHand).toBe(mine);
    expect(best).not.toBeNull();
  });
  it('without a code nothing is ever sent', async () => {
    await play(a, 5);
    await a.sync();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(net.count).toEqual({ create: 0, sync: 0, erase: 0, sent: 0 });
  });
});

describe('from then on', () => {
  it('a change goes over, one way and the other', async () => {
    await linked();
    await a.on((g) => g.savePlayer({ name: 'Igor', face: 'teo' }));
    await settle(a, b);
    await b.on((g) => { g.savePlayer({ ...g.player(), face: 'bia' }); g.changeSettings({ back: 'palm' }); });
    await settle(b, a);
    expect(await same(a, b)).toMatchObject({ player: { name: 'Igor', face: 'bia' }, back: 'palm' });
  });
  it('a hand of open face goes over in the middle of it, with its own records', async () => {
    const open: Game = { mode: 'open', cards: 17 };
    await linked();
    /** This turn's cards into the first free spots. The last turn ends the hand. */
    const turn = (d: Device) => d.on((g) => {
      later();
      const { id, dealt, boards, turn: at } = g.readRun(open)!.deal!, t = at!, from = t ? 5 + (t - 1) * 3 : 0, now = dealt.slice(from, from + (t ? 2 : 5));
      const spots = boards[0]!.map((c) => c ?? now.shift() ?? null);
      if (t < 4) g.setTurn(open, id, spots);
      else g.setHand(open, id, [spots]);
    });
    await a.on((g) => g.openRun(open));
    await turn(a); await turn(a);
    await settle(a, b);
    expect(await b.on((g) => g.readRun(open)!.deal!.turn)).toBe(2);
    await turn(b); await turn(b); await turn(b);
    later(60_000);
    // A card that is moved on the first device long after does not bring the older turn back.
    await a.on((g) => { const { id, dealt, boards } = g.readRun(open)!.deal!; g.moveCards(open, id, [boards[0]!.with(12, dealt[8]!)]); });
    await settle(a, b);
    const { records, runs } = await same(a, b);
    expect(Object.values(runs)[0]).toMatchObject({ mode: 'open', deal: null, done: [{ dealt: { length: 17 } }] });
    expect(records[2]!.open.bestHand).toBe(Object.values(runs)[0]!.done[0]!.points);
    expect(records[2]!.one.bestHand).toBeNull();
  });
  it('a run started on one is finished on the other, and does not open again', async () => {
    await linked();
    await play(a, 4);
    await a.on((g) => g.nextHand(GAME));
    await settle(a, b);
    expect(await b.on((g) => g.runInProgress(GAME))).toEqual({ hand: 5, of: 10 });
    await play(b, 6);
    // The first device wakes up and moves a card, long after.
    later(60_000);
    await a.on((g) => { const { id, dealt } = g.readRun(GAME)!.deal!; g.moveCards(GAME, id, [[dealt[0]!, ...Array(12).fill(null)]]); });
    await settle(a, b);
    expect(await a.on((g) => g.runInProgress(GAME))).toBeNull();
    await b.on((g) => { g.endRun(GAME); g.clearRun(GAME); });
    await settle(a, b);
    expect((await same(a, b)).runs).toEqual({});
    expect(await a.on((g) => g.readRecords(15).one.bestRun)).not.toBeNull();
  });
  it('a run with special cards keeps the marks it began with on both, also one from before they were raised', async () => {
    const game: Game = { mode: 'sleeve', cards: 15 }, kept = 'scoop.solo.run.sleeve.15';
    a.kept.set(kept, LIVE_RUN);
    await a.open();
    await linked();
    const read = (d: Device) => d.on((g) => g.readRun(game)!);
    expect(marksOf(await read(b))).toEqual([20, 45, 75]);
    await b.on((g) => { later(); const { id, dealt } = g.readRun(game)!.deal!; g.setHand(game, id, [dealt.slice(0, 13)]); g.nextHand(game); });
    await settle(b, a);
    expect(await read(a)).toEqual(await read(b));
    expect((await read(a)).sleeve).toMatchObject({ passed: 1, win: { picked: null } });
    // The next one begins with the new marks, and has them on the other device too.
    await b.on((g) => { later(); playOut(g, game); g.openRun(game); });
    await settle(b, a);
    const { id } = await read(b), there = (await a.look()).runs[id]!;
    expect([there.version, there.sleeve!.marks]).toEqual([2, marksFor('sleeve', 15)]);
  });
  it('one run played on both while offline: the one that is further stays, and every hand counts', async () => {
    await linked();
    await play(a, 2);
    await settle(a, b);
    a.up = b.up = false;
    const was = (await a.look()).xp;
    await play(a, 3); await play(b, 1);
    const gains = [(await a.look()).xp - was, (await b.look()).xp - was];
    a.up = b.up = true;
    await settle(b, a);
    const now = await same(a, b);
    expect(Object.values(now.runs)[0]!.done).toHaveLength(5);
    expect(now.xp).toBe(was + gains[0]! + gains[1]!);
  });
  it('the very same cards played on both: the latest wins, and they count once', async () => {
    await linked();
    await a.on((g) => g.openRun(GAME));
    await settle(a, b);
    await play(a, 1); later(); await play(b, 1);
    const last = Object.values((await b.look()).runs)[0]!;
    await settle(a, b);
    const now = await same(a, b);
    expect(Object.values(now.runs)[0]).toEqual(last);
    expect(now.xp).toBeLessThan(60);
    expect(Object.values(net.all.values().next().value!.save.hands).filter(Boolean)).toHaveLength(1);
  });
  it('a run started on both: the latest is on the table and the other comes after it', async () => {
    await linked();
    a.up = b.up = false;
    await play(a, 2); later(); await play(b, 1);
    const [first] = Object.keys((await a.look()).runs), [second] = Object.keys((await b.look()).runs);
    a.up = b.up = true;
    await settle(a, b);
    expect((await same(a, b)).first[2]).toBe(second);
    await play(a, 9);
    await a.on((g) => { g.endRun(GAME); g.clearRun(GAME); });
    await settle(a, b);
    expect((await same(a, b)).first[2]).toBe(first);
    expect(await a.on((g) => g.runInProgress(GAME))).toEqual({ hand: 2, of: 10 });
  });
  it('a reset is not undone by old records elsewhere, and new ones count', async () => {
    await linked();
    await play(a, 10);
    await a.on((g) => { g.endRun(GAME); g.clearRun(GAME); });
    await settle(a, b);
    b.up = false;
    await a.on((g) => g.resetRecords());
    await settle(a);
    b.up = true;
    await settle(b, a);
    expect((await same(a, b)).records[1]).toEqual({ one: { bestHand: null, bestRun: null }, two: { bestRound: null, lastRun: null }, open: { bestHand: null, bestRun: null }, sleeve: { bestHand: null, bestRun: null }, opensleeve: { bestHand: null, bestRun: null } });
    await play(b, 1);
    await settle(b, a);
    expect((await same(a, b)).records[1]!.one.bestHand).not.toBeNull();
  });
  it('an unlock shown on one is not shown again on the other', async () => {
    await linked();
    await play(a, 12);
    await a.on((g) => g.tellUpTo(2));
    await settle(a, b);
    expect(await same(a, b)).toMatchObject({ told: 2, toldRooms: 2 });
  });
  it('someone past several levels hears nothing twice on a device that joins', async () => {
    await a.on((g) => { g.addExperience(Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`aaaaa${100 + i}`, 20])), 1, 1); g.tellUpTo(g.experience().level); });
    await linked();
    const { level, told, toldRooms } = await b.on((g) => g.experience());
    expect(level).toBeGreaterThan(6);
    expect([told, toldRooms]).toEqual([level, level]);
    expect(await b.on((g) => g.untold(g.experience()))).toEqual([]);
  });
  it('a clock years ahead does not win for ever', async () => {
    await linked();
    a.skew = 4 * 365 * 86_400_000;
    await a.on((g) => g.savePlayer({ name: 'Future', face: 'teo' }));
    await settle(a, b);
    later();
    await b.on((g) => g.savePlayer({ name: 'Now', face: 'teo' }));
    await settle(b, a);
    expect((await same(a, b)).player.name).toBe('Now');
    for (const { at } of Object.values(net.all.values().next().value!.save.set)) expect(at).toBeLessThan(Date.now() + 60_000);
    // Set back while offline, it still comes after what it had seen.
    a.up = false; a.skew = -10 * 365 * 86_400_000;
    await a.on((g) => g.savePlayer({ name: 'Past', face: 'teo' }));
    a.up = true;
    await settle(a, b);
    expect((await same(a, b)).player.name).toBe('Past');
  });
  it('a value from a newer game is left alone, and so is this device', async () => {
    const code = await linked(), kept = net.all.get(code)!;
    later();
    kept.save = { ...kept.save, set: { ...kept.save.set, back: { at: Date.now(), value: 'hologram' }, weather: { at: Date.now(), value: 'rain' } } };
    await settle(a, b);
    await a.on((g) => g.savePlayer({ name: 'Igor', face: 'you' }));
    await a.open();
    await settle(a, b);
    expect((await a.look()).back).toBe('lattice');
    expect(net.all.get(code)!.save.set).toMatchObject({ back: { value: 'hologram' }, weather: { value: 'rain' } });
    later();
    await a.on((g) => g.changeSettings({ back: 'moon' }));
    await settle(a);
    expect(net.all.get(code)!.save.set.back!.value).toBe('moon');
  });
});

describe('while a hand is on the table', () => {
  it('nothing moves until the player says so', async () => {
    await linked();
    await a.on((g) => g.openRun(GAME));
    await settle(a, b);
    await b.on((g) => g.hold(true));
    await play(a, 3);
    await a.on((g) => { g.savePlayer({ name: 'Igor', face: 'teo' }); g.changeSettings({ room: 'rooftop', back: 'palm' }); });
    await settle(a);
    const was = await b.look();
    await settle(b);
    expect(await b.look()).toEqual(was);
    expect(await b.on((g) => g.overtaken(GAME))).toBe('further');
    await b.on((g) => g.catchUp());
    expect(await b.on((g) => g.overtaken(GAME))).toBeNull();
    await same(a, b);
  });
  it('says so when the run was finished elsewhere, and going away takes it out', async () => {
    await linked();
    await a.on((g) => g.openRun(GAME));
    await settle(a, b);
    await b.on((g) => g.hold(true));
    await play(a, 10);
    await settle(a, b);
    expect(await b.on((g) => g.overtaken(GAME))).toBe('ended');
    await b.on((g) => g.hold(false));
    expect(await b.on((g) => g.readRun(GAME))).toBeNull();
  });
  it('going on here makes this the latest again', async () => {
    await linked();
    await a.on((g) => g.openRun(GAME));
    await settle(a, b);
    await b.on((g) => g.hold(true));
    const move = (d: Device, spot: number) => d.on((g) => { later(); const { id, dealt } = g.readRun(GAME)!.deal!; g.moveCards(GAME, id, [Array(13).fill(null).with(spot, dealt[0])]); });
    await move(a, 3);
    await settle(a, b);
    expect(await b.on((g) => g.overtaken(GAME))).toBe('further');
    await move(b, 5);
    expect(await b.on((g) => g.overtaken(GAME))).toBeNull();
    await settle(b, a);
    expect(await a.on((g) => g.readRun(GAME)!.deal!.boards[0]![5])).not.toBeNull();
  });
});

describe('when it sends', () => {
  const syncs = () => net.count.sync;
  it('soon after a hand, once for all of it. Moving cards waits a minute, and goes when the page does', async () => {
    await linked();
    await a.on(async (g) => {
      g.hold(true);
      g.openRun(GAME);
      await vi.advanceTimersByTimeAsync(10_000);
      let was = syncs();
      const { id, dealt } = g.readRun(GAME)!.deal!, move = (spot: number) => g.moveCards(GAME, id, [Array(13).fill(null).with(spot, dealt[0])]);
      for (let i = 0; i < 10; i++) { move(i); await vi.advanceTimersByTimeAsync(2_000); }
      expect(syncs()).toBe(was);
      await g.away();
      expect(syncs()).toBe(++was);
      await g.away();
      expect(syncs()).toBe(was); // nothing new
      for (let i = 0; i < 40; i++) { move(i % 13); await vi.advanceTimersByTimeAsync(2_000); }
      expect(syncs()).toBe(++was);
      g.setHand(GAME, id, [dealt.slice(0, 13)]);
      g.nextHand(GAME);
      await vi.advanceTimersByTimeAsync(1_000_000);
      expect(syncs()).toBeLessThanOrEqual(was + 2);
      expect(g.syncState().line).toBe('ok');
    });
  });
  it('tries again by itself while there is something to send, less and less often', async () => {
    await linked();
    await play(a, 1);
    a.up = false;
    await a.on(async (g) => {
      await g.sync();
      expect(g.syncState().line).toBe('waiting');
      a.up = true;
      await vi.advanceTimersByTimeAsync(6_000);
      expect(g.syncState().line).toBe('ok');
    });
  });
  it('a long list of hands goes in pieces', async () => {
    a.kept.set('scoop.xp', JSON.stringify({ version: 1, told: 1, hands: Object.fromEntries(Array.from({ length: 7_000 }, (_, i) => [i.toString(36).padStart(8, '0'), 15])) }));
    await a.open();
    const code = await getCode(a);
    expect(Object.keys(net.all.get(code)!.save.hands)).toHaveLength(7_000);
    expect(net.count.sent).toBe(3);
  });
});

describe('ending it', () => {
  it('stopping here keeps everything, sends the last of it, and leaves the others alone', async () => {
    await linked();
    await play(b, 2);
    const was = await b.look();
    await b.on((g) => g.stopSync());
    expect(await b.look()).toEqual(was);
    await settle(a);
    expect((await a.look()).xp).toBe(was.xp);
    await b.open();
    expect(await b.on((g) => g.syncState())).toMatchObject({ code: null, gone: false });
  });
  it('deleting ends it for both, and each keeps what it has', async () => {
    const code = await linked();
    await play(a, 2);
    await settle(a, b);
    const was = await b.look();
    await a.on((g) => g.deleteSaved());
    expect(net.all.has(code)).toBe(false);
    await b.sync();
    expect(await b.on((g) => g.syncState())).toMatchObject({ code: null, gone: true });
    expect(await b.look()).toEqual(was);
  });
  it('a copy that goes during a hand waits with saying so', async () => {
    await linked();
    await b.on((g) => g.hold(true));
    await a.on((g) => g.deleteSaved());
    await b.sync();
    expect(await b.on((g) => g.syncState().gone)).toBe(false);
    await b.on((g) => g.hold(false));
    expect(await b.on((g) => g.syncState().gone)).toBe(true);
  });
  it('no answer is not the same as gone', async () => {
    const code = await linked();
    b.up = false;
    await play(b, 1);
    await b.sync();
    expect(await b.on((g) => g.syncState())).toEqual({ code, line: 'waiting', gone: false });
  });
});

it.each([1, 2, 3, 4, 5, 6])('three devices, anything in any order, offline half the time: all the same in the end (%i)', async (seed) => {
  let n = seed * 7919;
  const roll = (below: number) => (n = (n * 48271) % 2147483647) % below;
  const c = await new Device(net.server).open(), all = [a, b, c], code = await linked();
  await use(c, code);
  const games: Game[] = [GAME, { mode: 'one', cards: 13 }], points = new Map<string, number>();
  for (let step = 0; step < 150; step++) {
    const d = all[roll(3)]!;
    later(roll(5000));
    d.up = roll(3) > 0;
    d.skew = [0, 0, -3_600_000, 86_400_000][roll(4)]!;
    switch (roll(9)) {
      case 0: await d.on((g) => g.savePlayer({ name: `N${step}`, face: 'teo' })); break;
      case 1: await d.on((g) => g.changeSettings({ back: (['moon', 'palm', 'lattice'] as const)[roll(3)]! })); break;
      case 2: if (!roll(4)) await d.on((g) => g.resetRecords()); break;
      case 3: await d.open(); break;
      case 4: case 5: await play(d, 1 + roll(3), games[roll(2)]!); break;
      default: await d.sync();
    }
    const { hands } = await d.on((g) => g.keptExperience());
    // Nothing that ever counted is lost, on the device it happened on.
    for (const [key, xp] of Object.entries(hands)) points.set(key, Math.max(points.get(key) ?? 0, xp));
  }
  for (const d of all) { d.up = true; d.skew = 0; }
  // The last look at a finished run is each device's own.
  for (const d of all) await d.on((g) => { for (const game of games) if (g.readRun(game)?.done.length === 10) { g.endRun(game); g.clearRun(game); } });
  await settle(...all);
  await settle(...all); // a change of clock takes a round to notice
  const now = await same(...all);
  expect(now.xp).toBe([...points.values()].reduce((x, y) => x + y, 0));
});
