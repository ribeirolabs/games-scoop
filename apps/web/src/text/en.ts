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
  menus: {
    thirteen: 'Thirteen, in Chinese',
    home: {
      menu: 'Main menu',
      friends: 'Play with friends', join: 'Join a table', alone: 'Play alone', how: 'How to play', settings: 'Settings',
      soloOnly: 'This copy plays solo only.',
      profile: 'Your name and face',
      best: (points: number) => `Best hand ${points}`,
    },
    table: {
      fresh: 'New table', yours: 'Your table', open: 'Open',
      rounds: 'Rounds', clock: 'Clock for each hand', seats: 'Seats', bonuses: 'Bonus points',
      on: 'On', off: 'Off',
      about: (minutes: number) => `About ${minutes} minutes at most`,
      create: 'Open the table', creating: 'Opening',
      settings: 'Table settings', done: 'Done',
      taken: (seats: number) => `${seats} seats are taken.`,
    },
    who: { title: 'Who are you?', say: 'Your friends see this at the table.', name: 'Your name', placeholder: 'Type your name', face: 'Pick a face', next: 'Next', save: 'Save', cancel: 'Cancel' },
    faces: { marina: 'Red bun, glasses', teo: 'Orange hat, beard', bia: 'Dark bob, gold earrings', nina: 'Curly hair', rafa: 'Blond, moustache', dona: 'White hair, glasses', kenji: 'Headphones', you: 'Short dark hair' },
    join: {
      title: 'Join a table', code: 'Table code', find: 'Find the table', finding: 'Looking', sit: 'Sit down',
      where: 'The host has the code. With an invite link you skip this step.', whereShort: 'Ask whoever opened the table.',
      invited: (name: string) => `${name} invited you`, invitedByNobody: 'You are invited',
      table: (code: string) => `Table ${code}`,
      open: (seats: number) => (seats === 1 ? '1 seat open' : `${seats} seats open`),
      noAccount: 'No account needed',
      shortCode: 'The code has 4 letters or numbers.', noName: 'Type a name first.',
    },
    lobby: {
      title: 'Waiting room', leave: 'Leave', code: 'Table code', copy: 'Copy invite link', copied: 'Link copied', copyFailed: 'Copy it by hand', share: 'Share',
      shareText: 'Thirteen cards, three rows. Sit down.',
      ready: 'Ready', getting: 'Getting ready', hostReady: 'Ready, your table', host: 'Ready, the host', openSeat: 'Open seat', lost: 'Lost signal',
      rounds: (rounds: number, clock: string) => `${rounds} rounds, ${clock} a hand`, roundsShort: (rounds: number, clock: string) => `${rounds} rounds, ${clock}`,
      bonuses: (on: boolean) => `Bonus points ${on ? 'on' : 'off'}`,
      twoOrMore: 'You can start with 2 or more players.',
      waitingFor: (name: string) => `Waiting for ${name}`, waitingForMany: (count: number) => `Waiting for ${count} players`, waitingForAnyone: 'Waiting for a friend',
      notReady: (name: string) => `Waiting for ${name} to be ready.`, everyone: 'Everyone is ready.', nobody: 'Nobody else is here yet.',
      start: 'Start the match', imReady: 'I’m ready', wait: 'Not ready yet', hostStarts: (name: string) => `${name} starts the match.`,
      sayReady: 'Say when you are ready.',
    },
    alone: {
      title: 'Play alone', start: 'Start a run', startShort: 'Start', none: 'None yet',
      one: 'One hand', oneSay: (hands: number) => `13 cards at a time, ${hands} hands in a run.`, oneShort: (hands: number) => `13 cards, ${hands} hands`,
      two: 'Two hands', twoSay: (rounds: number) => `26 cards split over two boards, ${rounds} rounds.`, twoShort: (rounds: number) => `26 cards, ${rounds} rounds`,
      bestHand: 'Best hand', bestRun: 'Best run', bestRound: 'Best round', lastRun: 'Last run',
    },
    how: {
      title: 'How to play', next: 'Next', points: 'See all the points', tryIt: 'Try a hand alone', step: (n: number) => `Step ${n}`,
      steps: [
        { title: 'Get 13 cards', say: 'Everyone gets 13 and has the same time to arrange them.' },
        { title: 'Make three hands', say: '3 cards on top, 5 in the middle, 5 at the bottom. Each row has to beat the one above, or you foul.' },
        { title: 'Compare row by row', say: 'Win a row, win a point from that player. Win all three and that is a scoop: 3 more points. Strong hands pay a bonus.' },
      ],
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
      title: 'Settings', nameAndFace: 'Name and face', noName: 'No name yet', change: 'Change',
      music: ['Music', 'Low and jazzy'], sound: ['Card sounds', 'Deals, swaps and the clock'], vibration: ['Vibration', 'Phones only, last 10 seconds'],
      lessMotion: ['Less motion', 'No card flips or flicker'], fourColours: ['Four colours', 'A colour for each suit'],
      back: 'Card back', backs: { lattice: 'Keyhole', moon: 'Moonlit', palm: 'Palm court' },
    },
    game: { round: (round: number, rounds: number) => `Round ${round} of ${rounds}`, sitOut: 'You sit this round out', sitOutSay: 'No points either way. You are dealt in next round.', sittingDown: 'Sitting down' },
  },

  /** Lost signal and errors. */
  signal: {
    lost: (name: string) => `${name} lost signal`, back: (name: string) => `${name} is back`, held: 'Seat held', heldFor: 'Seat held for',
    you: 'You lost signal', safe: 'Your cards are safe and your seat is held for', seat: 'Your seat is held for', late: 'Your seat was held for a minute. Still trying to get you back.',
    trying: 'Trying again', now: 'Try now', leave: 'Leave',
    left: (name: string) => `${name} left the table`,
    choose: (round: number) => `You opened the table, so you choose what happens next. Round ${round} waits for you.`, chooseShort: 'You opened the table, so you choose.',
    chooseInherited: 'You are the host now, so you choose what happens next.',
    others: (name: string) => `${name} chooses what happens next.`,
    playOn: (count: number) => `Play on with ${['none', 'one', 'two', 'three', 'four'][count] ?? count}`, playOnSay: (name: string) => `${name}’s points stay as they are.`,
    computer: 'The computer takes the seat', computerSay: (name: string) => `It plays for ${name} until the end.`, computerGo: 'Deal the computer in',
    end: 'End the match here', endSay: 'The standings now are final.', endGo: 'End the match',
    home: 'Home', again: 'Try again', reload: 'Reload', otherCode: 'Try another code', newTable: 'Open a new table', alone: 'Play alone',
    errors: {
      'no-table': { title: 'No such table', say: 'Check the code. Tables close when everyone has gone.' },
      full: { title: 'The table is full', say: 'Every seat is taken.' },
      started: { title: 'They already started', say: 'You can sit down at the next match.' },
      'bad-message': { title: 'That did not go through', say: 'Try it again.' },
      'not-allowed': { title: 'Not now', say: 'You can’t do that at the moment.' },
      'too-many-tries': { title: 'Too many tries', say: 'Wait a minute, then try again.' },
      'old-version': { title: 'There is a newer version', say: 'Reload the page to get it.' },
    },
    unreachable: { title: 'No answer', say: 'The server did not reply. Check your signal and try again.' },
    closed: { title: 'The table closed', say: 'Nobody is sitting there any more.' },
    soloOnly: { title: 'This copy plays solo only', sayPlain: 'Playing with friends needs the online version.', say: (code: string) => `Table ${code} is somewhere else. Ask your friend for the link to the online version.` },
  },

  /** One hand, two hands, records. */
  solo: {},
};
export type Text = typeof en;
