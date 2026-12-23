/**
 * Everything that crosses the wire. The client draws what it is told; the server decides.
 * Other players' cards appear in one place only: `Showdown`.
 */
import type { Card } from 'poker-hands';
import type { RoundResult, Rows, Spots, TableSettings } from '@scoop/rules';

export const PROTOCOL_VERSION = 1;

/** Letters and digits that cannot be mistaken for each other. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 4;
export const NAME_MAX = 12;

export const FACES = ['marina', 'teo', 'bia', 'nina', 'rafa', 'dona', 'kenji', 'you'] as const;
export type Face = (typeof FACES)[number];

/** Position at the table, 0 to 3. Stays the same all match. */
export type SeatIndex = number;
export type Phase = 'waiting' | 'arranging' | 'showdown' | 'standings' | 'finished';

/** What everyone may know about a player. */
export interface SeatView {
  seat: SeatIndex;
  name: string;
  face: Face;
  connected: boolean;
  /** When a dropped player's seat stops being held. Server time, ms. null while connected. */
  heldUntil: number | null;
  /** Missed too many rounds, or left. The host has to choose what happens. */
  gone: boolean;
  /** The host chose to play on without them. Not dealt in any more, and their points stay as they are. */
  out?: boolean;
  /** The computer plays this seat. */
  bot: boolean;
  /** Ready to start, or ready for the next round. */
  ready: boolean;
  /** Has set their hand this round. */
  set: boolean;
  /** How many cards they have placed. Never which. */
  placed: number;
  /** Match points, up to and including the last settled round. */
  total: number;
}

/** What you know that nobody else does. */
export interface MyHand {
  dealt: Card[];
  /** Your last arrangement the server has, so you can come back to it. */
  spots: Spots;
}

/** The end of a round, sent when nobody can change anything any more. */
export interface Showdown {
  /** Seats in the same order as `result.players` and both sides of `result.pairs`. */
  seats: SeatIndex[];
  /** null for a player whose cards were not all placed. */
  rows: (Rows | null)[];
  result: RoundResult;
  /** Match points before this round, same order. */
  before: number[];
}

/** The whole table as one player sees it. Sent in full on every change. */
export interface TableView {
  code: string;
  phase: Phase;
  settings: TableSettings;
  /** 1 for the first round. 0 before the match starts. */
  round: number;
  you: SeatIndex;
  host: SeatIndex;
  /** Taken seats only, in seat order. */
  seats: SeatView[];
  /** When this phase ends by itself. Server time, ms. */
  deadline: number | null;
  /** During `arranging`, if you were dealt in. */
  hand: MyHand | null;
  /** From `showdown` until the next deal. */
  showdown: Showdown | null;
}

export type HostChoice = 'play-on' | 'computer' | 'end-match';

export type ClientMessage =
  /** Always first. A token you got before gives you the same seat back. */
  | { type: 'hello'; version: number; token: string | null; name: string; face: Face }
  | { type: 'ready'; ready: boolean }
  /** Waiting room, host only. */
  | { type: 'settings'; settings: TableSettings }
  | { type: 'start' }
  /** Sent lightly throttled while you arrange. */
  | { type: 'arrange'; round: number; spots: Spots }
  | { type: 'set'; round: number; spots: Spots }
  /** Take a set hand back, while someone is still arranging. */
  | { type: 'edit'; round: number }
  /**
   * Finished watching the showdown, or the standings. `phase` says which, so a late one is not taken for the other.
   * The client in src/net fills it in with the phase on screen.
   */
  | { type: 'next'; round: number; phase?: 'showdown' | 'standings' }
  /** Host only, when `seat` is gone. */
  | { type: 'choose'; seat: SeatIndex; choice: HostChoice }
  | { type: 'leave' }
  | { type: 'ping'; at: number };

export type ErrorCode = 'no-table' | 'full' | 'started' | 'bad-message' | 'not-allowed' | 'too-many-tries' | 'old-version';

export type ServerMessage =
  /** Keep the token on the device. `now` is server time, for drawing deadlines. */
  | { type: 'welcome'; token: string; seat: SeatIndex; now: number }
  | { type: 'table'; view: TableView; now: number }
  | { type: 'pong'; at: number; now: number }
  | { type: 'error'; code: ErrorCode };

/** The socket closes with this when the same seat is opened somewhere else. Do not reconnect: the two would fight. */
export const CLOSED_ELSEWHERE = 4001;

/**
 * HTTP, next to the socket:
 *   POST /api/tables          { settings }  -> { code }
 *   GET  /api/tables/:code                  -> { seats: { name, face }[], open: number, phase }  or 404
 *   GET  /api/tables/:code/socket           -> WebSocket
 */
export interface CreateTableResponse { code: string }
export interface TablePeek { seats: { name: string; face: Face }[]; open: number; phase: Phase }
