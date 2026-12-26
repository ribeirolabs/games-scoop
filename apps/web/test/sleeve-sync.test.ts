import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Special } from '@scoop/rules';
import type { Game, Run } from '../src/solo/run.ts';
import type { PlayerServer } from '../src/sync/server.ts';
import { Device, fakeServer } from './devices.ts';

/** Runs with special cards on two devices, and with a server or a game that has never heard of them. */
const GAME: Game = { mode: 'sleeve', cards: 15 }, PLAIN: Game = { mode: 'one', cards: 15 };
let net: ReturnType<typeof fakeServer>, a: Device, b: Device;
beforeEach(async () => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 28) });
  net = fakeServer();
  a = await new Device(net.server).open();
  b = await new Device(net.server).open();
});
afterEach(() => vi.useRealTimers());

const later = () => vi.setSystemTime(Date.now() + 1_000);
const does = (d: Device, what: (g: Device['game']) => void) => d.on((g) => { later(); what(g); });
/** Plays hands, and takes whatever comes on the way. */
const play = (d: Device, hands = 1, game = GAME) => does(d, (g) => {
  for (let i = 0; i < hands; i++) {
    g.openRun(game);
    while (!g.readRun(game)!.deal) {
      if (!g.readRun(game)!.sleeve?.win) g.nextHand(game);
      else { g.pickSpecial(game, 0); g.keepSpecial(game, 0); }
    }
    const { id, dealt } = g.readRun(game)!.deal!;
    g.setHand(game, id, [dealt.slice(0, 13)]);
  }
});
const settle = async (...all: Device[]) => { for (let i = 0; i < 3; i++) for (const d of all) await d.sync(); };
const link = async () => {
  const code = await a.on(async (g) => { await g.createCode(); return g.syncState().code!; });
  await b.on(async (g) => g.join(await g.findPlayer(code)));
  await settle(a, b);
  return code;
};
const run = (d: Device) => d.on((g) => g.readRun(GAME));
/** Puts these in the corner, as if they had been won. */
const give = async (d: Device, held: Special[]) => {
  await d.on((g) => { const r = g.readRun(GAME)!; localStorage.setItem('scoop.solo.run.sleeve.15', JSON.stringify({ ...r, sleeve: { ...r.sleeve!, held, step: r.sleeve!.step + 1 } })); });
  await d.open();
};

describe('two devices', () => {
  it('a run goes over with what is held, and the records with it', async () => {
    await link();
    await play(a, 2);
    await give(a, ['change', 'doubt']);
    await play(a, 1, PLAIN);
    await settle(a, b);
    expect(await run(b)).toEqual(await run(a));
    expect((await run(b))!.sleeve!.held).toEqual(['change', 'doubt']);
    expect((await b.look()).records).toEqual((await a.look()).records);
    expect((await a.look()).records[1]!.sleeve.bestHand).not.toBeNull();
    // On with it there, and back.
    await does(b, (g) => { g.nextHand(GAME); });
    await settle(b, a);
    expect(await run(a)).toEqual(await run(b));
  });
  it('trying a hand again wins from the result that is already there, and counts once everywhere', async () => {
    await link();
    await play(a, 1);
    await give(a, ['look']);
    await does(a, (g) => g.nextHand(GAME));
    const base = (await a.look()).xp, before = await run(a);
    await does(a, (g) => g.setHand(GAME, before!.deal!.id, [before!.deal!.dealt.slice(0, 13)]));
    await settle(a, b);
    expect((await run(b))!.done).toHaveLength(2);
    expect([(await a.look()).xp, (await b.look()).xp]).toEqual([base, base]);
    await does(a, (g) => g.againWith(GAME, 0));
    await settle(a, b);
    expect((await run(b))!).toMatchObject({ done: { length: 1 }, deal: { again: 1 }, sleeve: { held: [] } });
    await does(b, (g) => { const r = g.readRun(GAME)!; g.setHand(GAME, r.deal!.id, [r.deal!.dealt.slice(0, 13)]); });
    await settle(b, a);
    const now = await a.look();
    expect(now.xp).toBeGreaterThanOrEqual(base + 10);
    expect(await b.look()).toEqual(now);
    expect(Object.values(now.runs)).toHaveLength(1);
  });
  it('the last hand, waiting for a second try on one device, is not lost to the older copy on the other', async () => {
    await link();
    await play(a, 9);
    await give(a, ['look']);
    await does(a, (g) => { while (!g.readRun(GAME)!.deal) { if (g.readRun(GAME)!.sleeve!.win) { g.pickSpecial(GAME, 0); g.keepSpecial(GAME, 1); } else g.nextHand(GAME); } });
    await settle(a, b);
    if (!(await run(a))!.sleeve!.held.includes('look')) await give(a, ['look']);
    await play(a, 1);
    await settle(a, b);
    expect((await run(a))!.done).toHaveLength(10);
    await a.open();
    await settle(a, b);
    expect((await run(a))!.done).toHaveLength(10);
    await does(a, (g) => g.againWith(GAME, g.readRun(GAME)!.sleeve!.held.indexOf('look')));
    await settle(a, b);
    expect(await run(b)).toEqual(await run(a));
    await play(a, 1);
    await does(a, (g) => { g.endRun(GAME); g.clearRun(GAME); });
    await settle(a, b);
    expect([await run(a), await run(b)]).toEqual([null, null]);
    expect((await b.look()).records).toEqual((await a.look()).records);
  });
});

