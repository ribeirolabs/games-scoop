# Up your sleeve

Special cards for a solo run, and the table around them. **Approved by Igor on 26 December 2026** ("Loved the changes!", asked whether this is the table to build). One hand and Open face have them: see `docs/plan.md`. The second part, from "Open face, the streak, and starting a run" on, was approved later the same day. What Igor has not decided is at the end, under "Still open".

Lengths are CSS pixels on a phone of 393 by 852 with 59 px free at the top and 34 at the bottom, unless it says otherwise. `kit.mjs` and the top of `mix.mjs` have every number.

## The table, held upright (`mix-table.png`, `mix-sort.png`)
All games, not only runs with special cards.

- **No header.** The table begins right under the status bar, so everything moves up by about 50.
- **Top left, on the table, beside the top row:** the run's points, 46 px in `--gold-lit`. Under them "Hand 6/10" and "Best 84" (the best run), 18 px in `--room-ink`. 12 from the left edge, 24 under the table's edge (18 on a short phone). Keep "6/10": "6 of 10" touches the first card.
- **Top right, on the table:** the menu, an icon of three lines, 12 from the right edge. Its name for screen readers is still "Menu". Drawn at 46 by 46; since then 34 by 34 with Reset under it, 44 by 44 to the touch, asked for by Igor on 26 December 2026. The pictures are from before that.
- **Sort:** two keys in a strip between the bottom row and the hand, at the left, 12 from the edge, 8 apart. 60 and 66 wide, 44 high. The first shows the four suits, the second "A → 2". They are two separate buttons with the table between them. The lit one, cream with ink, is how the hand lies now; just after a deal neither is lit. A press sorts that way. The strip takes 62 units where there were 12.
- **The hand** has its full width, as before. Its two lines may now stand up to 82 apart (72 before), so the back row shows whole suits when there is room.
- **The bottom:** one line of text, and one button that says "Fill the rest" while cards are missing (purple) and "Set hand" when all are down (gold). There is no Sort there and no holding the hand to fill.
- The line and the button begin at 12 with no special card, 110 with one, 178 with two. They end 12 from the right edge. So the right part of the button is always the button.

In places other than the back room, a thing is painted at the top right of the table, where the menu now stands. It has to move or go.

### The other games (`mix-friends.png`, `mix-open.png`)
- **With friends:** the friends stay in a row above the table. Top left on the table: your points with their sign, "Round 4/10", and your place. The clock was under the menu. Reset is there now, so it is at the right end of the row of the sort keys. The edge still burns down.
- **Two hands:** the two tabs stay above the table. Then the same: points, "Round 2/5", "Best 27".
- **Open face:** the same table, with "Set cards". Give up is at the right end of the row of the sort buttons, so the bottom left stays free. The pictures are from before that.

## The meter
- It lies on the table's top edge, 15 high, the fill 8 high in `--gold` with a lit line on top. It shows the run's points, from 0 to the last mark, to scale.
- Marks at 20, 45 and 75 in the pictures; the real ones are under "Decided while building". Plates of 30 by 23 with the number. The next one has a gold rim, later ones a wooden rim. A passed one is gold with a small diamond instead of the number.
- Past the last mark it stays full.
- Online the edge is the clock. Alone there is no clock, so the two never meet.
- Only in runs with special cards. Otherwise the edge is plain wood.

## Special cards
`cards.png` has the seven, the rim says how rare. At most **two** are held. Each works once, all are gone when the run ends. Runs with them have their own records.

They stand in the bottom left corner and run off the bottom of the screen: 84 wide, from the table's lower edge down, the first at 10, the second at 80 over the first, leaning 4 degrees each way. They never cover the hand. The part that shows is the touch area. Tap only, no flick: a swipe from there is the iPhone's own gesture.

### Winning one (`mix-win.png`)
It happens after "Next hand", before the cards are dealt, because until then Second look can still change the points. Not after the last hand.
1. The points of the last hand run along the edge, about 0.6 s, "+18" beside them. At the mark: a burst of sparks.
2. The lights go down (`--night` at 80%). "Past 20" in the big letters. Three cards slam in face down, 80 ms apart. "Pick one". One of the three is always blank.
3. The one you tap grows and turns over. Its name and what it does are under it. The other two turn over at the sides, darker.
4. It drops into the corner while the hand is dealt.

About 3 s without the time to choose. After the pick a tap skips ahead. Two marks in one hand: one after the other. A blank says "Blank" and "Nothing this time", and nothing goes to the corner (words only, not drawn).

### A third one (`mix-third.png`)
"Keep two". Your two come up beside the new one, which says "New". "You can hold two. Tap the one to throw away." The tapped card sinks, tilts and goes dark, its name and what it does show below, and a gold button says "Throw it away". Tapping another changes the choice. The new one can be thrown away too. It cannot be skipped. After a blank there is nothing to choose.

