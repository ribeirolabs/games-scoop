/** Every number someone might want to tune, in one place. */
export const ROUNDS_OPTIONS = [5, 10, 20] as const;
export const CLOCK_OPTIONS = [60, 90, 120] as const; // seconds
export const SEATS_OPTIONS = [2, 3, 4] as const;

export interface TableSettings {
  rounds: (typeof ROUNDS_OPTIONS)[number];
  clock: (typeof CLOCK_OPTIONS)[number];
  seats: (typeof SEATS_OPTIONS)[number];
  bonuses: boolean;
}
export const DEFAULT_SETTINGS: TableSettings = { rounds: 10, clock: 90, seats: 4, bonuses: true };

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
export const SOLO_CLOCK = { one: 90, two: 150 } as const;
export const SOLO_RUN = { one: 10, two: 5 } as const;

export const POINTS = { row: 1, scoop: 3, foul: 6 } as const;
