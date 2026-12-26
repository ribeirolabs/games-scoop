/**
 * The seams between parts built separately. Agree with the main session before changing one.
 * Each part exports a React component that fills its parent and takes exactly these props.
 */
import type { ClientMessage, ErrorCode, Face, MatchFacts, SeatIndex, SeatView, Showdown, TableView } from '@scoop/protocol';
import type { Mode } from '@scoop/player';
import type { Cards, Special, Spots, TableSettings } from '@scoop/rules';
import type { Card } from 'poker-hands';
import type { Picked, Use } from './solo/sleeve.ts';
import type { Earned } from './xp/xp.ts';

/** A solo run so far. Finished hands only. A round of two hands counts as one. */
export interface SoloRun {
  /** Points of each finished hand, in order. The next one is on the table. */
  done: number[];
  /** Hands in a whole run. */
  of: number;
  total: number;
  /** Records, null while there is none. `bestOne` is a single hand, or a round of two. */
  bestOne: number | null;
  bestRun: number | null;
  /** Open face: hands in a row without a foul. From two on it stands where the best run does. */
  streak?: number;
}

/** The cards still in the hand, left to right, and what they were last sorted by. */
export interface HandOrder { cards: Card[]; sort: 'rank' | 'suit' | null }

/** The special cards at the table. */
export interface TableSleeve {
  /** Whose points these are: the edge goes on from where it was. */
  runId: string;
  /** Points of the run at which one is won. */
  marks: readonly number[];
  /** What the run had before its last hand. */
  before: number;
  held: readonly { card: Special; use: Use }[];
  /** The last one was just won, and falls into the corner. */
  fresh: boolean;
  /** The lights were down until now. */
  dusk: boolean;
  /** Double or nothing lies on this hand. */
  double: boolean;
  /**
   * A mark was passed, and no hand is dealt yet: only the table, laid out for this many cards. `onMark` hears where the points
   * go past it, in pixels of the page.
   */
  between?: number | undefined;
  onMark?(x: number, y: number): void;
  onSwap(at: number, cards: readonly Card[]): void;
  onPlay(at: number): void;
  /** Open face: what its cards are about now, and what plays one. */
  open?: { leftOut: readonly Card[]; lastTurn: readonly Card[]; onPlay(at: number, picked: Picked): void } | undefined;
}

/** One turn of open face. */
export interface OpenTable {
  /** From 0. */
  turn: number;
  /** null while it is open whether there will be an extra turn. */
  turns: number | null;
  /** How many of the cards that came this turn are to be placed: `least` at least, `place` at most. */
  place: number;
  least: number;
  /** On the board for good. */
  fixed: Card[];
  fantasy: boolean;
  /** Ended as a foul, by the player. The others go on. */
  gaveUp?: boolean | undefined;
  /** With friends: everyone's set cards are on the table, in `others`. */
  round?: { deal: number; dealer: SeatIndex; /** Whose turn it is. null when only Fantasyland is left. */ turn: SeatIndex | null; you: SeatIndex };
}

