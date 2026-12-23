# Rules and scoring

`rules/rules.mjs` is the working version. `rules/vectors.json` has 200 rounds and every bonus. The expected results were checked by a second, separately written implementation, and both agree.

## A round
1. Each player gets 13 cards from one 52-card deck. 2 to 4 players.
2. Everyone arranges at the same time: 3 cards on top, 5 in the middle, 5 at the bottom.
3. The clock is 1:30 by default (1:00 and 2:00 are options).
4. Each row must be at least as strong as the one above it. If not, the hand is a **foul**. Equal is legal.
5. The top row has only three kinds of hand: high card, pair, three of a kind. No straights or flushes.
6. When the clock ends: all 13 placed means the hand counts as it is. Any card still in hand means a foul.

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

## Solo
Offline, against your own records. A hand scores its bonuses. A foul scores 0.

- **One hand:** 13 cards, 10 hands in a run. Records: best hand, best run.
- **Two hands:** 26 cards on two boards at once, 5 rounds in a run. Record: best round.
- After a hand, the player can ask to see the best those cards could do. Only after, never during.
