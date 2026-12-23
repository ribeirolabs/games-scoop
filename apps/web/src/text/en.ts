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
  signal: {},

  /** One hand, two hands, records. */
  solo: {
    points: (n: number) => (n === 1 ? '1 point' : `${n} points`),
    /** Above the table. */
    heading: { one: (n: number, of: number) => `Hand ${n} of ${of}`, two: (n: number, of: number) => `Round ${n} of ${of}` },
    note: (run: number, best: number | null) => (best === null ? `Run ${run}` : `Run ${run}, best ${best}`),

    // After a hand
    foul: 'Foul',
    foulWhy: 'A row beats the one below it. No points.',
    /** Short, for a board next to another. */
    timeUp: 'Time’s up',
    timeWhy: 'Cards still in hand. No points.',
    newBest: { one: 'A new best hand', two: 'A new best round' },
    beatBy: (points: number, by: number) => {
      const words = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
      return `${points} points, ${words[by] ?? by} more than your old best`;
    },
    first: 'Your first. Something to beat.',
    nothing: 'No foul, but nothing that pays.',
    toBeat: (best: number) => `Your best is ${best}`,
    yours: 'Yours',
    hand: (n: number) => `Hand ${n}`,
    next: { one: 'Next hand', two: 'Next round' },
    seeRun: 'End of the run',
    home: 'Home',

    // The best those cards could do
    showBest: 'Show the best these cards could do',
    showBestShort: 'Show the best',
    showYours: 'Show yours',
    looking: 'Working it out',
    noBest: 'Could not work it out',
    best: 'Best',
    bestPoints: (n: number) => `The best was ${n}`,
    bestMissed: (by: number) => (by === 1 ? 'One point was left on the table' : `${by} points were left on the table`),
    bestSame: 'You found it. Nothing beats that.',
    /** When a better one could not be ruled out. */
    bestAtLeast: (n: number) => `At least ${n}`,
    bestUnsure: 'The best we found. There may be better.',

    // Numbers
    records: 'Records',
    bestHand: 'Best hand',
    bestRun: 'Best run',
    bestRound: 'Best round',
    average: { one: 'Average hand', two: 'Average round' },
    clean: { one: 'Hands without a foul', two: 'Rounds without a foul' },
    outOf: (n: number, of: number) => `${n} of ${of}`,
    runAfter: { one: (n: number) => `Run after ${n === 1 ? '1 hand' : `${n} hands`}`, two: (n: number) => `Run after ${n === 1 ? '1 round' : `${n} rounds`}` },
    bestRunIs: (n: number) => `Best run is ${n}`,
    bestRoundIs: (n: number) => `Best round is ${n}`,
    bar: { one: (n: number, points: number) => `Hand ${n}: ${points}`, two: (n: number, points: number) => `Round ${n}: ${points}` },

    // End of a run
    runOver: 'Run over',
    newBestRun: 'A new best run',
    runTotal: { one: (n: number) => `${n} hands`, two: (n: number) => `${n} rounds` },
    bestOfRun: { one: 'Best hand this run', two: 'Best round this run' },
    again: 'New run',

    // For screen readers
    boardAfter: 'Your cards after the hand',
    runPicture: 'The end of the run',
    row: (row: string, hand: string, points: number, cards: string) => `${row}: ${hand}, ${points === 1 ? '1 point' : `${points} points`}. ${cards}`,
    card: (rank: string, suit: string) => `${rank} of ${suit}`,
    suits: { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' },
  },
};
export type Text = typeof en;
