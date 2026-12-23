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
  showdown: {
    label: 'The showdown. Hold anywhere on the table to speed it up.',
    hold: 'Hold to speed up',
    match: (total: string) => `Match ${total}`,
    tie: 'Tie',
    foul: 'Foul',
    late: 'Time’s up',
    satOut: 'Sat out',
    topBeatsMiddle: 'Your top beats your middle',
    middleBeatsBottom: 'Your middle beats your bottom',
    notPlaced: 'Not every card was placed',
    /** On your label when a hand pays extra. */
    bonus: (hand: string, points: string, each: boolean) => `${hand}  ${points}${each ? ' each' : ''}`,
    scoop: 'Scoop!',
    scooped: 'Scooped!',
    /** For screen readers. */
    say: {
      and: 'and',
      points: (n: number) => (n ? `You ${n > 0 ? 'win' : 'lose'} ${Math.abs(n)} ${Math.abs(n) === 1 ? 'point' : 'points'}.` : 'No points.'),
      hand: (name: string, hand: string, bonus: number) => `${name}: ${hand}${bonus ? `, bonus ${bonus}` : ''}.`,
      youFoul: (reason: string) => `You fouled. ${reason}.`,
      youLate: 'You ran out of time. That is a foul.',
      foul: (name: string) => `${name} fouled.`,
      late: (name: string) => `${name} ran out of time. That is a foul.`,
      scoop: (names: string) => `Scoop! You won all three rows from ${names}.`,
      wholeTable: 'Scoop! You won all three rows from the whole table.',
      scooped: (names: string) => `Scooped. You lost all three rows to ${names}.`,
      end: (round: number, match: number) => `Round over. ${round > 0 ? 'Plus ' : round < 0 ? 'Minus ' : ''}${Math.abs(round)} for the round. ${match < 0 ? 'Minus ' : ''}${Math.abs(match)} for the match.`,
      youSatOut: 'Round over. You sat this one out.',
      theirEnd: (name: string, points: number) => `${name}: ${points < 0 ? 'minus ' : ''}${Math.abs(points)}.`,
    },
  },

  /** Standings and match end. */
  standings: {},

  /** Home, tables, waiting room, how to play, settings. */
  menus: {},

  /** Lost signal and errors. */
  signal: {},

  /** One hand, two hands, records. */
  solo: {},
};
export type Text = typeof en;
