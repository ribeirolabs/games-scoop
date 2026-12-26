# Choosing a game

How a game is chosen in Play alone, in two steps. **Approved by Igor on 26 December 2026** ("Yes", asked in the main session whether it can be built like this) and built: `apps/web/src/screens/Alone.tsx` and `alone.css`. Asked for by Igor the same day, because the number of cards does nothing in open face. Out of `a.png`, `b.png` and `c.png` Igor chose "A and C". That was read as a mix, drawn in `mix.png` and `mix-sizes.png`.

Lengths are CSS pixels. `screens.css` has every number.

## The first page (`mix.png`)
- Three games: One hand, Two hands, Open face. Each is one big button with its picture, name and one line.
- The pictures say what the game is: a full row, two rows, and a row with empty spots.
- **An open run:** the line turns gold and says which, in place of the usual one, so nothing shifts: "17 cards: hand 3/10", "Special cards: hand 6/10", "17 cards, special: hand 3/10". With more than one in the same game: "2 runs open".
- **The big button** at the bottom is the game played last, in one tap. "Carry on" when its run is open, otherwise "Same again", with what it is in small letters under it. If the last one is over but another is open, it is "Carry on" for the open run played last. Not there before the first game.
- "Reset solo records" stays, and only when there is something to reset.

## The sheet
It has only what the game asks.

| Game | Asks | Records |
|---|---|---|
| One hand | Cards for each hand; Plain or Special cards | Best hand, best run |
| Two hands | Cards for each hand | Best round, last run |
| Open face | Plain or Special cards. "How it works" is beside its line | Best hand, best run |

- It opens on that game's open run, the one played last if there are more. Without one, on the last choice.
- The records and the button follow every tap. The button says "Carry on, hand 3/10" when exactly that choice has an open run, and "Start a run" when not. It keeps its place and size.
- **The small square** is on every key that leads to an open run: gold on a dark key, dark on the lit one. On a number when any run with that number is open, on Plain or Special cards when that one is open with the number chosen. A screen reader hears "open run" after the key's name.
- The gold line from the first page stays under the game's line, whatever is chosen, so the sheet keeps its height.
- Names of the games are in the plain letters. In the big old ones "One" and "Open" are hard to read.

**Closing it:** the X, a tap beside it, Escape, and the phone's back gesture. So the sheet is a step of its own in the browser's history, and Back from it lands on the first page. A choice changed and not started is kept. The keyboard goes to the sheet when it opens, stays inside, and returns to the game's button.

## Motion and sound
Not drawn, only described.

| Moment | Motion | Sound |
|---|---|---|
| Tap a game | The panel sinks 4, as buttons do. The page darkens in 0.12 s, the sheet comes up in 0.22 s, fast first, and stops without a bounce | The one buttons have |
| Tap a choice | The key lights at once. Numbers and the button change in place, without movement | The same |
| Close | Down in 0.15 s, the page lights up again | The same |

On a computer the panel does not travel: it appears 12 lower and moves into place in 0.15 s. **Less motion:** the sheet, the panel and the dark are there at once, and gone at once.

## Sizes (`mix-sizes.png`)
Nothing scrolls in any of them, also with an open run.

- **Upright phone, 402 by 874:** as above.
- **Short phone, 375 by 553:** the cards stand beside the words, three of them, without the arrow. The sheet takes nearly the whole height.
- **Phone on its side, 874 by 402:** the games beside each other, reset left of the big button. The sheet still comes from below, 694 wide, with the two choices beside each other and the records beside the button.
- **Computer, 1280 by 800:** whole boards as pictures. **A panel in the middle, 500 wide, in place of the sheet.** A thumb is at the bottom of a phone, but a mouse is where it just clicked, and the bottom edge of a large screen is far from there. The game's other dialogs are in the middle too.
- Not drawn: a tablet. Upright it has the page of the phone, 560 wide, and the panel of the computer. On its side it is as the computer.

## Decided while building
- Kept on the device, not shared with other devices: when each game was last opened (`scoop.solo.played`). A run that came from another device counts as open, after those played here.
- Whoever played before that was kept gets "Carry on" for an open run, and otherwise "Same again" for a game that has a record, the last choice first.
- Opening a game with an open run also makes that run's cards and kind the last choice.
- Back from a game started in the sheet is the first page, not the sheet. Back from "How it works" is the sheet, as it was. A reload keeps it open.
- No record yet is a dash, as on the result page. A screen reader hears "None yet".
- Two hands counts rounds: "17 cards: round 4/5".
- From 900 to 1239 wide the arrows go, and the boards of Two hands lie closer together.
- Rules, records and the addresses of the games stay as they are.
- With friends, the same first question would fit on top of the table settings once open face is on there: the number of cards would only show for closed games.

## The pictures
```
npm ci                                       # once, at the top of the repo
node design/choose-game/shots.mjs <folder>   # every screen, and what does not fit
node design/choose-game/boards.mjs <folder>  # puts them together
```
They borrow parts of the game that changed when this was built, so the scripts only run right at commit 274d27d.