### Playing one (`mix-play.png`)
1. A tap lifts it by 20 (8 on a short phone, so it stays clear of the hand) and gives it a gold rim and glow. Nothing is spent yet. A second tap puts it back.
2. The line says what to do, the button what will happen:

| Card | Line | Button |
|---|---|---|
| Loose card | Loose card: tap 1 | Swap 1 |
| Small change | Small change: tap up to 3 | Swap 2 |
| Clean sweep | Clean sweep: tap up to 5 | Swap 4 |
| Two more | Two more: in the next hand | Play it |
| Double or nothing | Double or nothing | Play it |

"Swap" is dark until a card is picked, and gold with the number after. Cards in the hand and on the table can be picked. Picked cards look as selected cards do now.
3. The press on the button plays it. The card flies up from the corner and hits the middle of the table at 140 wide, for about 0.4 s. The picked cards burn away, and new ones slam in where they were. The card is gone and the button grows into its place.
- A card for later only says when it works, and the button stays as it was: "Second look: after the result", "Benefit of the doubt: after a foul". Double or nothing works only before the first card is placed; after that it says "Double or nothing: next hand".
- No other help, ever. Nothing says which cards to swap.

Only Small change is drawn. The others follow the same steps.

### After a hand (`mix-result.png`)
- The special cards and the button stand exactly where they do at the table. The button says "Next hand".
- To make room, Share stands beside Home, and "Most possible 25" at the end of the line about the run, in place of "Best run is 84", which is also in the board above.
- After a foul, Benefit of the doubt hops once in its corner, with a few sparks. Second look does not hop.
- A tap lifts the card, the line says its name, and the gold button says "Try again". A second tap brings "Next hand" back.
- "Try again" brings the same cards back to the hand, all of them. The special card is gone. The new result counts, also when it is worse.

## Other screens
- **Short phone, 375 by 553 (`mix-short.png`):** the same. The special cards show less of themselves.
- **Phone on its side (`mix-side.png`):** the run stays on the board at the left. The special cards are below it, 66 wide, off the bottom. The tray of the hand begins at 214 units to leave that room. Sort keys at the start of the bar, then the line, then the button, 170 wide.
- **Computer (`mix-computer.png`):** the same, with cards 104 wide under the cat, and a button 210 wide. Reset stays, left of the button. There is no separate Fill button.
- On these two the meter follows the upper curve of the table's edge, from 20% to 80% along it on a phone, so that the menu does not cover the last mark (since Reset is under the menu the table also ends before both), and from 12% to 88% on a computer.
- Not drawn: a tablet. Upright it is as the phone, on its side as the computer.

## Motion and sound
Not drawn, only described. Springs, sparks and shake as in `feel/`, sounds from the ones the game has.

| Moment | Motion | Sound |
|---|---|---|
| The meter fills | Runs along the edge, the flame's sparks at its tip | `gain`, climbing |
| The mark | The plate pops to 1.3 and back, sparks | `level` |
| Three cards come in | Each slams, small shake | `land`, one each, rising |
| The pick turns | Grows, turns, burst of sparks | `flip`, then `bonus`, bigger when rarer |
| A blank | Turns, no sparks | `flip` alone |
| Down to the corner | Falls, bounces once | `drop` |
| Tap a card in the corner | Springs up, or back down | `pick`, `drop` |
| Playing it | Flies up, hits the table, shake, 90 ms freeze | `slam`, the small one |
| Cards burn, new ones come | Coral and gold squares; then 50 ms apart | `sweep`, then `land` for each |
| Throw it away | Falls off the bottom | `sweep` |

**Less motion:** no shake, freeze, rays or flying. Cards appear in place, fewer sparks, the meter shows only its end, one short sound for each step.

## Open face, the streak, and starting a run
**Approved by Igor on 26 December 2026** ("Go ahead. Let me know when it's live", asked whether these can be built as drawn). Igor asked for the streak because it is easier to foul in open face. Its numbers are a first guess, to be tuned after playing.

### Special cards in open face (`mix-open.png`, `open-play-1.png`, `open-play-2.png`)
The same corner, meter, pick and taps. Only these four and the blank come up there.

| Card | Rare | Line | Button | What happens |
|---|---|---|---|---|
| Slip | Common | Slip: a card, then a spot | Move it | One card set in an earlier turn goes to a free spot. Not onto another card |
| Lost and found | Medium | Lost and found: tap 1 | Take it back | The cards left out come up face up beside the sort keys, "You left these out". One joins the hand. Still 2 to place, 2 are left out |
| Fresh deal | Medium | Fresh deal: all 3 | Swap 3 | All cards of this turn burn, new ones come. On the first turn all 5 |
| Rewind | Rare | Rewind: your last turn | Go back | The last turn's cards light up, then return to the hand with the one left out. That turn is played again. The cards just seen come back after it |

- Lost and found needs a card left out, so from the third turn. Slip and Rewind from the second. Before that they only say so. None of them works in Fantasyland.
- Cards of this turn already placed come back to the hand first with Fresh deal and Rewind.
- On a short phone the cards left out take the place of the hand while you choose (words only, not drawn).

