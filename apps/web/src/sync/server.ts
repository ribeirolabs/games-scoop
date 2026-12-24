import type { CreatePlayerAnswer, PlayerErrorCode, SyncAnswer, SyncRequest } from '@scoop/player';

/** Why nothing came back. `text.sync.errors` has the words. */
export class PlayerError extends Error {
  readonly code: PlayerErrorCode | 'no-signal';
  constructor(code: PlayerErrorCode | 'no-signal') {
    super(code);
    this.code = code;
  }
}
const KNOWN: readonly unknown[] = ['no-player', 'too-many-tries', 'bad-message', 'full'] satisfies PlayerErrorCode[];

export interface PlayerServer {
  create(): Promise<CreatePlayerAnswer>;
  /** `last` when the page may be closing: the browser then finishes the sending by itself. */
  sync(request: SyncRequest, last: boolean): Promise<SyncAnswer>;
  erase(code: string): Promise<void>;
}

/** null without a server, and then there is nothing to share and nothing on screen about it. */
export function playerServer(server: string | undefined): PlayerServer | null {
  if (!server) return null;
  async function ask<T>(path: string, body: object, last = false): Promise<T> {
    const url = new URL(`api/players${path}`, new URL(server!.replace(/\/*$/, '/'), globalThis.location?.href));
    // The code is in the body and nowhere else. A plain text body, so the browser need not ask the other site first.
    const answer = await fetch(url, { method: 'POST', body: JSON.stringify(body), keepalive: last, cache: 'no-store', signal: AbortSignal.timeout(15_000) }).catch(() => null);
    const read = (await answer?.json().catch(() => null)) as (T & { error?: unknown }) | null | undefined;
    if (answer?.ok && read) return read;
    // Only the server's own word counts. A 404 from anywhere else does not mean the player is gone.
    throw new PlayerError(KNOWN.includes(read?.error) ? (read!.error as PlayerErrorCode) : answer?.status === 429 ? 'too-many-tries' : 'no-signal');
  }
  return {
    create: () => ask<CreatePlayerAnswer>('', {}),
    sync: (request, last) => ask<SyncAnswer>('/sync', request, last),
    erase: async (code) => void (await ask('/delete', { code })),
  };
}
