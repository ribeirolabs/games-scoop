# Up your sleeve

Special cards for a solo run, and the table around them. **Approved by Igor on 26 December 2026** ("Loved the changes!", asked whether this is the table to build). Built, for One hand: see `docs/plan.md`. What was left open is at the end, with what was decided.

Lengths are CSS pixels on a phone of 393 by 852 with 59 px free at the top and 34 at the bottom, unless it says otherwise. `kit.mjs` and the top of `mix.mjs` have every number.

## The table, held upright (`mix-table.png`, `mix-sort.png`)
All games, not only runs with special cards.

- **No header.** The table begins right under the status bar, so everything moves up by about 50.
- **Top left, on the table, beside the top row:** the run's points, 46 px in `--gold-lit`. Under them "Hand 6/10" and "Best 84" (the best run), 18 px in `--room-ink`. 12 from the left edge, 24 under the table's edge (18 on a short phone). Keep "6/10": "6 of 10" touches the first card.
- **Top right, on the table:** the menu, an icon of three lines, 46 by 46, 12 from the right edge, 28 under the table's edge. Its name for screen readers is still "Menu".
- **Sort:** two keys in a strip between the bottom row and the hand, at the left, 12 from the edge, 8 apart. 60 and 66 wide, 44 high. The first shows the four suits, the second "A → 2". They are two separate buttons with the table between them. The lit one, cream with ink, is how the hand lies now; just after a deal neither is lit. A press sorts that way. The strip takes 62 units where there were 12.
- **The hand** has its full width, as before. Its two lines may now stand up to 82 apart (72 before), so the back row shows whole suits when there is room.
- **The bottom:** one line of text, and one button that says "Fill the rest" while cards are missing (purple) and "Set hand" when all are down (gold). There is no Sort there and no holding the hand to fill.
- The line and the button begin at 12 with no special card, 110 with one, 178 with two. They end 12 from the right edge. So the right part of the button is always the button.

In places other than the back room, a thing is painted at the top right of the table, where the menu now stands. It has to move or go.

### The other games (`mix-friends.png`, `mix-open.png`)
- **With friends:** the friends stay in a row above the table. Top left on the table: your points with their sign, "Round 4/10", and your place. The clock is under the menu, and the edge still burns down.
- **Two hands:** the two tabs stay above the table. Then the same: points, "Round 2/5", "Best 27".
- **Open face:** the same table, with "Set cards". Give up is in the menu, asked for by Igor in another session, so the bottom left stays free.

## The meter
- It lies on the table's top edge, 15 high, the fill 8 high in `--gold` with a lit line on top. It shows the run's points, from 0 to 75, to scale.
- Marks at 20, 45 and 75 (to be tuned): plates of 30 by 23 with the number. The next one has a gold rim, later ones a wooden rim. A passed one is gold with a small diamond instead of the number.
- Past 75 it stays full.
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
- On these two the meter follows the upper curve of the table's edge, from 20% to 80% along it on a phone, so that the menu does not cover the last mark, and from 12% to 88% on a computer.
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

## Left open, and decided
Decided on 26 December: One hand only, started with a switch in its panel of Play alone. The best run stands where a streak would. Marks 20, 45 and 75. Two more goes up to 17 cards, so with 17 it does not come up. After Double or nothing "×2" stands beside the line.

- **"Streak":** Igor asked for "points and streak" at the top left. The game has no streak, so the best run is there. A real streak, such as hands without a foul, would take that line.
- **Second look after "Most possible":** the player knows how much was possible, not how. Drawn that way. Igor was asked whether it is too much help.
- **The back row on the short phone** shows only the tips of the suits with a full hand, as today. Igor was asked.
- **Special cards for open face:** four ideas in `mix-open.png`. Slip (move 1 card that is already set), Lost and found (take back a card you left out), Fresh deal (swap the cards just dealt), Rewind (play your last turn again). Igor has not said which to keep, and playing them is not drawn. **Do not build them yet.**
- **How a run with special cards is started** is not drawn. Nor whether two hands has them.
- The marks and how often each card comes up are to be tuned.

## The pictures
`python3 cards.py <folder>` (needs Pillow) draws the cards, then `node mix.mjs <folder> [names]` the `mix-` pictures, with the web dev server on port 5205, or `URL`. They are drawn over the game's own dev pages, with the layout changed on the way to the browser, so they need fixing when those pages change.

Earlier tries: `screens.png` (places not liked), `option-a.png`, `option-b.png`, `option-c.png`, made by `shots.mjs` and `options.mjs`.
