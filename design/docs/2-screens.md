# Screens and flow

Pictures are in `screens/images/<name>.png`. Computer screens are 1280 × 800, phones 390 × 844, the tablet 820 × 1180.

```
Home ─┬─ Play with friends → New table → Waiting room ─┐
      ├─ Join a table → code or link → name and face ──┤
      │                                                ▼
      │      ┌── Arrange ⇄ Hand set, waiting → Showdown → Scoop? → Standings ──┐
      │      └──────────────────── next round ◄────────────────────────────────┤
      │                                                          last round → Match end
      ├─ Play alone → One hand / Two hands → Hand result → … → run ends
      ├─ How to play → Points guide
      └─ Settings → You, Cards, Place, Sound and motion
```

| Step | Computer | Phone |
|---|---|---|
| Home | PixelHome | PixelHomePhone |
| New table | PixelCreate | PixelCreatePhone |
| Join with a code | PixelJoin | PixelCodePhone, then PixelJoinPhone |
| Join from a link | PixelJoin without the code | PixelJoinPhone |
| Waiting room | PixelLobby | PixelLobbyPhone |
| Arrange | PixelTable | PixelPhone (tablet: PixelTablet) |
| Hand set, waiting | PixelWaiting | PixelPhoneWait |
| Last 10 seconds | PixelLastSeconds | feel test |
| Time ran out, foul | PixelFoul | feel test |
| Showdown | PixelShowdown | PixelPhoneShowdown, and the feel test |
| Scoop, one player | PixelScoop (B: PixelScoopB) | PixelScoopPhone (B: PixelScoopBPhone) |
| Scoop, whole table | PixelScoopTable (B: PixelScoopTableB) | PixelScoopTablePhone |
| Round score, standings | PixelScore | PixelPhoneScore, and the feel test |
| Match end | PixelMatchEnd | PixelMatchEndPhone, and the feel test |
| A friend loses signal | PixelDrop | PixelDropPhone |
| You lose signal | PixelOffline | PixelOfflinePhone |
| You are away: the "I'm back" button | not drawn; PixelLeft shows the old host's choice, which was dropped | PixelLeftPhone, same |
| The menu in a game | not drawn: "Menu" sits where the pictures show "Points" | same |
| Only you are left | not drawn | same |
| Play alone | `choose-game/mix-sizes.png`, which replaced PixelAlone | `choose-game/mix.png`, which replaced PixelAlonePhone |
| Solo, one hand (without the clock in the picture) | PixelSolo, PixelSoloResult | use the phone table |
| Solo, two hands (same) | PixelTwoHands | PixelTwoHandsPhone |
| How to play, points | PixelHowTo, PixelPoints | PixelHowToPhone |
| Settings | `settings-menu/b.png`, which replaced PixelSettings | the same, which replaced PixelSettingsPhone |
| The shared picture | not drawn: `#/dev/share` shows them all | same |
| Players and cards | PixelPlayers, PixelCards | |

Where a still picture and the feel test disagree, the feel test wins: it is newer.

The arranging table is newer than all of these: `sleeve/README.md` and the `sleeve/mix-` pictures.

