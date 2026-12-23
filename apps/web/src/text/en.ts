/**
 * Every word the player reads. Short, plain, dry.
 * Each part of the game has its own section: add to yours, leave the others alone.
 */
export const en = {
  title: 'Scoop',
  common: { back: 'Back', you: 'You' },

  /** Card and row names. */
  cards: {
    rows: ['Top', 'Middle', 'Bottom'],
    /** By value: 2 to 14. */
    ranks: { 2: 'twos', 3: 'threes', 4: 'fours', 5: 'fives', 6: 'sixes', 7: 'sevens', 8: 'eights', 9: 'nines', 10: 'tens', 11: 'jacks', 12: 'queens', 13: 'kings', 14: 'aces' } as Record<number, string>,
    rank: { 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' } as Record<number, string>,
    high: (one: string) => `${one} high`,
    pair: (many: string) => `Pair of ${many}`,
    twoPairs: 'Two pairs',
    three: (many: string) => `Three ${many}`,
    straight: 'Straight',
    flush: 'Flush',
    fullHouse: 'Full house',
    four: (many: string) => `Four ${many}`,
    straightFlush: 'Straight flush',
    royalFlush: 'Royal flush',
  },

  /** Arranging, clock, waiting for others. */
  arrange: {},

  /** Showdown, bonuses, scoop, foul. */
  showdown: {},

  /** Standings and match end. */
  standings: {},

  /** Home, tables, waiting room, how to play, settings. */
  menus: {},

  /** Lost signal and errors. */
  signal: {
    /** By the code in `TableState.error` or `NetError.code`. */
    errors: {
      'no-table': 'No table with that code.',
      full: 'That table is full.',
      started: 'That match has already started.',
      'bad-message': 'Something went wrong. Try again.',
      'not-allowed': 'You can’t do that right now.',
      'too-many-tries': 'Too many tries. Wait a minute.',
      'old-version': 'There is a newer version. Reload the page.',
      'no-signal': 'No signal. Check your connection.',
    },
    /** The link is `closed` with no error, and the player did not leave. */
    elsewhere: 'This seat is open on another screen.',
  },

  /** One hand, two hands, records. */
  solo: {},
};
export type Text = typeof en;
