/**
 * Everything that crosses the wire. The client draws what it is told; the server decides.
 * Other players' cards appear in one place only: `Showdown`. Open face has a second: `SeatView.board`, the cards they have set for good.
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
  /** Out of the game for now: the held minute ran out, or they left. Greyed out, not dealt in, nobody waits for them. */
  away: boolean;
  /** Away, but has pressed "I'm back". Dealt in next round. */
  returning: boolean;
  /** Ready to start, or ready for the next round. */
  ready: boolean;
  /** Has set their hand this round. */
  set: boolean;
  /** How many cards they have placed. Never which. */
  placed: number;
  /** Match points, up to and including the last settled round. */
  total: number;
  /** Open face, while it is played: the cards they have set, in their places. All empty for someone in Fantasyland, whose hand is a secret. Not there at any other time. */
  board?: Spots;
  /** Plays this hand of open face in Fantasyland. */
  fantasy?: boolean;
  /** Gave up this hand of open face, which is a foul. */
  gaveUp?: boolean;
}

/** Your hand of open face. `dealt` in `MyHand` is then what is on your board for good and, in your turn, the cards that came with it. */
export interface OpenHand {
  /** From 0. While you wait for your next one it is already that one. */
  turn: number;
  /** null while it is open whether there will be an extra turn. */
  turns: number | null;
  /** How many of the cards that came this turn are to be placed: `least` at least, `place` at most. */
  place: number;
  least: number;
  /** On the board for good. */
  fixed: Card[];
}
/** The round of open face everyone is in. */
export interface OpenRound {
  /** Another number for every deal at this table: a round that is called off is dealt again under its old number. */
  deal: number;
  dealer: SeatIndex;
  /** Whose turn it is. null when only players in Fantasyland are still busy. The deadline is theirs. */
  turn: SeatIndex | null;
}

/** What you know that nobody else does. */
export interface MyHand {
  /** 13 or more. Only 13 can be placed. */
  dealt: Card[];
  /** Your last arrangement the server has, so you can come back to it. */
  spots: Spots;
  /** Open face only. */
  open?: OpenHand;
}

/** The end of a round, sent when nobody can change anything any more. */
export interface Showdown {
  /** Seats in the same order as `result.players` and both sides of `result.pairs`. */
  seats: SeatIndex[];
  /** The 13 placed. null for a player who did not fill every spot. */
  rows: (Rows | null)[];
  result: RoundResult;
  /** Match points before this round, same order. */
  before: number[];
  /** Open face: whose next hand is in Fantasyland. */
  fantasy?: SeatIndex[];
}

/** Who did something most. More than one seat when they are level. */
export interface Fact { seats: SeatIndex[]; value: number }
/** What stood out in a finished match. A fact is null when nobody has it. */
export interface MatchFacts {
  /** The most points in one round. */
  bestRound: Fact | null;
  /** Bonus points added up over the match. */
  mostBonus: Fact | null;
  /** Running out of time while connected is a foul. Being away is not. */
  mostFouls: Fact | null;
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
  /** When this phase ends by itself. Server time, ms. null in `standings`: stopped, with too few players to go on. */
  deadline: number | null;
  /** During `arranging` in open face. */
  open?: OpenRound;
  /** During `arranging`, if you were dealt in. */
  hand: MyHand | null;
  /** From `showdown` until the next deal. null in `standings` when the round was called off; `round` is then the last one that counted. */
  showdown: Showdown | null;
  /** In `finished` only. */
  facts: MatchFacts | null;
}

export type ClientMessage =
  /** Always first. A token you got before gives you the same seat back. */
  | { type: 'hello'; version: number; token: string | null; name: string; face: Face; /** Knows open face. A game from before it cannot sit at such a table. */ open?: boolean }
  | { type: 'ready'; ready: boolean }
  /** Waiting room, host only. */
  | { type: 'settings'; settings: TableSettings }
  | { type: 'start' }
  /** Sent lightly throttled while you arrange. */
  | { type: 'arrange'; round: number; spots: Spots; /** Open face: which of your turns, so that a late one is not taken for the next. */ turn?: number }
  /** In open face, the end of your turn. It cannot be taken back, except in Fantasyland. */
  | { type: 'set'; round: number; spots: Spots; turn?: number }
  /** Open face: ends your hand as a foul, in your turn or not. It cannot be taken back. */
  | { type: 'give-up'; round: number }
  /** Take a set hand back, while someone is still arranging. */
  | { type: 'edit'; round: number }
  /**
   * Finished watching the showdown, or the standings. `phase` says which, so a late one is not taken for the other.
   * The client in src/net fills it in with the phase on screen.
   */
  | { type: 'next'; round: number; phase?: 'showdown' | 'standings' }
  /** "I'm back", from someone who is away. They are dealt in next round. */
  | { type: 'back' }
  /** To the final standings, from the only player left while the match is stopped. Ignored at any other time. */
  | { type: 'end' }
  /** Away at once, without the held minute. */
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

/** Plain text, not JSON, sent now and then to show there is still signal. The host can answer it without waking the table. */
export const STILL_HERE = 'ping';
export const STILL_HERE_ANSWER = 'pong';

/**
 * HTTP, next to the socket:
 *   POST /api/tables          { settings }  -> { code }
 *   GET  /api/tables/:code                  -> TablePeek  or 404
 *   GET  /api/tables/:code/socket           -> WebSocket
 */
export interface CreateTableResponse { code: string }
export interface TablePeek {
  seats: { name: string; face: Face }[];
  /** Seats a new player could take now. 0 once the match has started. */
  open: number;
  phase: Phase;
  /** null while nobody is seated. */
  host: { name: string; face: Face } | null;
  settings: TableSettings;
}