## Behaviour worth knowing
- **The table, held upright:** no header, in any game. The table begins under the status bar, or under the friends or the two tabs. Beside the top row lie, on the left, the points, "Hand 6/10" and "Best 84"; with friends your points with their sign, "Round 4/10" and your place. On the right is the menu, three lines, and Reset right under it. With friends the clock is at the end of the row of the sort keys, before Give up in open face. While you wait there is no such row and no Reset, and the clock is under the menu. The letters get smaller before anything touches a card. Approved by Igor, with the clock still under the menu.
- **Sorting** has two keys: the four suits, and "A → 2". They lie between the rows and the hand, on a computer and a phone on its side at the start of the bar. The lit one is how the hand lies; just dealt, or after cards were moved by hand, neither is. It only reorders the hand. It is not help.
- **One button:** "Fill the rest" while spots are empty, then "Set hand", in gold. While the filled cards land it is dark, so a second tap cannot set by accident. The rules of filling are below, under "Fill the rest, then Set".
- **Room for special cards:** `barFrom` in `contracts.ts` says where the line and the button begin.
- **Open face:** the same table, a few cards at a time. The button fills, and then says "Set cards", or "Set card" for one. Cards of earlier turns lie a little smaller, as in a hand that is set, and a tap on one means its row. The line by the buttons says the turn and what is still to be done. With one card too many down the button waits. What is left over turns face down and goes off the table. Reset says "Take back" here: it takes this turn's cards back, after a yes. In a turn that leaves a card out the button does not fill, because it would choose which. There it is a dark "Set cards" until enough are down. Of the first five 3 are enough. The first turn is only "Turn 1.", because how many there will be depends on how many go down in it. From the second on it is "Turn 2 of 5." or, with an extra turn, "Turn 2 of 6." Before the first card the line says what the turn asks: "Place 3, 4 or all 5", "Place 2, 1 goes out", or "Place 1, 2 go out" when a single spot is left. Then what is still missing, and at the end how many go out.
- **The streak**, open face alone: from two hands in a row without a foul on, "2 in a row" in gold stands where the best run does. After a hand the line under the title says what it paid, "3 in a row without a foul: +3", also under a new best hand. A foul that ends two or more says "Streak over." The bars and the run have it in them, the board and "Best hand" do not. Drawn in `design/sleeve/open-streak.png`.
- **Give up:** on the table during a hand of open face, in your turn or not, in the quiet look of the sort buttons. Held upright it is at the right end of their row. On a computer, or a phone on its side, it is at the left end of the tray with your cards, away from "Fill the rest" and "Set cards", because a slip would cost the hand. The bottom left stays free for the special cards. A tap asks "Give up this hand?" and says "It counts as a foul.", with "Play on" and "Give up". Escape, Back and a tap beside it mean Play on. Always there and always the same, whatever the cards are, so it is no hint; only while Lost and found is lifted do the cards left out take its place. Not in Fantasyland, not in the Menu. Friends see "Foul" over that board. Asked for by Igor on 26 December 2026.
- **Open face with friends** (switched off for now, see `1-rules.md`): their boards stay in sight, above yours on a phone and beside it on a computer, as small cards with a large rank and suit. A touch on one shows it as large as your own, and the next touch puts it away. Whoever has the turn has a gold edge, the dealer a D. The clock and the burning edge are for whoever has the turn, but only your own turn ticks. Between your turns the buttons stay where they are, dark. Someone in Fantasyland shows backs, as many as they have placed.
- **The table settings,** once open face with friends is switched on, have "The game" on top: All at once or Open face. Open face has its own clock, for each turn, and says which form is played: four players get one card at a time.
- **Fantasyland** is said after the hand that opens it, where the other games say "Most possible", and in the line by the buttons while it is played. Never while arranging the hand before it: that would be help.
- **Selecting cards:** a tap on a card lifts it, with a gold rim, and it stays up. Another tap puts it down. Any number can be up at once. A tap never sends a card anywhere by itself. Asked for by Igor, to move a whole five in one go. It replaced a tap that sent the card to the next free spot.
- **Moving them:** then tap a row, anywhere on it. They go there in the order they stand in the hand: into the empty spots from the left, then in place of other cards, the tapped one first. Cards that make way go to where the arriving ones came from. A single card goes to exactly the spot that was tapped, and swaps with a card there. What does not fit stays selected, without a message.
- **One place at a time:** selected cards are all in the hand, or all in one row. A tap in that same place adds or takes out a card. A tap anywhere else says where they go. So with cards of the middle row selected, another card there is added, any other row receives them, and any tap on the hand, on a card or beside it, takes them back. A tap beside everything puts them all down.
- **What ends a selection:** moving, reset, fill, setting the hand, the end of the clock. Sorting keeps it, and so does switching between two hands, so cards can go to the other hand.
- **Dragging** works too, for a card that is not selected on its own. Dragging a selected card brings all of them, as a small stack, and the spots they would take light up. Letting go on a row does the same as tapping it. Off the rows, cards go to the hand, which opens a gap where they would land, so it can be reordered. Several cards from the hand let go beside both the rows and the hand stay selected, for another try.
- **Never a hint about the selection:** no row looks better than another, and nothing says what the selected cards would make. Only screen readers hear how many are selected.
- **Names of the hands:** a row says what lies in it, as soon as its cards make something: two kings and an empty spot say "Pair". Only that, and only you see it. The cards may be swapped or added to, and the name follows. "High card" is only for a full row, so that no full row is without a name, which would look like a warning. A row that makes nothing yet says nothing, and has no empty plate. Never: what could be made, what is missing, points, bonuses, how the rows compare or a foul. Every name has the same colours, size and place, and none of them moves or makes a sound. Asked for by Igor; before, nothing was named.
- **Where a name goes:** on a small plate over the bottom edge of the row's middle cards, the same on every screen. So the cards keep their size and nothing shifts. Ranks stay clear; on the smallest screens the plate takes the tip of a suit, because letters under 14 pixels are hard to read. A card that is lifted or in the air goes over it, so its rank stays in sight. Asked for by Igor. The numbers are in `nameBox` in `apps/web/src/table/layout.ts`.
- **Its words** are short: "Pair", not "Pair of kings". The results keep the longer ones. The client works them out from its own cards with `packages/poker`, and sends nothing about them. A screen reader finds the name on the row and hears it when it changes.
- **Set hand** works only when all 13 spots hold a card. Check the 13 distinct spots, not whether the hand looks empty. That was a real bug, and with 15 cards the hand is not empty at all.
- **Cards left over** stay in the hand. The line by the buttons counts spots, not cards: "5 cards to place", then "All placed, 2 left out". They swap in like any other card: select, then tap a card or a row, or drag. No hint about which to leave out. Once the hand is set they go off the table.
- **How many cards:** "Cards each" sits next to "Seats" in the table settings, and in Play alone in what a closed game asks. The settings and the waiting room say what four players really get.
- **Choosing a game alone:** first One hand, Two hands or Open face, then only what that game asks, from below on a phone and in the middle elsewhere. The big button starts the last game again, or carries on an open run. All of it is in `choose-game/README.md`.
- **Clock for each hand:** minus, the time, plus, from 0:30 to 5:00 in steps of 15 seconds. Holding a button goes on by itself. At either end that button goes dark. In the waiting room picks sent close together go to the server as one. The pictures show the older three choices. Asked for by Igor.
- **Fill the rest, then Set:** one button for both, asked for by Igor on 26 December 2026. While spots are empty it says "Fill the rest", in a quiet colour. Once everything is down it is gold and says "Set hand". It replaced holding the hand, and a button of its own on a computer. While the cards still fly it is dark, so a second quick tap sets nothing by accident. The free spots get cards from the hand, strongest first, bottom row first, until every spot is full. Strongest means rank alone, ace down to two, and equal ranks go by suit as in Sort, however the hand is sorted. So the highest cards go to the bottom, and with 15 or 17 cards the lowest are left out, in the order they stood in. It does not look for pairs, flushes or anything else, moves nothing already placed and does not set the hand, so it is not help. No question asked. With two hands it fills both, the one in use first.
- **Reset:** all cards go back to the hand, after a yes. With two hands, both. On phones and tablets held upright, and on a phone on its side, it is an arrow turning back, right under the menu, in every game and always in the same place. On a computer it is in the bar. Dark when there is nothing to take back, whatever the cards are, so it is no hint. Not there while you wait, or while a lifted special card of open face has the buttons. It replaced holding the table for 650 ms, so that nothing on the table is hidden. Asked for by Igor.
- **How large those two are:** drawn 34 pixels, 44 on a tablet, and 44 or more to the touch, with 4 between them. Under the marks on the table's edge. On a short phone the rows begin a little lower for it, and the cards are 1 to 3% smaller, about 5% with three friends' open boards. The numbers are in `KEYS` in `apps/web/src/table/layout.ts`. On a phone on its side the table ends before them.
- **The bar on a computer:** the sort keys at the start, then the line of text, the clock, Reset and the one button at the end. Reset asks first, and is dark when there is nothing to reset. Nothing moves when words change. While waiting, Edit hand stands where the button was, and the sort keys and Reset are gone. Alone nobody waits, so everything just goes dark until the result. A phone on its side has the same, with Reset under the menu.
- **Which screens have Reset in the bar:** the computer layout, when the window is at least 500 pixels high. A tablet on its side has it. A phone on its side has it under the menu, and keeps the row names. A narrow window, such as 900 × 700, gets the upright layout.
- **Row names:** Top, Middle and Bottom are not on the table on a computer or held upright, only for screen readers. A phone on its side, the showdown and the results keep them. The pictures still show them. Asked for by Igor for the computer; upright the points lie where "Top" would be.
- **A finger that rests:** nothing happens for holding, anywhere on the table, with a finger or a mouse. Moving more than 7 pixels makes it a drag, at once and however long it rested. Letting go is a tap when it was short: up to 350 ms on the table once cards lie there, because a tap there can move cards, and up to 650 ms in the hand and on an empty table. Later it does nothing. A second finger in the first 200 ms is simply the next tap, for people who use two thumbs. A menu, leaving the page or the end of the clock ends the press. The numbers are in `apps/web/src/table/press.ts`.
- **Other players while arranging:** show how many cards they have placed, never which.
- **Waiting room:** the start button stays off until everyone seated is ready. 2 players are enough.
- **Menu:** top right while arranging, there as an icon, at the showdown, in the standings and while away, and in solo while arranging. Go on, points guide, settings, leave. The clock does not stop for it, so it shows on every page of it (solo has none). Leaving a game in progress asks first and says the same link brings you back. In solo it goes home at once: the run is kept, and the hand on the table waits. The other screens have their own way out.
- **Only you are left:** nobody plays on alone. When only one player is not away, the match stops at that moment, with no clock and nothing dealt. That player waits, ends the match (the podium, with the points so far) or leaves. When someone is back the next round starts by itself. Host or not makes no difference. A showdown that is running is watched to its end first. After the last round there is nothing to stop.
- **A round cut short** counts when two hands were finished: set, or left behind with all 13 placed. Whoever was still arranging sits it out. Otherwise it is called off, no points either way, and the same round number is dealt again.
- **Two hands:** the points and the longer hand names on the boards stay hidden until both hands are set. While arranging, each row has its short name, as with one hand.
- **Share:** after a solo hand, a round of two, and an online round, once everything is told, a button makes a picture of your result. Never while arranging. Asked for by Igor. On a phone it stands between "Most possible" and "Next hand", online beside your points; elsewhere next to Home. It is not there for whoever sat out or ran out of time with spots empty: there is no hand to show.
- **What is in the picture:** your rows as cards, what each is, the bonuses, the points, "A new best hand" when it is one, and the address. A foul is grey and says so. Nobody else: no names, faces or cards of friends, who did not ask to be posted. "+25 each" is a bonus from more than one player, as at the showdown.
- **How the picture looks:** 1080 × 1350, the family of the link picture: gold band, the name, suit cards, night. The table and the deck are the player's own place and card back. One hand has cards at 4 times their size, two hands at 2, with the words beside them. Everything is on whole pixels, letters too, which only works at a few sizes: see `apps/web/src/share/draw.ts`.
- **Where it goes:** the phone's share sheet, with only the file. Closing the sheet says nothing. Where files can't be shared it is copied, and where that fails downloaded, and a short line says which.
- **The display stays on** while a table or a solo game is open, also in the waiting room, and goes off as always in the menus. On an installed iPhone game this needs iOS 18.4. Asked for by Igor.
- **Version:** at the bottom of the list in Settings: the date, the time and the commit of this version, and whether the site has a newer one. "Update" loads it. Over a game it only says so, because loading again would interrupt. Home shows "New version. Update" when there is one, under the menu or, on an upright phone, on the edge of the table, also on coming back to a game that stayed open: an installed game has no reload button. Asked for by Igor.
- **Experience (XP):** 10 for every hand with all 13 cards placed, 5 more without a foul, and half its points, rounded up. Losing takes nothing away. Winning a match, or sharing first place, gives 50. The same alone and with friends. It opens card backs and places, which are looks and nothing else. No daily bonuses, no streaks, nothing to buy. Asked for by Igor, half the points included.
- **Levels:** level 2 takes 150 XP, and each one after that 75 more than the last. Backs open at levels 2, 3, 5, 7, 9, 11, 13 and 15, places at 4, 6, 8, 10, 12, 14 and 16. A solo run gives about 190. At a run a day and two matches a week, the first back comes in the first run and the last after about five weeks. The numbers are in `apps/web/src/xp/xp.ts`.
- **Where XP shows:** one quiet line after a solo hand and a run, a corner of the standings and the podium, and in Settings: a bar under the list, and one line above the card backs and the places. A new back or place takes the place of that line, once, with "Use it". Several at once open in a box: press one to pick it, then "Use it", as often as you like. Whoever was already past a place's level when places arrived has it at once, and hears about it once. Never while arranging: Settings opened from a game show only what you have, and no level.
- **When XP grows:** the bar fills and sounds once for every gain, after the points: a solo hand, a round of two hands, an online round, a match won. Asked for by Igor. How it looks is in `3-motion-and-sound.md`. Any button ends it at once at the right number, and no button waits for it. What a level opened comes after it. If you go on before that, the next result tells you.
- **Once only:** the device remembers what it has not shown yet (`scoop.xp.new`), so a reload, another tab or coming back shows the end and does not play it again. Hands from another device with the same code are never celebrated. In a page out of sight it waits until someone looks.
- **At an end without a new gain:** the end of a run says "190 XP this run", without a plus, sound or movement, because each hand was already shown. The podium says nothing about XP to whoever did not win. Only if you never got to the standings of the last round does the podium show what that round gave.
- **Card backs:** Keyhole, Moonlit and Palm court from the start. Then Harlequin, Pinstripe, Back wall, Carp pond, Bamboo, Matinee, House cat and Thirteen. Locked ones are dimmed and say their level. Everyone sees the whole table in their own back; it is not sent to anyone.
- **Places:** where the table stands. The back room from the start, then Night train, Laundromat, Mountain hut, Aquarium, Ship's cabin, Projection booth and Rooftop, the most different ones first. Chosen in Settings, on a page of their own, with a small picture of each. It shows at once and is not sent to anyone. Approved by Igor from the prototype in `design/environments`.
- **What a place changes:** the table, its edge and what is around it, while arranging, waiting and at the showdown, alone and with friends. Only the table's own colours: the waiting room, the boards after a solo hand, the podium. Nothing: the menus, the standings, the end of a run and everybody's hands laid open. Those have no table, and stay the same dark page.
- **As easy to read everywhere:** every table is exactly as light as the back room's, only the hue differs. `asLightAs` in `apps/web/src/rooms/colour.ts` works that out and a test holds it. Words never lie on a room, always on the table, a panel or a dark plate. Nothing in a place reacts to the cards.
- **The small thing on the table** of a place, such as a mug, lies beside the top row on a wide screen. Held upright the menu and Reset have that corner, so it lies right of the sort keys, between them and the clock or Give up, and is not there when the hand needs the room.
- **What moves in a place:** one or two slow things around the table, never behind a card. Less motion stops them.
- **Settings:** a short list that says what is set now, and a page for each line: You (name, face, other devices), Cards (backs, four colours), Place, Sound and motion. Chosen by Igor from three options in `design/settings-menu`, because everything on one page meant scrolling to the card backs and the places. A language would be one more line, with a page of its own.
- **Back in Settings** goes one step up, and the browser's and the phone's Back do the same: from a page to the list, from the list to where you came from. The portrait on Home and a player code's link go straight to You, and Back from there still passes the list.
- **Settings on a computer:** from 900 by 500 pixels the list stays beside the page and starts on Cards. Back then leaves Settings, because nothing was covered. A phone on its side has the list two by two.
- **Settings during a game:** the same list without You, and without Place while you have only the back room. Back goes from a page to the list and from there to the table. Close goes to the table at once.
- **Use on another device:** in Settings, under You. "Get a code" shows a code big enough to read across a table, with Copy and Copy link. "Type a code" on the other device shows whose it is and asks before joining. After that one line says "Up to date", "Sending" or "Waiting for a connection". Not there in a build without a server. The rules are in `4-online.md`.
- **XP stays on the device,** or on all that share a code, as a list of the hands that counted, so the same hand never counts twice. Resetting the solo records leaves it alone.
- **Four colours:** spades dark, hearts red, diamonds blue, clubs green. A setting returns to two colours.

## Look
| | |
|---|---|
| Night (background) | `#17101f` |
| Table, in the back room | `#64203a`, lit `#6d2540`. The other places: `apps/web/src/rooms/places` |
| Wood | `#a35a2a`, shade `#5a2c1c` |
| Text | `#f6ead0`, quiet `#cdb9d8` |
| Gold | `#f2b63c`, light `#ffd070`, shade `#a8661f` |
| Losing points, warnings | `#ff9a7a` |
| Stamp red | `#c42f3a` |
| Panels | `#2a1f38`, edge `#5b4478`, shade `#3a2c4a` |

- Fonts: **Jersey 10** for everything, **Jacquard 24** for the title and big moments only. Both are on Google Fonts.
- Everything sits on a 4px grid. Panels and buttons have stepped corners made with four box shadows, no rounding or blur.
- Tap targets are at least 44px.
