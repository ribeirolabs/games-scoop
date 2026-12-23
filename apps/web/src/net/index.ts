import type { CreateTableResponse, ErrorCode, TablePeek } from '@scoop/protocol';
import type { Net } from '../contracts.ts';
import { readJson, writeJson } from '../settings.ts';
import { connectTable } from './client.ts';

/** Why a table could not be made or looked up. `text.signal.errors` has the words. */
export class NetError extends Error {
  readonly code: ErrorCode | 'no-signal';
  constructor(code: ErrorCode | 'no-signal') {
    super(code);
    this.code = code;
  }
}

/** Set VITE_SERVER_URL to the server's address, or to "/" when it also serves this page. Unset, the game plays alone. */
export const net: Net = createNet(import.meta.env.VITE_SERVER_URL as string | undefined);

export function createNet(server: string | undefined): Net {
  if (!server) {
    const off = () => { throw new NetError('no-signal'); };
    return { online: false, createTable: async () => off(), peekTable: async () => off(), joinTable: off };
  }
  const address = (path: string) => new URL(`api/tables${path}`, new URL(server.replace(/\/*$/, '/'), globalThis.location?.href));
  return {
    online: true,

    async createTable(settings) {
      const answer = await ask(address(''), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings }) });
      return ((await answer.json()) as CreateTableResponse).code;
    },

    async peekTable(code) {
      try {
        return (await (await ask(address(`/${clean(code)}`))).json()) as TablePeek;
      } catch (error) {
        if (error instanceof NetError && error.code === 'no-table') return null;
        throw error;
      }
    },

    joinTable(code, me) {
      const url = address(`/${clean(code)}/socket`);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      return connectTable({ url: url.href, me, token: tokenFor(clean(code)) });
    },
  };
}

const clean = (code: string): string => encodeURIComponent(code.trim().toUpperCase());

async function ask(url: URL, init?: RequestInit): Promise<Response> {
  const answer = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (answer?.ok) return answer;
  throw new NetError(answer?.status === 404 ? 'no-table' : answer?.status === 429 ? 'too-many-tries' : answer?.status === 400 ? 'bad-message' : 'no-signal');
}

/** One token per table, on this device. Old ones are cleared out, since tables do not last a day. */
const KEY = 'scoop.seats', DAY = 24 * 60 * 60 * 1000;
type Tokens = Record<string, { token: string; at: number }>;

function tokenFor(code: string): { get(): string | null; set(token: string): void } {
  const all = (): Tokens => Object.fromEntries(Object.entries(readJson<Tokens>(KEY) ?? {}).filter(([, t]) => t.at > Date.now() - DAY));
  // Also kept here, for when storage is blocked.
  let latest = all()[code]?.token ?? null;
  return {
    get: () => latest,
    set(token) {
      latest = token;
      writeJson(KEY, { ...all(), [code]: { token, at: Date.now() } });
    },
  };
}
