import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SETTINGS, type TableSettings } from '@scoop/rules';
import { afterAll, beforeAll } from 'vitest';
import { createTestHarness } from 'wrangler';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** The real worker with real Durable Objects, on this machine. Read `.url` inside tests. */
export function localServer(vars: Record<string, string> = {}) {
  const server = { url: '' };
  mkdirSync(at('../../web/dist'), { recursive: true });
  const harness = createTestHarness({ workers: [{ configPath: at('../wrangler.jsonc'), vars }] });
  beforeAll(async () => { server.url = (await harness.listen()).url.href; });
  afterAll(() => harness.close());
  return server;
}

export async function makeTable(url: string, settings: Partial<TableSettings> = {}): Promise<string> {
  const answer = await fetch(new URL('/api/tables', url), { method: 'POST', body: JSON.stringify({ settings: { ...DEFAULT_SETTINGS, ...settings } }) });
  return ((await answer.json()) as { code: string }).code;
}

export async function until(done: () => unknown, what: string, ms = 10_000): Promise<void> {
  const end = Date.now() + ms;
  while (!done()) {
    if (Date.now() > end) throw new Error(`Waited too long for: ${what}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}
