import { vi } from 'vitest';

/** Spelled out, because the object itself is checked with Cloudflare's types and these tests with the browser's. */
interface PlayerObject { create(): boolean; sync(since: number, sent: unknown): string; erase(): boolean; alarm(): Promise<void> }
const FILE = '../src/player-object.ts';

vi.mock('cloudflare:workers', () => ({ DurableObject: class { ctx: unknown; constructor(ctx: unknown) { this.ctx = ctx; } } }));

/** One player's object with its storage, counting the rows Cloudflare would. */
export async function shelf() {
  const { PlayerObject } = (await import(FILE)) as { PlayerObject: new (ctx: unknown, env: unknown) => PlayerObject };
  const kept = new Map<string, unknown>(), rows = { written: 0, read: 0 };
  const box = { kept, rows, alarm: null as number | null, object: null as unknown as PlayerObject, sleep() { box.object = new PlayerObject(ctx, {}); } };
  const ctx = {
    storage: {
      kv: {
        get: (name: string) => { rows.read++; return structuredClone(kept.get(name)); },
        put: (name: string, value: unknown) => { rows.written++; kept.set(name, structuredClone(value)); },
        list: () => { rows.read += kept.size; return structuredClone([...kept]); },
      },
      setAlarm: async (at: number) => { rows.written++; box.alarm = at; },
      deleteAlarm: async () => { box.alarm = null; },
      deleteAll: async () => { rows.written += kept.size; kept.clear(); },
    },
  };
  box.sleep();
  return box;
}
