import { AHEAD_MAX, fits, merge, newPlayerCode, NOTHING, readSave, type Save } from '@scoop/player';
import { vi } from 'vitest';
import { PlayerError, type PlayerServer } from '../src/sync/server.ts';

/** The server's answers without the network. The real one is tested in apps/server. */
export function fakeServer() {
  const all = new Map<string, { save: Save; rev: number }>(), count = { create: 0, sync: 0, erase: 0, sent: 0 };
  const server: PlayerServer = {
    async create() { count.create++; const code = newPlayerCode(); all.set(code, { save: NOTHING, rev: 1 }); return { code, now: Date.now() }; },
    async sync(request) {
      count.sync++;
      const { code, save } = JSON.parse(JSON.stringify(request)) as typeof request, kept = all.get(code), theirs = save && readSave(save, Date.now() + AHEAD_MAX);
      if (!kept) throw new PlayerError('no-player');
      if (save && !theirs) throw new PlayerError('bad-message');
      if (theirs) {
        count.sent++;
        const next = merge(kept.save, theirs);
        if (!fits(next)) throw new PlayerError('full');
        all.set(code, { save: next, rev: kept.rev + 1 });
      }
      return { ...structuredClone(all.get(code)!), now: Date.now() };
    },
    async erase(code) { count.erase++; if (!all.delete(code)) throw new PlayerError('no-player'); },
  };
  return { server, all, count };
}

/**
 * A device: storage of its own, and the game's own modules loaded afresh. Everything it does goes through `on`, because the
 * storage is a global and there is one of those. `skew` is how wrong its clock is, `up` whether it has a network.
 */
export class Device {
  kept = new Map<string, string>();
  up = true;
  skew = 0;
  game!: Awaited<ReturnType<typeof load>>;
  private readonly server: PlayerServer;
  constructor(server: PlayerServer) { this.server = server; }

  /** Opens the game, or opens it again. */
  async open(): Promise<this> {
    await this.on(async () => {
      vi.resetModules();
      this.game = await load();
      const { server } = this, reach = () => { if (!this.up) throw new this.game.PlayerError('no-signal'); };
      this.game.useServer({
        create: async () => { reach(); return this.honest(() => server.create()); },
        sync: async (r, last) => { reach(); return this.honest(() => server.sync(r, last)); },
        erase: async (code) => { reach(); return this.honest(() => server.erase(code)); },
      });
    });
    return this;
  }
  async on<T>(what: (game: Device['game']) => T | Promise<T>): Promise<T> {
    const { kept } = this, real = Date.now;
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
    Date.now = () => real() + this.skew;
    try {
      return await what(this.game);
    } finally {
      Date.now = real;
    }
  }
  /** The server does not share this device's clock. */
  private async honest<T>(what: () => Promise<T>): Promise<T> {
    const mine = Date.now;
    Date.now = () => mine() - this.skew;
    // Each opening of the game has a PlayerError of its own.
    try { return await what(); } catch (e) { throw new this.game.PlayerError((e as PlayerError).code); } finally { Date.now = mine; }
  }
  sync = () => this.on((g) => g.sync());
  /** What the player sees of it all. */
  look = () => this.on((g) => ({
    player: g.player(), back: g.settings().back, xp: g.experience().xp, told: g.experience().told, toldRooms: g.experience().toldRooms, room: g.settings().room,
    records: [13, 15, 17].map((n) => g.readRecords(n as 13)),
    runs: Object.fromEntries(g.keptSolo().runs.map((r) => [r.id, r])),
    first: ([13, 15, 17] as const).flatMap((cards) => (['one', 'two'] as const).map((mode) => g.readRun({ mode, cards })?.id)),
  }));
}
async function load() {
  const [sync, solo, settings, player, xp, run] = [await import('../src/sync/sync.ts'), await import('../src/solo/records.ts'), await import('../src/settings.ts'), await import('../src/screens/player.ts'), await import('../src/xp/store.ts'), await import('../src/solo/run.ts')], { PlayerError } = await import('../src/sync/server.ts');
  return { ...sync, ...solo, ...settings, ...player, ...xp, totalOf: run.totalOf, PlayerError };
}
