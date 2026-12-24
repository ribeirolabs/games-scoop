import type { SyncAnswer } from '@scoop/player';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Device } from '../../web/test/devices.ts';
import { shelf } from './shelf.ts';

beforeEach(() => vi.useFakeTimers({ now: Date.UTC(2026, 11, 24, 8) }));
afterEach(() => vi.useRealTimers());

/** The real client on two devices and the real object, a day of playing, and what the free plan counts. */
test('a day on two devices stays cheap', async () => {
  const box = await shelf();
  let requests = 0, most = 0;
  const server = {
    create: async () => { requests++; box.sleep(); box.object.create(); return { code: 'K7Q2M9XD4HTP', now: Date.now() }; },
    // Asleep in between, so everything is read again each time.
    sync: async (r: { since: number; save: unknown }) => { requests++; box.sleep(); most = Math.max(most, JSON.stringify(r).length); return JSON.parse(box.object.sync(r.since, r.save)) as SyncAnswer; },
    erase: async () => {},
  };
  const phone = await new Device(server).open(), desktop = await new Device(server).open();
  const code = await phone.on(async (g) => { await g.createCode(); return g.syncState().code!; });
  await desktop.on(async (g) => g.join(await g.findPlayer(code)));
  requests = box.rows.read = box.rows.written = 0;

  /** A run of ten hands: a minute and a half each, a card every four seconds, a look at the result. */
  const playRun = (d: Device) => d.on(async (g) => {
    const game = { mode: 'one', cards: 15 } as const;
    g.hold(true);
    g.openRun(game);
    for (let hand = 0; hand < 10; hand++) {
      const { id, dealt } = g.readRun(game)!.deal!;
      for (let i = 1; i <= 22; i++) { await vi.advanceTimersByTimeAsync(4_000); g.moveCards(game, id, [dealt.slice(0, 13).map((c, at) => (at < i ? c : null))]); }
      g.setHand(game, id, [dealt.slice(0, 13)]);
      await vi.advanceTimersByTimeAsync(12_000);
      if (hand < 9) g.nextHand(game);
    }
    g.endRun(game);
    g.clearRun(game);
    g.hold(false);
    await g.away();
    await vi.advanceTimersByTimeAsync(5_000);
  });
  /** Opening the game and looking around. */
  const visit = async (d: Device) => { await d.open(); await d.sync(); await d.on(() => vi.advanceTimersByTimeAsync(30_000)); };
  for (const d of [phone, desktop, phone, phone]) { await visit(d); await playRun(d); }
  for (let i = 0; i < 10; i++) await visit(i % 2 ? phone : desktop);

  const { read, written } = box.rows, players = Math.floor(Math.min(100_000 / requests, 100_000 / written, 5_000_000 / read));
  console.log(`4 runs and 14 visits: ${requests} requests, ${written} rows written, ${read} read, ${most} letters at most. ${players} such days in one`);
  expect(requests).toBeLessThan(200);
  expect(written).toBeLessThan(600);
  expect(players).toBeGreaterThan(150);
});
