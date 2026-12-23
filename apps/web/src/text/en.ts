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
  standings: {
    after: (round: number, rounds: number) => `After round ${round} of ${rounds}`,
    roundOf: (round: number, rounds: number) => `Round ${round} of ${rounds}`,
    total: 'Total',
    won: 'Round won',
    lost: 'Round lost',
    even: 'Even round',
    satOutTitle: 'You sat out',

    rows: 'Rows',
    bonus: 'bonus',
    scoop: 'scoop',
    theyFouled: 'Fouled',
    youFouled: 'You fouled',
    theyRanOut: 'Ran out of time',
    youRanOut: 'You ran out of time',
    bothFouled: 'You both fouled',
    theySatOut: 'Sat out, no points',
    youSatOut: 'You sat out, no points',
    satOut: 'Sat out',

    hold: 'Hold to speed up',
    ready: 'Ready',
    noSignal: 'No signal',
    away: 'Away',
    returning: 'Back next round',
    /** Where the longer one does not fit. */
    returningShort: 'Returning',

    next: (round: number) => `Ready for round ${round}`,
    toPodium: 'See who takes the table',
    youAreReady: 'You are ready',
    waitingFor: (name: string) => `Waiting for ${name}`,
    waitingForMany: (n: number) => `Waiting for ${n} players`,
    waitingForYou: 'Waiting for you',
    everyoneReady: 'Everyone is ready',
    paused: 'Paused. Waiting for someone to come back',
    youAreAway: 'You are away',
    youAreReturning: 'You are in from the next round',

    you: 'You',
    youTake: 'take the table',
    takes: 'takes the table',
    share: 'share the table',
    shares: 'shares the table',
    everyone: 'Everyone',
    three: 'Three players',
    and: (a: string, b: string) => `${a} and ${b}`,
    playAgain: 'Play again',
    leave: 'Leave',
    waitingForHost: 'Waiting for the host to start another',

    /** Read out by screen readers. */
    aloud: {
      place: 'Place',
      player: 'Player',
      round: 'This round',
      note: 'Note',
      final: 'Final standings',
      againstYou: 'You against each player',
      timeLeft: 'Time left',
      summary: (title: string, points: string, place: number, total: string) => `${title}, ${points}. You are in place ${place} with ${total}.`,
    },
  },

  /** Home, tables, waiting room, how to play, settings. */
  menus: {},

  /** Lost signal and errors. */
  signal: {},

  /** One hand, two hands, records. */
  solo: {},
};
export type Text = typeof en;
