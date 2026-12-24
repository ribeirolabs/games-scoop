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
      └─ Settings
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
| Play alone | PixelAlone | PixelAlonePhone |
| Solo, one hand (without the clock in the picture) | PixelSolo, PixelSoloResult | use the phone table |
| Solo, two hands (same) | PixelTwoHands | PixelTwoHandsPhone |
| How to play, points | PixelHowTo, PixelPoints | PixelHowToPhone |
| Settings | PixelSettings | PixelSettingsPhone |
| Players and cards | PixelPlayers, PixelCards | |

Where a still picture and the feel test disagree, the feel test wins: it is newer.

## Behaviour worth knowing
- **Moving cards:** drag to a spot, or tap to send it to the next free one. Dropping on a taken spot swaps the two. Dropping anywhere off the rows returns the card to the hand. The hand opens a gap where the card would land, so it can be reordered.
- **Set hand** works only when all 13 spots hold a card. Check the 13 distinct spots, not whether the hand looks empty. That was a real bug, and with 15 cards the hand is not empty at all.
- **Cards left over** stay in the hand. The line by the buttons counts spots, not cards: "5 cards to place", then "All placed, 2 left out". To swap one in: drag it onto a card, or tap it (it lifts) and then tap the card. Or tap the card back to the hand first, then the leftover. No hint about which to leave out. Once the hand is set they go off the table.
- **How many cards:** "Cards each" sits next to "Seats" in the table settings, and above the two modes in Play alone. The settings and the waiting room say what four players really get.
- **Clock for each hand:** minus, the time, plus, from 0:30 to 5:00 in steps of 15 seconds. Holding a button goes on by itself. At either end that button goes dark. In the waiting room picks sent close together go to the server as one. The pictures show the older three choices. Asked for by Igor.
- **Hold the hand** to fill the rest: the free spots get cards from the hand, left to right, bottom row first, until every spot is full. It moves nothing already placed, never looks at the cards and does not set the hand, so it is not help. No question asked. With two hands it fills both, the one in use first.
- **Hold the table** (the felt or a placed card) to reset: all cards go back to the hand, after a yes. With two hands, both. Neither has a button on screen; a short hint says how when the table or the hand is empty. The pictures still show the older row of buttons.
- **How a hold works:** 650 ms, with a finger or the left mouse button, on a card or beside one. No card moves while the finger rests. A ring of dots fills around it from 200 ms. Moving more than 7 pixels makes it a drag, at once. Letting go before 350 ms is a tap; later, with the ring showing, it does nothing. A second finger, a menu, leaving the page or the end of the clock also cancel it. With nothing to fill or reset there is no ring and nothing happens. The numbers are in `apps/web/src/table/hold.ts`. It replaced a double tap, whose first tap already moved a card. Asked for by Igor.
- **Sort by rank / Sort by suit** is one button that switches. It only reorders the hand. It is not help.
- **Other players while arranging:** show how many cards they have placed, never which.
- **Waiting room:** the start button stays off until everyone seated is ready. 2 players are enough.
- **Menu:** top right while arranging, at the showdown, in the standings and while away, and in solo while arranging. Go on, points guide, settings, leave. The clock does not stop for it, so it shows on every page of it (solo has none). Leaving a game in progress asks first and says the same link brings you back. In solo it goes home at once: the run is kept, and the hand on the table waits. The other screens have their own way out.
- **Only you are left:** nobody plays on alone. When only one player is not away, the match stops at that moment, with no clock and nothing dealt. That player waits, ends the match (the podium, with the points so far) or leaves. When someone is back the next round starts by itself. Host or not makes no difference. A showdown that is running is watched to its end first. After the last round there is nothing to stop.
- **A round cut short** counts when two hands were finished: set, or left behind with all 13 placed. Whoever was still arranging sits it out. Otherwise it is called off, no points either way, and the same round number is dealt again.
- **Two hands:** hand names and points on the boards stay hidden until both hands are set.
- **Four colours:** spades dark, hearts red, diamonds blue, clubs green. A setting returns to two colours.

## Look
| | |
|---|---|
| Night (background) | `#17101f` |
| Table | `#64203a`, lit `#6d2540` |
| Wood | `#a35a2a`, shade `#5a2c1c` |
| Text | `#f6ead0`, quiet `#cdb9d8` |
| Gold | `#f2b63c`, light `#ffd070`, shade `#a8661f` |
| Losing points, warnings | `#ff9a7a` |
| Stamp red | `#c42f3a` |
| Panels | `#2a1f38`, edge `#5b4478`, shade `#3a2c4a` |

- Fonts: **Jersey 10** for everything, **Jacquard 24** for the title and big moments only. Both are on Google Fonts.
- Everything sits on a 4px grid. Panels and buttons have stepped corners made with four box shadows, no rounding or blur.
- Tap targets are at least 44px.
