import { isPlayerCode, newPlayerCode, PLAYER_MESSAGE_MAX, type CreatePlayerAnswer, type PlayerErrorCode, type SyncRequest } from '@scoop/player';
import type { Env } from './worker.ts';

const STATUS: Record<PlayerErrorCode, number> = { 'no-player': 404, 'too-many-tries': 429, 'bad-message': 400, full: 413 };
const refuse = (error: PlayerErrorCode): Response => Response.json({ error }, { status: STATUS[error] });

/** /api/players. The address says what to do and never to whom: the code is in the body, and nothing here writes it down. */
export async function players(request: Request, env: Env, what: string | undefined, who: string): Promise<Response> {
  if (what !== undefined && what !== 'sync' && what !== 'delete') return new Response('Not found', { status: 404 });
  if (request.method !== 'POST') return new Response('Use POST', { status: 405 });

  // Counted right or wrong, apart from the tables. Otherwise a guesser would still learn which codes are right.
  if (!(await env[what ? 'LOOKUPS' : 'CREATES'].limit({ key: `player ${who}` })).success) return refuse('too-many-tries');
  if (!what) {
    for (let i = 0; i < 3; i++) {
      const code = newPlayerCode();
      if (await (await find(env, code)).create()) return Response.json({ code, now: Date.now() } satisfies CreatePlayerAnswer, { status: 201 });
    }
    return new Response('No free code', { status: 503 });
  }

  const body = await readBody(request);
  if (!body || !isPlayerCode(body.code)) return refuse('bad-message');
  const player = await find(env, body.code);
  if (what === 'delete') return (await player.erase()) ? Response.json({ now: Date.now() }) : refuse('no-player');
  if (!Number.isSafeInteger(body.since) || body.since! < 0 || body.save === undefined) return refuse('bad-message');
  const answer = await player.sync(body.since!, body.save);
  return answer.startsWith('{') ? new Response(answer, { headers: { 'Content-Type': 'application/json' } }) : refuse(answer as PlayerErrorCode);
}

/** By a hash, so that whoever sees the list of objects does not see the codes. */
async function find(env: Env, code: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`scoop player ${code}`));
  return env.PLAYERS.getByName([...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join(''));
}

/** Stops reading at the limit, whatever the sender says the length is. */
async function readBody(request: Request): Promise<Partial<SyncRequest> | null> {
  let text = '', size = 0;
  const decoder = new TextDecoder();
  for await (const piece of request.body ?? []) {
    if ((size += piece.byteLength) > PLAYER_MESSAGE_MAX) return null;
    text += decoder.decode(piece, { stream: true });
  }
  try {
    const body: unknown = JSON.parse(text + decoder.decode());
    return typeof body === 'object' ? body : null;
  } catch {
    return null;
  }
}
