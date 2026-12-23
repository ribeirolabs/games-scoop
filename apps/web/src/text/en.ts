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
  arrange: {
    set: 'Set hand',
    setBoth: 'Set both hands',
    edit: 'Edit hand',
    byRank: 'Sort by rank',
    bySuit: 'Sort by suit',
    clear: 'Clear table',
    byRankShort: 'By rank',
    bySuitShort: 'By suit',
    clearShort: 'Clear',
    guide: 'Points guide',
    guideShort: 'Points',
    hint: 'Drag the cards up, or tap them',
    setTag: 'Set',
    away: 'Away',
    place: ['1st', '2nd', '3rd', '4th'],
    placed: (n: number) => `${n} of 13`,
    hand: (n: number) => `Hand ${n}`,
    left: (n: number) => (n === 0 ? 'All cards placed' : n === 1 ? '1 card left' : `${n} cards left`),
    waitingFor: (names: string) => `Waiting for ${names}`,
    waitingForYou: (one: string | null) => `${one ?? 'Everyone'} is waiting for you`,
    everyoneSet: 'Everyone is set',
    lostSignal: (name: string) => `${name} lost signal`,
    seatHeld: (time: string) => `Seat held for ${time}`,
    timeUp: 'Time’s up',
    isSet: 'Your hand is set',
    canChange: (names: string, many: boolean) => `You can still change it while ${names} ${many ? 'are' : 'is'} arranging.`,
    and: (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`),

    /** Read aloud, never seen. */
    aloud: {
      suits: { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' },
      card: (rank: string, suit: string) => `${rank} of ${suit}`,
      table: 'Card table',
      board: (n: number, of: number) => (of > 1 ? `Table, hand ${n}` : 'Table'),
      yourHand: (n: number) => `Your hand, ${n} ${n === 1 ? 'card' : 'cards'}`,
      spot: (row: string, n: number, card: string | null) => `${row} ${n}, ${card ?? 'empty'}`,
      how: 'Arrow keys move around. Enter picks up a card, then choose where it goes. Enter twice sends a card to the next free spot, or back to your hand. Escape puts it down.',
      others: 'Other players',
      player: (name: string, points: string, state: string) => `${name}, ${points} points, ${state}`,
      timeLeft: (minutes: number, seconds: number) => `${minutes ? `${minutes} min ` : ''}${seconds} s left`,
      picked: (card: string) => `${card} picked up`,
      putDown: (card: string) => `${card} put down`,
      nowAt: (card: string, where: string) => `${card} to ${where}`,
      swapped: (card: string, where: string, other: string) => `${card} to ${where}, swapped with ${other}`,
      toHand: (card: string) => `${card} back in your hand`,
      noRoom: 'No free spot here',
      sorted: { rank: 'Sorted by rank', suit: 'Sorted by suit' },
      cleared: 'All cards back in your hand',
      hasSet: (name: string) => `${name} is set`,
      isAway: (name: string) => `${name} is away`,
      noSignal: 'no signal',
      seconds: (n: number) => `${n} seconds`,
    },
  },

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
