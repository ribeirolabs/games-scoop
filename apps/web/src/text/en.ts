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
    reset: 'Reset',
    resetBoth: 'Reset both',
    askReset: 'Reset the table?',
    askResetBoth: 'Reset both hands?',
    keep: 'Keep',
    /** Cards from the hand are selected, with every spot filled. */
    hintSwap: { tap: 'Tap a card or a row to swap', click: 'Click a card or a row to swap' },
    /** Cards on the table are selected. This is where the hand is. */
    hintBack: { tap: 'Tap here to take back', click: 'Click here to take back' },
    hintReset: 'Hold the table to reset',
    fill: 'Fill the rest',
    hint: { tap: 'Drag the cards up, or tap them', click: 'Drag the cards up, or click them' },
    /** The first cards are selected. Never which row. */
    hintRow: { tap: 'Then tap any row', click: 'Then click any row' },
    setTag: 'Set',
    away: 'Away',
    place: ['1st', '2nd', '3rd', '4th'],
    placed: (n: number) => `${n} of 13`,
    /** What lies in a row, and never more than that. Not which kings: those are in sight. */
    made: { 'high-card': 'High card', pair: 'Pair', 'two-pairs': 'Two pairs', 'three-of-a-kind': 'Three of a kind', straight: 'Straight', flush: 'Flush', 'full-house': 'Full house', 'four-of-a-kind': 'Four of a kind', 'straight-flush': 'Straight flush' },
    hand: (n: number) => `Hand ${n}`,
    /** Counts empty spots, not cards in the hand: some of those are never placed. */
    toPlace: (n: number) => (n === 1 ? '1 card to place' : `${n} cards to place`),
    allPlaced: (leftOut: number) => (leftOut === 0 ? 'All cards placed' : `All placed, ${leftOut} left out`),
    waitingFor: (names: string) => `Waiting for ${names}`,
    waitingForYou: (one: string | null) => `${one ?? 'Everyone'} is waiting for you`,
    everyoneSet: 'Everyone is set',
    lostSignal: (name: string) => `${name} lost signal`,
    seatHeld: (time: string) => `Seat held for ${time}`,
    timeUp: 'Time’s up',
    isSet: 'Your hand is set',
    canChange: (names: string, many: boolean) => `You can still change it while ${names} ${many ? 'are' : 'is'} arranging.`,
    and: (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`),

    /** Alone: the chalkboard, and its short line on a phone. */
    run: {
      twoHands: 'Two hands',
      thisRun: 'This run',
      unit: { one: 'Hand', two: 'Round' },
      nth: (n: number, of: number) => `${n} of ${of}`,
      bestOne: { one: 'Best hand', two: 'Best round' },
      bestRun: 'Best run',
      /** On the table, under the points: the best run, or the best round of two. */
      best: (n: number) => `Best ${n}`,
      none: 'None',
      short: (run: number, best: number | null) => (best === null ? `Run ${run}` : `Run ${run}, best ${best}`),
      shortStreak: (run: number) => `Run ${run},`,
      finished: { one: 'Finished hands', two: 'Finished rounds' },
      points: { one: (n: number, points: number) => `Hand ${n}: ${points}`, two: (n: number, points: number) => `Round ${n}: ${points}` },
    },

    /** Read aloud, never seen. */
    aloud: {
      suits: { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' },
      card: (rank: string, suit: string) => `${rank} of ${suit}`,
      table: 'Card table',
      board: (n: number, of: number) => (of > 1 ? `Table, hand ${n}` : 'Table'),
      yourHand: (n: number) => `Your hand, ${n} ${n === 1 ? 'card' : 'cards'}`,
      spot: (row: string, n: number, card: string | null) => `${row} ${n}, ${card ?? 'empty'}`,
      /** A row and what is in it, also when that changes. */
      row: (row: string, name: string | null) => (name ? `${row}: ${name}` : row),
      noName: (row: string) => `${row}: no name`,
      how: 'Arrow keys move around. Enter selects a card, as many as you like. Then Enter on a row moves them there, and Enter in your hand takes them back. Escape puts them down.',
      back: 'Back to your hand',
      others: 'Other players',
      player: (name: string, points: string, state: string) => `${name}, ${points} points, ${state}`,
      timeLeft: (minutes: number, seconds: number) => `${minutes ? `${minutes} min ` : ''}${seconds} s left`,
      picked: (card: string, n: number) => (n > 1 ? `${card} selected, ${n} in all` : `${card} selected`),
      putDown: (card: string, n: number) => (n ? `${card} put down, ${n} selected` : `${card} put down`),
      nothing: 'Nothing selected',
      nowAt: (card: string, where: string) => `${card} to ${where}`,
      swapped: (card: string, where: string, other: string) => `${card} to ${where}, swapped with ${other}`,
      toHand: (card: string) => `${card} back in your hand`,
      manyTo: (n: number, row: string, out: number, left: number) => `${n} cards to ${row}${out ? `, swapped with ${out}` : ''}${left ? `, ${left} still selected` : ''}`,
      manyToHand: (n: number) => `${n} cards back in your hand`,
      sorted: { rank: 'Sorted by rank', suit: 'Sorted by suit' },
      filled: (n: number, leftOut: number) => `${n} ${n === 1 ? 'card' : 'cards'} placed, ${leftOut ? `${leftOut} left out` : 'your hand is empty'}`,
      cleared: 'Table reset, all cards back in your hand',
      hasSet: (name: string) => `${name} is set`,
      isAway: (name: string) => `${name} is away`,
      noSignal: 'no signal',
      seconds: (n: number) => `${n} seconds`,
    },
  },

  /** Open face: a few cards at a time, and a placed card stays. */
  open: {
    set: (n: number) => (n === 1 ? 'Set card' : 'Set cards'),
    /** `of` is null while it depends on this very turn. */
    turn: (n: number, of: number | null) => (of === null ? `Turn ${n}.` : `Turn ${n} of ${of}.`),
    /** Beside two special cards there is less room. */
    turnShort: (n: number, of: number | null) => (of === null ? '' : `${n}/${of}.`),
    fantasyland: 'Fantasyland',
    tooMany: (n: number) => (n === 1 ? 'One too many' : `${n} too many`),
    /** Place this many of the cards that came: "Place 2, 1 goes out", "Place 2 or all 3", "Place 3, 4 or all 5", "Place all 3". */
    asks: (least: number, most: number, came: number) => {
      if (came === 1) return 'Place it';
      if (least === most) return most === came ? `Place all ${came}` : `Place ${most}, ${came - most} ${came - most === 1 ? 'goes' : 'go'} out`;
      const some = Array.from({ length: most - least }, (_, i) => least + i).join(', ');
      return `Place ${some} or ${most === came ? 'all ' : ''}${most}`;
    },
    atLeast: (n: number) => (n === 1 ? 'At least 1 more' : `Place at least ${n}`),
    ready: (leftOut: number) => (leftOut === 0 ? 'Ready' : `Ready, ${leftOut} ${leftOut === 1 ? 'goes' : 'go'} out`),
    giveUp: 'Give up', askGiveUp: 'Give up this hand?', playOn: 'Play on', giveUpSay: 'It counts as a foul.', theyGaveUp: 'gave up', gaveUp: 'You gave up', gaveUpWhy: 'You gave up. No points.',
    takeBack: 'Take back', askReset: 'Take them back?',
    hintReset: 'Hold the table to take them back',
    /** Hands without a foul, one after the other. On the table, and after the hand. */
    streak: (n: number) => `${n} in a row`, streakPays: (n: number, points: number) => `${n} in a row without a foul: +${points}`,
    foulStreak: 'A row beats the one below it. Streak over.', gaveUpStreak: 'You gave up. Streak over.',
    /** Under a hand that opens it. */
    next: 'Next hand',
    /** On the dealer's name. */
    dealer: 'D',
    turnOf: (name: string) => `${name}’s turn`, waitFantasy: 'Waiting for Fantasyland',
    you: 'Your turn.',
    /** In the table settings and the waiting room: which form is played. */
    form: (players: number) => (players > 3 ? '1 card a turn' : '3 cards a turn'),
    formSay: (seats: number) => (seats > 3 ? 'Four players: 5 cards, then 1 at a time, all placed. With two or three: 3 at a time, place 2, leave 1 out.' : '5 cards, then 3 at a time: place 2 and leave 1 out. One player after the other.'),
    formNow: { pineapple: 'Three cards a turn now: place 2, leave 1 out.', tight: 'Three cards a turn now, and the first five all go down.', standard: 'Four players now, so one card a turn.' },
    toFantasy: (names: string) => `Fantasyland next: ${names}`,
    // Read aloud
    hasSet: (name: string, cards: string) => `${name}: ${cards}`, board: (row: string, cards: string) => `${row}: ${cards}`, noCards: 'empty',
    areSet: 'Cards set', stays: (card: string) => `set, ${card}`, nextAloud: 'The next hand is in Fantasyland',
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
    notPlaced: 'Not every spot was filled',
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
    toPodium: 'To the podium',
    seeHands: 'See the hands',
    closeHands: 'Close',
    youAreReady: 'You are ready',
    waitingFor: (name: string) => `Waiting for ${name}`,
    waitingForMany: (n: number) => `Waiting for ${n} players`,
    waitingForYou: 'Waiting for you',
    everyoneReady: 'Everyone is ready',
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

    bestRound: 'Best round',
    mostBonus: 'Most bonus points',
    mostFouls: 'Most fouls',
    /** When level players' names do not fit. */
    several: (n: number) => `${n} players`,

    /** Read out by screen readers. */
    aloud: {
      place: 'Place',
      player: 'Player',
      round: 'This round',
      note: 'Note',
      final: 'Final standings',
      againstYou: 'You against each player',
      hands: 'The hands',
      timeLeft: 'Time left',
      summary: (title: string, points: string, place: number, total: string) => `${title}, ${points}. You are in place ${place} with ${total}.`,
    },
  },

  /** Home, tables, waiting room, how to play, settings. */
  menus: {
    thirteen: 'Thirteen, in Chinese',
    home: {
      menu: 'Main menu',
      friends: 'Play with friends', join: 'Join a table', alone: 'Play alone', how: 'How to play', settings: 'Settings',
      soloOnly: 'This copy plays solo only.',
      profile: 'Your name and face',
      best: (points: number) => `Best hand ${points}`, bestWith: (points: number, cards: number) => `Best hand ${points}, ${cards} cards`,
    },
    table: {
      fresh: 'New table', yours: 'Your table', open: 'Open',
      rounds: 'Rounds', clock: 'Clock for each hand', turn: 'Clock for each turn', game: 'The game', atOnce: 'All at once', openFace: 'Open face', seats: 'Seats', bonuses: 'Bonus points', cards: 'Cards each',
      less: 'Less time', more: 'More time',
      clockAloud: (minutes: number, seconds: number) => [minutes && `${minutes} minute${minutes === 1 ? '' : 's'}`, seconds && `${seconds} seconds`].filter(Boolean).join(' '),
      on: 'On', off: 'Off',
      about: (minutes: number) => `About ${minutes} minutes at most`,
      create: 'Open the table', creating: 'Opening',
      settings: 'Table settings', done: 'Done',
      /** Under the number of cards. `limit` is what one deck gives each when every seat is taken. */
      cardsSay: (cards: number, seats: number, limit: number) => `${cards === 13 ? 'You place all 13.' : `You place 13 and leave ${cards - 13} out.`}${limit < cards ? ` With ${seats} players, everyone gets ${limit}.` : ''}`,
      taken: (seats: number) => `${seats} seats are taken.`,
    },
    who: { title: 'Who are you?', say: 'Your friends see this at the table.', name: 'Your name', placeholder: 'Type your name', face: 'Pick a face', next: 'Next', save: 'Save', cancel: 'Cancel' },
    faces: { marina: 'Red bun, glasses', teo: 'Orange hat, beard', bia: 'Dark bob, gold earrings', nina: 'Curly hair', rafa: 'Blond, moustache', dona: 'White hair, glasses', kenji: 'Headphones', you: 'Short dark hair' },
    join: {
      title: 'Join a table', code: 'Table code', find: 'Find the table', finding: 'Looking', sit: 'Sit down',
      where: 'The host has the code. With an invite link you skip this step.', whereShort: 'Ask whoever opened the table.',
      invited: (name: string) => `${name} invited you`, invitedByNobody: 'You are invited',
      table: (code: string) => `Table ${code}`,
      tableRounds: (code: string, rounds: number) => `Table ${code}, ${rounds} rounds`,
      noAccount: 'No account needed',
      shortCode: 'The code has 4 letters or numbers.', noName: 'Type a name first.',
    },
    lobby: {
      title: 'Waiting room', leave: 'Leave', code: 'Table code', copy: 'Copy invite link', copied: 'Link copied', copyFailed: 'Copy it by hand', share: 'Share',
      shareText: 'Thirteen cards, three rows. Sit down.',
      ready: 'Ready', getting: 'Getting ready', hostReady: 'Ready, your table', host: 'Ready, the host', openSeat: 'Open seat', lost: 'Lost signal',
      rounds: (rounds: number, clock: string) => `${rounds} rounds, ${clock} a hand`, roundsShort: (rounds: number, clock: string) => `${rounds} rounds, ${clock}`, turns: (rounds: number, clock: string) => `${rounds} rounds, ${clock} a turn`,
      cards: (each: number) => `${each} cards each`,
      /** The deck is short of the setting: with everyone here now, or once the last seats fill. */
      cardsNow: (each: number, players: number) => `${each} cards with ${players} players`,
      cardsLater: (each: number, full: number, seats: number) => `${each} cards, ${full} with ${seats} players`,
      bonuses: (on: boolean) => `Bonus points ${on ? 'on' : 'off'}`,
      twoOrMore: 'You can start with 2 or more players.',
      waitingFor: (name: string) => `Waiting for ${name}`, waitingForMany: (count: number) => `Waiting for ${count} players`, waitingForAnyone: 'Waiting for a friend',
      notReady: (name: string) => `Waiting for ${name} to be ready.`, everyone: 'Everyone is ready.', nobody: 'Nobody else is here yet.',
      start: 'Start the match', imReady: 'I’m ready', wait: 'Not ready yet', hostStarts: (name: string) => `${name} starts the match.`,
      sayReady: 'Say when you are ready.',
    },
    alone: {
      title: 'Play alone', start: 'Start a run', none: 'None yet', close: 'Close',
      one: 'One hand', two: 'Two hands', openFace: 'Open face',
      oneSay: 'All your cards at once.', twoSay: 'Two boards at the same time.', openSay: 'A few at a time. Once set, they stay.', openHow: 'How it works',
      runOf: { one: (hands: number) => `${hands} hands in a run.`, two: (rounds: number) => `${rounds} rounds in a run.` },
      bestHand: 'Best hand', bestRun: 'Best run', bestRound: 'Best round', lastRun: 'Last run',
      cards: 'Cards for each hand', cardsSay: (cards: number) => (cards === 13 ? 'You place all 13.' : `You place 13 and leave ${cards - 13} out.`),
      /** One hand with special cards. */
      sleeve: 'Up your sleeve',
      kind: 'Kind of run', plain: 'Plain', special: 'Special cards', plainSay: 'Just the deck.', specialSay: 'Win cards on the way. Each works once.',
      // A run that is still open
      at: { one: (n: number, of: number) => `hand ${n}/${of}`, two: (n: number, of: number) => `round ${n}/${of}` },
      carryOn: 'Carry on', carryOnAt: (at: string) => `Carry on, ${at}`,
      /** Under the name of a game. `cards` is null in open face, which has no choice of them. */
      open: (cards: number | null, special: boolean, at: string) => `${cards === null ? (special ? 'Special cards' : 'Plain') : `${cards} cards${special ? ', special' : ''}`}: ${at}`,
      openMany: (runs: number) => `${runs} runs open`,
      /** Said about a choice with an open run. The eye sees a small square. */
      openRun: 'open run',
      /** The big button: the game played last. */
      again: 'Same again', what: (name: string, cards: number | null, special: boolean) => `${name}${cards === null ? '' : `, ${cards} cards`}${special ? (cards === null ? ', special cards' : ', special') : ''}`,
      whatAt: (what: string, at: string) => `${what}. ${at[0]!.toUpperCase()}${at.slice(1)}`,
      reset: 'Reset solo records', resetAsk: 'Reset your solo records?', resetSay: 'Best hands, rounds and runs, with 13, 15 and 17 cards, with and without special cards, and in open face. This can’t be undone.',
      resetKeeps: 'A run in progress is kept.', keep: 'Keep them', resetYes: 'Reset',
    },
    how: {
      title: 'How to play', next: 'Next', points: 'See all the points', tryIt: 'Try a hand alone', step: (n: number) => `Step ${n}`,
      steps: [
        { title: 'Get your cards', say: 'Everyone gets 15 and places 13 of them, at the same time. Four players get 13 each. The host can change the number.' },
        { title: 'Make three hands', say: '3 cards on top, 5 in the middle, 5 at the bottom. Each row has to beat the one above, or you foul.' },
        { title: 'Compare row by row', say: 'Win a row, win a point from that player. Win all three and that is a scoop: 3 more points. Strong hands pay a bonus.' },
      ],
      which: 'The game', closed: 'All at once', open: 'Open face', special: 'Special cards',
      specialSay: (held: number) => `In a run alone, each mark you pass on the edge of the table lets you pick one of three, and one of those is blank. You can hold ${held === 2 ? 'two' : held}, and each works once.`,
      openSteps: [
        { title: 'Five cards first', say: 'Place at least three, in any row: 3 on top, 5 in the middle, 5 at the bottom. The rest is thrown away. A card you have set stays where it is.' },
        { title: 'Then three at a time', say: 'Place two and leave one out, until all 13 spots are full. Threw some of the first five away? Then there is one more turn. Alone, hands in a row without a foul pay extra.' },
        { title: 'Fantasyland', say: 'Queens or better on top, and no foul: your next hand comes all at once, 14 cards for 13 spots. Three of a kind on top or four at the bottom, and you stay. The points are the same as ever.' },
      ],
      comes: 'Three come', placed: 'two go down', out: 'one goes out',
      pair: 'Pair', straight: 'beaten by a straight', flush: 'beaten by a flush',
    },
    points: {
      title: 'Points guide', close: 'Close', hand: 'Hand', bonus: 'Bonus',
      row: 'per row won, against each player', scoop: 'more for a scoop (all three rows)', foul: 'to each player if you foul, no bonus',
      pairOf: (rank: string) => `Pair of ${rank}`, threeOf: (rank: string) => `Three ${rank}`,
      between: 'The ranks in between fall in between.',
      kinds: { 'three-of-a-kind': 'Three of a kind', straight: 'Straight', flush: 'Flush', 'full-house': 'Full house', 'four-of-a-kind': 'Four of a kind', 'straight-flush': 'Straight flush' } as Record<string, string>,
      royal: 'Royal flush',
    },
    settings: {
      title: 'Settings', pages: { you: 'You', cards: 'Cards', place: 'Place', sound: 'Sound and motion' },
      /** What is set now, under each line of the list. */
      youSay: 'Name, face, other devices', cardsSay: (back: string, four: boolean) => `${back}, ${four ? 'four' : 'two'} colours`,
      soundSay: (music: boolean, sound: boolean, less: boolean) => `${music && sound ? 'Music and sounds on' : music ? 'Music on, no card sounds' : sound ? 'Card sounds on, no music' : 'No sound'}${less ? ', less motion' : ''}`,
      nameAndFace: 'Name and face', noName: 'No name yet', change: 'Change',
      music: ['Music', 'Bass and brushes'], musicLevels: { off: 'Off', low: 'Low', medium: 'Medium', high: 'High' }, sound: ['Card sounds', 'Deals, swaps and the clock'], /** Under both, on an iPhone. */ soundOnPhone: 'Music and sounds play in silent mode, and stop other music.', vibration: ['Vibration', 'Phones only, last 10 seconds'],
      lessMotion: ['Less motion', 'No card flips or flicker'], fourColours: ['Four colours', 'A colour for each suit'],
      back: 'Card back', backs: { lattice: 'Keyhole', moon: 'Moonlit', palm: 'Palm court', harlequin: 'Harlequin', pinstripe: 'Pinstripe', bricks: 'Back wall', koi: 'Carp pond', bamboo: 'Bamboo', deco: 'Matinee', cat: 'House cat', thirteen: 'Thirteen' },
      room: 'Place', rooms: { 'back-room': 'The back room', 'night-train': 'Night train', laundromat: 'Laundromat', 'mountain-hut': 'Mountain hut', aquarium: 'Aquarium', 'ships-cabin': 'Ship’s cabin', 'projection-booth': 'Projection booth', rooftop: 'Rooftop' },
    },
    leave: { title: 'Leave the table?', waiting: 'Your seat goes to whoever sits down next.', playing: 'The game goes on without you. The same link brings you back.',
      /** You are one of the last two, or the last one. */
      lastTwo: 'That leaves one player, so the game stops. The same link brings you back.', stopped: 'The same link brings you back.', stay: 'Stay', go: 'Leave' },
    game: { round: (round: number, rounds: number) => `Round ${round} of ${rounds}`, roundShort: (round: number, rounds: number) => `Round ${round}/${rounds}`, sittingDown: 'Sitting down',
      menu: 'Menu', goOn: 'Go on', clockGoesOn: 'The clock keeps going', leave: 'Leave the table', home: 'Home',
      soloKept: 'The run is kept, and the hand on the table waits for you.',
      calledOff: 'That round is called off. New cards.',
      /** The number of players changed, so the deck stretches further or less far. */
      cardsNow: (each: number, players: number) => `${['', '', 'Two', 'Three', 'Four'][players]} players now, ${each} cards each.`,
    },
  },

  /** At the bottom of Settings, to see whether this is the newest one. */
  version: {
    version: (made: Date, commit: string) => `Version ${made.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} (${commit})`,
    newest: { yes: 'Up to date', no: 'There is a newer version', unknown: 'Could not look for a newer version' },
    later: 'There is a newer version. Update in Settings, from Home.', update: 'Update', news: 'New version. Update',
  },

  /** One player on several devices. */
  sync: {
    title: 'Use on another device',
    say: 'The same name, experience and solo games on both, with a code. No account.',
    get: 'Get a code', getting: 'One moment', type: 'Type a code', show: 'Show',
    yours: 'Your code', label: 'Player code',
    how: 'On the other device: Settings, your name, Type a code. Or open the link there.',
    keep: 'Keep it to yourself: whoever has it plays as you. It is also your only way back, so write it down.',
    expires: 'The saved copy goes when nobody opens the game for a year.',
    copy: 'Copy', copyLink: 'Copy link', copied: 'Copied', copyFailed: 'Copy it by hand',
    line: { ok: 'Up to date', sending: 'Sending', waiting: 'Waiting for a connection', full: 'The saved copy is full. New games stay on this device' },
    gone: 'The saved copy is gone. Everything on this device is still here.',
    close: 'Close', cancel: 'Cancel', back: 'Back',

    typeTitle: 'Type your code', where: 'It is in Settings on your other device.', short: 'The code has 12 letters or numbers.', find: 'Find', finding: 'Looking',
    /** Asked before the two become one. */
    found: (name: string) => (name ? `Play as ${name}?` : 'Use this code?'), level: (level: number) => `Level ${level}`,
    joins: 'Experience and solo games from both are put together, and the best records count. The name, face, card back and place come from the code.',
    tables: 'A table you sit at stays on the device you sat down with.',
    use: 'Use it here',
    already: 'This device already uses this code.', other: 'This device uses another code. Stop using that one first, then open the link again.',
    badLink: 'There is no code in that link.',

    stop: 'Stop using it here', stopAsk: 'Stop using the code here?', stopSay: 'Everything stays on this device, but it no longer keeps up with the others. The code still works.', stopYes: 'Stop',
    erase: 'Delete the saved copy', eraseAsk: 'Delete the saved copy?', eraseSay: 'The code stops working on every device. Each keeps what it has. This can’t be undone.', eraseYes: 'Delete', keepIt: 'Keep it',

    further: 'You went further on your other device', catchUp: 'Go there',
    ended: 'Finished on your other device', leave: 'Leave it',

    errors: { 'no-player': 'Nobody has that code. Check it on your other device.', 'too-many-tries': 'Too many tries. Wait a minute.', 'bad-message': 'That did not work. Load the game again.', full: 'The saved copy is full.', 'no-signal': 'No connection. Try again in a moment.' },
  },

  /** Lost signal and errors. */
  signal: {
    lost: (name: string) => `${name} lost signal`, back: (name: string) => `${name} is back`, held: 'Seat held', heldFor: 'Seat held for',
    you: 'You lost signal', safe: 'Your cards are safe and your seat is held for', seat: 'Your seat is held for', late: 'You are away now, and the table goes on. You can still come back.',
    trying: 'Trying again', now: 'Try now', leave: 'Leave',
    away: (name: string) => `${name} is away`, goesOn: 'The game goes on.', stops: 'The game stops.', returning: (name: string) => `${name} is in from the next round`,
    youAway: 'You are away', tableGoesOn: 'The table goes on without you. Your points stay as they are.', imBack: 'I’m back', nextRound: 'You are in from the next round',
    /** Too few players to go on. */
    stopped: {
      title: 'Only you are left',
      off: 'This round is called off. No points for anyone.',
      wait: 'Wait here, and the next round starts when someone is back. Or end the match.',
      end: 'End the match', waitingFor: (names: string) => `Waiting for ${names}`,
      theyWait: (name: string) => `${name} is waiting. The next round starts when you are back.`, nobody: 'Nobody is playing. The match waits.',
    },
    seats: { set: 'Set', placed: (cards: number) => `${cards} of 13`, away: 'Away', returning: 'Next round', lost: 'No signal' },
    home: 'Home', again: 'Try again', reload: 'Reload', here: 'Play here', otherCode: 'Try another code', newTable: 'Open a new table', alone: 'Play alone',
    /** By the code in `TableState.error` or `NetError.code`. */
    errors: {
      'no-table': { title: 'No such table', say: 'Check the code. Tables close when everyone has gone.' },
      full: { title: 'The table is full', say: 'Every seat is taken.' },
      started: { title: 'They already started', say: 'You can sit down at the next match.' },
      'bad-message': { title: 'That did not go through', say: 'Try it again.' },
      'not-allowed': { title: 'Not now', say: 'You can’t do that at the moment.' },
      'too-many-tries': { title: 'Too many tries', say: 'Wait a minute, then try again.' },
      'old-version': { title: 'There is a newer version', say: 'Reload the page to get it.' },
      'no-signal': { title: 'No answer', say: 'The server did not reply. Check your signal and try again.' },
    },
    /** The link closed with no error, and the player did not leave. */
    elsewhere: { title: 'Your seat is open on another screen', say: 'Carry on there, or bring it here.' },
    soloOnly: { title: 'This copy plays solo only', sayPlain: 'Playing with friends needs the online version.', say: (code: string) => `Table ${code} is somewhere else. Ask your friend for the link to the online version.` },
  },

  /** Experience, and what it opens. */
  /** Special cards, in a run alone. */
  sleeve: {
    cards: {
      doubt: { name: 'Benefit of the doubt', does: 'After a foul, arrange the same cards again' },
      loose: { name: 'Loose card', does: 'Swap 1 card' },
      change: { name: 'Small change', does: 'Swap up to 3 cards' },
      more: { name: 'Two more', does: 'The next hand has 2 more cards to choose from' },
      look: { name: 'Second look', does: 'After any result, arrange the same cards again' },
      sweep: { name: 'Clean sweep', does: 'Swap up to 5 cards' },
      double: { name: 'Double or nothing', does: 'Play it first. The hand counts double, a foul costs 10' },
      // Open face
      slip: { name: 'Slip', does: 'Move 1 card that is already set' },
      found: { name: 'Lost and found', does: 'Take back a card you left out' },
      fresh: { name: 'Fresh deal', does: 'Swap the cards you were just dealt' },
      rewind: { name: 'Rewind', does: 'Play your last turn again' },
    },
    /** The games that have them. */
    games: { sleeve: 'One hand', opensleeve: 'Open face' },
    blank: { name: 'Blank', does: 'Nothing this time' },

    // Winning one
    past: (mark: number) => `Past ${mark}`,
    pick: 'Pick one',
    keepTwo: 'Keep two',
    fresh: 'New',
    canHold: 'You can hold two. Tap the one to throw away.',
    throwAway: 'Throw it away',
    goOn: 'Go on',

    // Holding and playing one
    /** What to do with it, or when it works. Never whether it would help. */
    line: {
      swap: (name: string, most: number) => `${name}: tap ${most === 1 ? '1' : `up to ${most}`}`,
      play: (name: string) => name,
      again: (name: string) => name,
      'at-table': (name: string) => `${name}: in a hand`,
      'after-foul': (name: string) => `${name}: after a foul`,
      'after-result': (name: string) => `${name}: after the result`,
      'next-hand': (name: string) => `${name}: next hand`,
      'too-late': (name: string) => `${name}: no more hands`,
      // Open face
      slip: (name: string) => `${name}: a card, then a spot`,
      found: (name: string) => `${name}: tap 1`,
      fresh: (name: string, cards: number) => `${name}: all ${cards}`,
      rewind: (name: string) => `${name}: your last turn`,
      'later-turn': (name: string) => `${name}: from turn 2`,
      'none-out': (name: string) => `${name}: none left out`,
      'not-fantasy': (name: string) => `${name}: not in Fantasyland`,
    },
    /** These two are simply played. What they are about, not whether to. */
    playLine: { more: (name: string) => `${name}: in the next hand`, double: (name: string, foul: number) => `${name}: a foul costs ${foul}` },
    swap: (n: number) => (n ? `Swap ${n}` : 'Swap'),
    play: 'Play it',
    again: 'Try again',
    move: 'Move it', takeBack: 'Take it back', goBack: 'Go back',
    /** Over the cards that Lost and found can take. */
    leftOut: 'You left these out',
    /** Beside what is still to place, once Double or nothing lies on the hand. */
    counts: '×2',

    /** Read aloud, never seen. */
    aloud: {
      held: 'Special cards',
      picked: (n: number, of: number) => `Card ${n} of ${of}, face down`,
      won: (name: string, does: string) => `${name}. ${does}.`,
      other: (names: string) => `The others: ${names}`,
      ready: (name: string, does: string) => `${name} ready. ${does}`,
      back: (name: string) => `${name} put back`,
      swapped: (out: string, into: string) => `${out} gone. New: ${into}`,
      played: (name: string) => `${name} played`,
      found: (card: string) => `${card} is in your hand`,
      rewound: (cards: string) => `Your last turn again: ${cards}`,
      /** The free spot that Slip goes to. */
      chosen: (spot: string) => `${spot} chosen`,
      meter: (points: number, next: number | null) => (next === null ? `${points} points, all special cards won` : `${points} points, the next special card at ${next}`),
    },
  },
  xp: {
    gain: (n: number) => `+${n} XP`,
    /** At the end of a run, about hands that were shown one by one. No plus: it is not a new gain. */
    run: (n: number) => `${n} XP this run`,
    aloud: (gain: number, level: number, left: number) => `${gain} XP gained. Level ${level}, ${left} to go.`,
    level: (n: number) => `Level ${n}`,
    toGo: (level: number, left: number) => `Level ${level}, ${left} to go`,
    outOf: (into: number, of: number) => `${into} of ${of} XP`,
    how: 'Each hand gives 10 XP, 5 more without a foul, and half its points. Winning a match gives 50.',
    /** Card backs and places, how many of each. */
    fresh: (backs: number, rooms: number) => (backs && rooms ? 'New looks' : rooms ? (rooms === 1 ? 'New place' : 'New places') : backs === 1 ? 'New card back' : 'New card backs'),
    freshShort: (backs: number, rooms: number) => (backs && rooms ? 'New looks' : rooms ? (rooms === 1 ? 'New place' : 'New places') : backs === 1 ? 'New back' : 'New backs'),
    use: 'Use it', used: 'In use', close: 'Close', see: 'See them',
  },

  /** One hand, two hands, records. */
  solo: {
    /** In words, because a zero in the title letters looks like an o. */
    points: (n: number) => (n === 0 ? 'No points' : n === 1 ? '1 point' : `${n} points`),
    /** Above the table. */
    heading: { one: (n: number, of: number) => `Hand ${n} of ${of}`, two: (n: number, of: number) => `Round ${n} of ${of}` },
    /** On the table, where "6 of 10" would touch the first card. */
    headingShort: { one: (n: number, of: number) => `Hand ${n}/${of}`, two: (n: number, of: number) => `Round ${n}/${of}` },

    // After a hand
    foul: 'Foul',
    foulWhy: 'A row beats the one below it. No points.',
    /** With Double or nothing on it. */
    foulCosts: (n: number) => `A row beats the one below it. That costs ${n}.`,
    /** Short, for a board next to another. */
    timeUp: 'Time’s up',
    timeWhy: 'Not every spot was filled. No points.',
    newBest: { one: 'New best hand', two: 'New best round' },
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

    /** The most points those cards could have made. `exact` is false when more could not be ruled out. */
    most: 'Most possible',
    mostAloud: (n: number, exact: boolean) => (exact ? `The most possible was ${n}` : `At least ${n} was possible`),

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
    newBestRun: 'New best run',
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

  /** A picture of a result, to send to someone. `copied` and the rest say what became of it. */
  share: {
    share: 'Share', aloud: 'Share a picture of this result',
    /** In the picture, above the number. */
    unit: (n: number) => (n === 1 ? 'point' : 'points'),
    doubled: (label: string) => `${label}, doubled`,
    bonus: (points: string, each: boolean) => `${points}${each ? ' each' : ''}`,
    copied: 'Picture copied. Paste it in a chat.', saved: 'Picture downloaded.', again: 'The picture is ready. Tap Share again.', failed: 'Could not make the picture.',
  },
};
export type Text = typeof en;
