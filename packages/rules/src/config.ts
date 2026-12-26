/** Every number someone might want to tune, in one place. */
export const ROUNDS_OPTIONS = [5, 10, 20] as const;
/** Seconds for each hand: any whole number of steps from `min` to `max`. */
export const CLOCK = { min: 30, max: 300, step: 15 } as const;
export const SEATS_OPTIONS = [2, 3, 4] as const;
/** Cards to choose from. 13 are placed, the rest are not used. */
export const CARDS_OPTIONS = [13, 15, 17] as const;
export type Cards = (typeof CARDS_OPTIONS)[number];
/** What everything had before there was a choice: stored tables, older clients, solo runs and records. */
export const CARDS_BEFORE: Cards = 13;

export interface TableSettings {
  rounds: (typeof ROUNDS_OPTIONS)[number];
  /** Seconds. See `isClock`. */
  clock: number;
  seats: (typeof SEATS_OPTIONS)[number];
  bonuses: boolean;
  /** The most each player gets. One deck may not stretch that far: see `cardsEach`. */
  cards: Cards;
  /** Open face, a few cards at a time. `clock` and `cards` then mean nothing. */
  open: boolean;
  /** Seconds for each turn of open face. See `isTurnClock`. */
  turn: number;
}
export const DEFAULT_SETTINGS: TableSettings = { rounds: 10, clock: 90, seats: 4, bonuses: true, cards: 15, open: false, turn: 30 };

export const isClock = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= CLOCK.min && (value as number) <= CLOCK.max && (value as number) % CLOCK.step === 0;

/**
 * Open face with friends is built and tested, and waits for Igor's yes: they play it alone first. While this is false no
 * table can be set to it, neither in the menus nor by asking the server. true turns it on everywhere.
 */
export const OPEN_WITH_FRIENDS: boolean = false;

/** Seconds for one turn of open face: a few cards, so much less than a whole hand. */
export const TURN_CLOCK = { min: 15, max: 90, step: 5 } as const;
export const isTurnClock = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= TURN_CLOCK.min && (value as number) <= TURN_CLOCK.max && (value as number) % TURN_CLOCK.step === 0;
/** Someone in Fantasyland arranges while the others take their turns. When those are done, this many turns are left. */
export const FANTASY_TURNS = 3;

const DECK_SIZE = 52;
/** What a round really deals to each. Four players share one deck, so they get 13 whatever the setting. */
export const cardsEach = ({ cards = CARDS_BEFORE }: { cards?: number }, players: number): number => Math.min(cards, Math.floor(DECK_SIZE / players));

/** After losing signal. Then the player is away until they press "I'm back". */
export const SEAT_HELD_SECONDS = 60;
/** With fewer players than this, the match pauses until someone is back. */
export const MIN_PLAYERS = 2;
/**
 * How long the slowest player can hold up the others after a round. Everyone pressing on ends it sooner.
 * The standings take a while to play out, and are read after that.
 */
export const SHOWDOWN_SECONDS = 60;
export const STANDINGS_SECONDS = 45;
export const SOLO_RUN = { one: 10, two: 5, open: 10, sleeve: 10, opensleeve: 10 } as const;

/** Open face alone: what the first, second, third hand in a row without a foul adds to the run. The last one goes for every hand after it. A first guess. */
export const STREAK = [0, 2, 3, 4, 5] as const;
export const streakPays = (inARow: number): number => (inARow > 0 ? STREAK[Math.min(inARow, STREAK.length) - 1]! : 0);

export const POINTS = { row: 1, scoop: 3, foul: 6 } as const;
