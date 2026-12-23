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
    leftTable: (name: string) => `${name} left the table`,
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
      seconds: (n: number) => `${n} seconds`,
    },
  },

  /** Showdown, bonuses, scoop, foul. */
  showdown: {},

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
