# Rules and scoring

`rules/rules.mjs` is the working version. `rules/vectors.json` has 200 rounds and every bonus. The expected results were checked by a second, separately written implementation, and both agree.

## A round
1. Each player gets 15 cards from one 52-card deck (13 and 17 are options). 2 to 4 players. See "How many cards" below.
2. Everyone arranges 13 of them at the same time: 3 cards on top, 5 in the middle, 5 at the bottom. A row shows them the name of the hand in it, and nothing about points or fouls. The rest are not used, and nobody else ever sees them.
3. The clock is 1:30 by default (0:30 to 5:00 in steps of 15 seconds).
4. Each row must be at least as strong as the one above it. If not, the hand is a **foul**. Equal is legal.
5. The top row has only three kinds of hand: high card, pair, three of a kind. No straights or flushes.
6. When the clock ends: all 13 spots filled means the hand counts as it is. An empty spot means a foul. Cards left over do not matter.

## How many cards
Asked for by Igor: with a few more cards there is more often something to make. The table has a setting, 13, 15 or 17, and 15 is the default. One deck limits it, so a round deals the setting or 52 divided by the players dealt in, whichever is less:

| Setting | 2 players | 3 players | 4 players |
|---|---|---|---|
| 13 | 13 | 13 | 13 |
| 15 | 15 | 15 | 13 |
| 17 | 17 | 17 | 13 |

It is worked out again for every round. A table set to 15 with four players plays 13, and 15 from the next round if one is away. When the number changes, a short note says so.

## Points, for every pair of players
| | |
|---|---|
| Each row won | +1 |
| Tied row | 0. Suits never break ties |
| Winning all three rows, a **scoop** | +3 more, so 6 in total |
| The other player fouls | +6, rows are not compared |
| Both foul | 0 |
| Bonuses | Yours minus theirs, whoever won the row. A foul has no bonuses |

Every round adds up to zero across the table.

## Bonuses
| Hand | Top | Middle | Bottom |
|---|---|---|---|
| Pair of 6s to aces | +1 to +9 | | |
| Three of a kind | 2s +10 to aces +22 | +2 | |
| Straight | | +4 | +2 |
| Flush | | +8 | +4 |
| Full house | | +12 | +6 |
| Four of a kind | | +20 | +10 |
| Straight flush | | +30 | +15 |
| Royal flush | | +50 | +25 |

The host can turn bonuses off.

## The round used in the screens
Round 4. Teo fouls. You have 15 in bonuses, Bia 8, Marina 6.

| You against | Rows | Bonus | Total |
|---|---|---|---|
| Teo | foul, +6 | +15 | +21 |
| Marina | +1 | +9 | +10 |
| Bia | +2 | +7 | +9 |

Round: You +40, Bia +8, Marina −1, Teo −47. Match so far: You +54, Marina +21, Bia +3, Teo −78.

## Match
5, 10 or 20 rounds, 10 by default. Points carry over. Highest total takes the table.

## Open face
Asked for by Igor, by the usual rules of open-face Chinese poker. Not in the pictures or the feel test. Rows, fouls, points and bonuses are the ones above; what differs is how the cards come. The code is in `packages/rules/src/open.ts`.

1. **Pineapple**, up to three players: first 5 cards, at least 3 of them placed. Then turns of 3 cards: place 2, discard 1 face down, until all 13 spots are full. That is four turns and 17 cards, and one turn more, 20 cards, for whoever threw some of the first five away.
2. **Standard**, four players, because 4 times 17 is more than a deck: first 5 cards, all placed, then 1 a turn, eight times, always placed. 13 cards each.
3. A card stays where it is once its turn is set. Within a turn the new cards move freely.
   - **Throwing away early:** asked for by Igor on 26 December 2026. The usual rules want all five down at once. Here one or two of the first five may be discarded instead. An extra turn makes up for them, the sixth. After two thrown away it is 2 of 3 again. After one a single spot is left, so it is 1 of 3, and two go out. No turn after the first five ever asks for all three. Igor's words: "I should not be required to place all 3 in any round, only on the first 5, so yeah, add an extra turn." For a few hours on that day there was no extra turn, and later turns took all three. Hands saved then play on by the rule above, and their finished turns of three stay as they are.
   - **Three players: open, to be decided by Igor before open face with friends is switched on.** With an extra turn each could take 20 cards, 60 in all, more than a deck. Until then the first five all go down with three players, as with four, so no more than 51 cards are needed. With two everything is as above.
   - **Giving up:** also asked for by Igor. At any moment, in your turn or not, a player may end the hand as a foul, after a yes: 6 points to each opponent, no bonuses, and the others play on. It cannot be taken back. Alone it is a hand with 0 points. It gives no experience, because not all 13 were placed.