### The streak, in open face (`open-streak.png`)
- Hands in a row without a foul. The second pays +2, the third +3, the fourth +4, each one after that +5. A foul or giving up ends it, and it starts again from nothing.
- While playing it stands top left in place of the best run, from two on: "2 in a row", in `--gold-lit`. Otherwise "Best 84".
- After the hand, the line under the title says it in gold: "3 in a row without a foul: +3". After a foul that ended one: "Streak over." after the usual words.
- It counts for the run, its bar and the meter. Not for the best hand.

### Starting a run (`mix-choice.png`, `mix-choice-computer.png`)
- In Play alone, One hand and Open face have two keys above Start: "Plain" and "Special cards". Two hands does not.
- "Special cards" shows two of them in the picture, and its own records. The last pick stays.
- On a computer those two panels show one row of cards instead of two, so that the page keeps its height.

## Decided while building
- Two more goes up to 17 cards, so with 17 it does not come up.
- After Double or nothing "×2" stands beside the line.
- Marks for each number of cards: 20, 45 and 80 with 13, 35, 80 and 140 with 15, 50, 120 and 200 with 17. The meter runs to the last one. See "The marks" below.
- A run keeps the marks it began with. One from before they were raised goes on with the first ones: 12, 28 and 45, 20, 45 and 75, 30, 70 and 120.
- Open face: 15, 35 and 65, streak included, not 20, 45 and 75 as in the pictures. Runs from before that go on with 10, 25 and 40. See "The marks" below.
- Two of the first five can be thrown away, so Lost and found can work from the second turn. With nothing left out it says "none left out". Cards that burned under Fresh deal cannot be found.
- No turn after the first asks for more than two, with an extra turn for whoever threw cards away early: see `design/docs/1-rules.md`. None of the four changes how many go down or how many turns there are. Lost and found gives one more card to choose from, Fresh deal other cards, and Rewind the same turn again, and then the same cards after it, also in the extra turn. Only Rewind to the first turn opens the question again: with all five down there is no extra turn.
- A card that Lost and found took from the last turn goes back to that turn with Rewind.
- The picked cards light up where they lie. They do not rise, so the row above stays in sight.
- While Lost and found is lifted, Give up is away: the cards left out are in its place.
- The cards left out take the place of the hand on a short phone, on a computer, and when there are four.
- Beside special cards the line may say "1/5." for "Turn 1 of 5."

## The marks
For One hand from `marks.ts`, which plays whole runs with the special cards in them. For someone who plays well the first mark falls around hand 3, the second around 6, the third around 8 or 9 of 10, and in at least half of the runs the third is not reached in time. The first has to come in nearly every run of a weaker player.

The good player finds the best arrangement two times in three and otherwise 60 to 95% of its points, and fouls 3 hands in 100. That was checked against one real run: with 15 cards and the old marks, 75 was passed on hand 5, and the simulated one does so on hand 5 as well. The weaker one makes 25 to 85% of the best and fouls 12 in 100.

| Cards | Marks | Good player: hand | Reach the third | Weaker player: hand | Reach first, second, third |
|---|---|---|---|---|---|
| 13 | 20, 45, 80 | 3, 6, 8 | 43% | 5, 8, never | 98%, 33%, 0% |
| 15 | 35, 80, 140 | 3, 6, 8 | 39% | 5, 8, never | 99%, 42%, 0% |
| 17 | 50, 120, 200 | 3, 6, 9 | 50% | 5, 8, never | 100%, 33%, 0% |

The hand is the middle one of the runs that got there. A mark passed on the last hand gives nothing, so it is not counted.

Open face by the same rule, from `marks-open.mjs`, with the sixth turn for whoever throws cards away. Its players look a few cards ahead, some further than others, and none sees what comes. No real run was there to check them against.

| Open face: 15, 35, 65 | Fouls | First: hand, runs | Second: hand, runs | Third: runs |
|---|---|---|---|---|
| Steadier, the good player | 11% | 3 to 4, 100% | 6, 91% | 50%, around hand 9 |
| Bolder | 18% | 4, 99% | 7, 83% | 37% |
| Casual | 26% | 4, 97% | 7, 71% | 24% |

## Still open
- **Second look after "Most possible":** the player knows how much was possible, not how. Drawn that way. Igor was asked whether it is too much help.
- **The back row on the short phone** shows only the tips of the suits with a full hand, as today. Igor was asked.
- The marks and how often each card comes up are to be tuned.

## The pictures
`python3 cards.py <folder>` (needs Pillow) draws the cards, then `node mix.mjs <folder> [names]` the `mix-` pictures, with the web dev server on port 5205, or `URL`. They are drawn over the game's own dev pages, with the layout changed on the way to the browser, so they need fixing when those pages change.

Earlier tries: `screens.png` (places not liked), `option-a.png`, `option-b.png`, `option-c.png`, made by `shots.mjs` and `options.mjs`.