describe('from before special cards', () => {
  /** What a server or a game that does not know the name makes of a message: it copies what it knows. */
  const strip = <T extends { save: unknown }>(message: T): T => { const { sleeves: _, ...save } = (message.save ?? {}) as Record<string, unknown>; return message.save ? { ...message, save } : message; };
  it('an old server takes all the rest, and nothing is lost here. Once it is new it gets the run', async () => {
    let old = true;
    const both: PlayerServer = { ...net.server, sync: async (r, last) => { const answer = await net.server.sync(old ? strip(r) : r, last); return old ? strip(answer) : answer; } };
    a = await new Device(both).open(); b = await new Device(both).open();
    const code = await link();
    await play(a, 2);
    await play(a, 1, PLAIN);
    const mine = await a.look();
    await settle(a, b);
    await a.open(); await b.open();
    await settle(a, b);
    expect(await a.look()).toEqual(mine);
    expect([(await b.look()).xp, (await b.look()).records]).toEqual([mine.xp, mine.records]); // the records have names any server takes
    expect(await run(b)).toBeNull();
    expect(net.all.get(code)!.save.sleeves).toEqual({});
    old = false;
    await a.open(); await b.open();
    await settle(a, b);
    expect(await run(b)).toEqual(await run(a));
  });
  it('an old game on the other device takes nothing away, whatever it sends', async () => {
    const code = await link();
    await play(a, 2);
    await settle(a);
    const mine = await a.look(), rev = net.all.get(code)!.rev;
    await play(b, 2, PLAIN);
    // All of what it has, as an old game writes it.
    const { save } = net.all.get(code)!, { sleeves, ...rest } = structuredClone(save);
    const answer = await net.server.sync({ code, since: 0, save: { ...rest, solo: { ...rest.solo, best: {} } } as never }, false);
    expect(answer.save.sleeves).toEqual(sleeves);
    expect(rev).toBeLessThan(answer.rev);
    await a.open();
    await settle(a);
    expect(await run(a)).toEqual(Object.values(mine.runs).find((r: Run) => r.sleeve));
    expect((await a.look()).records[1]!.sleeve).toEqual(mine.records[1]!.sleeve);
  });
  it('an old game in another tab writes its own names and leaves these', async () => {
    await play(a, 2);
    const mine = await run(a);
    await a.on(() => { localStorage.setItem('scoop.solo.waiting', '[]'); localStorage.setItem('scoop.solo.records.15', JSON.stringify({ one: { bestHand: 3, bestRun: null }, two: { bestRound: null, lastRun: null } })); });
    const best = (await a.look()).records[1]!.sleeve;
    await a.open();
    expect(await run(a)).toEqual(mine);
    expect((await a.look()).records[1]).toMatchObject({ one: { bestHand: 3 }, sleeve: best });
  });
});
