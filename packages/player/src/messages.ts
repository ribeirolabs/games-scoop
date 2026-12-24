import type { Save } from './save.ts';

/**
 * HTTP. The code is in the body, never in the address, so it is in no log of addresses.
 * Sent as plain text, which spares browsers on the GitHub Pages copy a second request to ask permission.
 *   POST /api/players          (nothing)            -> 201 { code, now }
 *   POST /api/players/sync     { code, since, save } -> SyncAnswer
 *   POST /api/players/delete   { code }             -> { now }
 * Anything else that goes wrong: { error }.
 */
export interface CreatePlayerAnswer { code: string; now: number }
export interface SyncRequest {
  code: string;
  /** The last `rev` you were told. 0 for everything there is. */
  since: number;
  /** Only what the server does not have yet. Leaving something out never deletes it. null to only look. */
  save: Save | null;
}
export interface SyncAnswer {
  rev: number;
  /** What changed since then, from others. */
  save: Save;
  now: number;
}
export type PlayerErrorCode =
  | 'no-player'
  | 'too-many-tries'
  | 'bad-message'
  /** More than is kept for one player. Nothing of this message was stored. */
  | 'full';

/** The most characters in one message. The client cuts a long list of hands into pieces that fit. */
export const PLAYER_MESSAGE_MAX = 128 * 1024;
/** Hands in one message. */
export const HANDS_AT_ONCE = 3000;
/** Stamps further ahead of the server's clock than this are a clock that is wrong. */
export const AHEAD_MAX = 10 * 60_000;
/** Players nobody has opened for this long go. */
export const KEPT_DAYS = 365;
/** Codes that were made and never used go much sooner. */
export const EMPTY_DAYS = 7;