/** src/table/ArrangeScreen.tsx: the deal, dragging, the clock, setting, waiting for others. Buttons included. */
export interface ArrangeProps {
  /** Changes for each new deal. The same id coming back means carry on without dealing again. */
  dealId: string;
  /** 13 cards or more, or twice that with two boards. Each board takes 13, and the others stay in the hand. */
  dealt: Card[];
  /** One board, or two for the solo mode. Read when `dealId` changes; after that the screen owns the arrangement. */
  boards: [Spots] | [Spots, Spots];
  /** A hand left earlier, even days ago: it lies as it was, and is not dealt again. Read when `dealId` changes. */
  hand?: HandOrder | undefined;
  /**
   * Open face. `dealt` is then what is on the board and what came this turn, and grows with each one. The same `dealId`
   * for the whole hand: another `turn` brings the new cards in, and takes what was left over away.
   */
  open?: OpenTable | undefined;
  /** When the clock ends, on this device's own Date.now(). null without a clock, as in solo: nothing of it is drawn, and time never runs out. */
  deadline: number | null;
  /** Whole clock, in seconds, for how much of the rim is left. Only means something with a `deadline`. */
  clock?: number;
  isSet: boolean;
  me: { name: string; face: Face; total: number };
  /** Everyone else, in turn order after you. Empty when alone. */
  others: SeatView[];
  /** Shown above the table, such as "Round 4 of 10". */
  heading: string;
  /** The same on the table, where there is little room: "Round 4/10". `longest` is how many letters it gets by the end, so that its size does not change on the way. */
  short: { heading: string; longest: number };
  /**
   * Alone, with special cards: where the line of text and the button begin, in screen pixels from the left edge, so 12 with none in the
   * corner. On a computer and a phone on its side any number makes room under the board, for the whole run.
   * Left out, there are no special cards. May change at any time.
   */
  barFrom?: number | undefined;
  /** Alone: how the run is going. */
  run?: SoloRun;
  /** Alone, with special cards. Goes with `barFrom`. */
  sleeve?: TableSleeve | undefined;
  /** Open face, while the hand can still be given up. The table asks first. */
  onGiveUp?: (() => void) | undefined;
  /** Every change, unthrottled. */
  onArrange(boards: Spots[]): void;
  /** The deal has begun, or the cards in the hand changed. */
  onHand?(hand: HandOrder): void;
  onSet(boards: Spots[]): void;
  /** Leave out when a set hand cannot be taken back. */
  onEdit?(): void;
  /** The menu: points guide, settings, the way out. Goes over the game, which does not stop for it. */
  onMenu(): void;
}

/** src/show/ShowdownScreen.tsx: rows turning, bonuses, scoop, scooped, whole table, foul. Always ends on the server's numbers. */
export interface ShowdownProps {
  showdown: Showdown;
  seats: SeatView[];
  you: SeatIndex;
  onDone(): void;
}

/** src/show/StandingsScreen.tsx: between rounds. */
export interface StandingsProps {
  showdown: Showdown;
  seats: SeatView[];
  you: SeatIndex;
  round: number;
  rounds: number;
  /** On this device's own Date.now(). */
  deadline: number | null;
  /** What your hand gave in experience, for the corner. */
  earned?: Earned | null;
  onNext(): void;
}

/** src/show/MatchEndScreen.tsx: the podium. */
export interface MatchEndProps {
  seats: SeatView[];
  you: SeatIndex;
  /** null when there is nothing to tell. */
  facts: MatchFacts | null;
  /** The same for winning the match. */
  earned?: Earned | null;
  /** What your last hand gave, in case you never got to the standings that show it. */
  late?: Earned | null;
  /** Host only. */
  onPlayAgain?(): void;
  onHome(): void;
}

/** src/solo/SoloGame.tsx: every solo mode, start to finish. */
export interface SoloProps {
  mode: Mode;
  /** For each hand on the table. */
  cards: Cards;
  onHome(): void;
  /** The menu: points guide, settings, the way out. Goes over the game, which does not stop for it. */
  onMenu(): void;
}

/** src/net/client.ts: one table, over one socket that reconnects by itself. */
export type Link = 'connecting' | 'open' | 'lost' | 'closed';
export interface TableState {
  link: Link;
  view: TableView | null;
  /** Add to a server time to get this device's time. */
  clockOffset: number;
  error: ErrorCode | null;
}
export interface TableClient {
  state(): TableState;
  /** Returns how to stop listening. Works with useSyncExternalStore. */
  subscribe(listener: () => void): () => void;
  send(message: ClientMessage): void;
  /** Try again right now instead of waiting for the next attempt. For the "Try now" button. */
  retry?(): void;
  close(): void;
}
/** What src/net/index.ts exports. `online` is false when the build has no server, as on GitHub Pages. */
export interface Net {
  online: boolean;
  createTable(settings: TableSettings): Promise<string>;
  /** null when there is no such table. */
  peekTable(code: string): Promise<import('@scoop/protocol').TablePeek | null>;
  joinTable(code: string, me: { name: string; face: Face }): TableClient;
}