4. **Fantasyland:** a hand without a foul and with queens or better on top (a pair of queens, kings or aces, or three of a kind) is rewarded in the next hand: 14 cards at once, 13 placed, 1 discarded. In the standard form 13.
5. **Staying there:** three of a kind on top, or four of a kind or better at the bottom, again without a foul. Sources disagree on whether the middle row counts too, and with what. Our choice: it does not.
6. **A clock that runs out:** the cards placed so far stay. The others go to the first free places, the bottom row first, then the middle, then the top, in the order they were dealt, as many as the turn takes, and what is over is discarded. It looks at no card's worth. Our choice, and only for playing online. It is not a foul by itself, as it is in the closed game.

   With friends it is built but switched off: `OPEN_WITH_FRIENDS` in `packages/rules/src/config.ts`. Igor plays it alone first. What follows is how it works once that is true.
7. **With friends:** one after another, left of the dealer first and the dealer last. The host deals first, then the next player each round. Everyone sees cards once a turn is set, and they cannot be taken back then. Nobody sees a discard or a hand being arranged.
8. **Fantasyland with friends** is played next to the others' turns, and nobody sees any of it before the showdown. It has no clock until the others are done. Then three turns' time is left. Until the end it can be taken back, like a closed hand. Nobody goes there after the last round.
9. **The turn's clock:** 0:30 by default, 0:15 to 1:30 in steps of 5 seconds.
10. **Lost signal:** a turn runs its whole clock and is then finished as in 6. After the held minute the player is away: their turns are passed by, and they sit the round out unless all 13 were down.

Alone there is no clock. A run is 10 hands, always Pineapple, with a best hand and a best run of its own. There is no "Most possible": nobody knew the cards to come. Queens on top in the tenth hand give nothing more, because no hand follows.

**The streak**, alone: hands in a row without a foul, Fantasyland too. The second pays 2 points, the third 3, the fourth 4 and each one after that 5 (`STREAK` in `packages/rules/src/config.ts`). A foul or giving up ends it, and it starts again from nothing. It counts for the run and its best, not for the hand: not for the best hand, the average or XP. It is worked out from the finished hands and never saved. Asked for by Igor on 26 December 2026, because it is easier to foul here. The numbers are a first guess.

**Special cards**, alone, in runs with records of their own: Slip, Lost and found, Fresh deal and Rewind. What they do is in `design/sleeve/README.md`. A hand still ends with 13 cards down, and no turn asks for all three, whatever is played. None works in Fantasyland.

## Solo
Offline, against your own records. A hand scores its bonuses. A foul scores 0.

- **No clock.** A hand waits as long as you like, also with the app closed. Asked for by Igor. The clock above is for playing online.
- **Cards:** 13, 15 or 17 for each hand, 15 by default. More cards score more, so each number has its own records and its own open run. Records from before the choice are 13-card records.
- **One hand:** 10 hands in a run. Records: best hand, best run.
- **Two hands:** twice the cards (26, 30 or 34), two boards at once, 5 rounds in a run. Record: best round.
- **Reset:** a small button under Play alone, there once a record exists. It asks first, then clears every record, for all three numbers of cards. A run in progress keeps its cards and points, and starts new records. Asked for by Igor.
- After a hand, the result says the most points those cards could have made, out of all that were dealt: "Most possible". Only the number, never the cards, so finding it stays the player's puzzle. Gold when the player got it. Only after, never during. Asked for by Igor.
