# Online play

What the design needs. The technology is a suggestion, so check current docs and agree with Igor before starting.

## The server owns
- The shuffle (use a cryptographic random source), the deal, and who is in which seat
- The clock: send a deadline, not ticks. Clients draw the countdown. It takes 0:30 to 5:00 in whole steps of 15 seconds and refuses the rest
- How many cards a round deals: the table's setting, or fewer when the deck is short (`1-rules.md`)
- Checking hands: 13 different cards out of the ones dealt, in rows of 3, 5 and 5
- Scoring, with the shared rules code

Before the showdown a client receives its own cards and, for the others, only a count of placed cards, whether they are set, and whether they are connected. Never send other cards "hidden": anyone can read them. The cards a player leaves out are never sent to anyone else, not at the showdown either.

**Open face** has one exception: the cards a player has set for good are on the board everyone is sent (`SeatView.board`). For Fantasyland that board stays empty and only a count goes out. A player is not even sent their own next cards before it is their turn, and a discard is gone from every message, also theirs, once the turn is over. The server deals the whole round at the start and keeps the rest to itself (`packages/engine/src/open.ts`). A game from before open face is told to reload when it wants to sit at such a table, and the host cannot switch to it while someone with one is seated.

## A table's life
```
waiting → arranging → showdown → standings → arranging … → finished
```
- **waiting → arranging:** the host starts, at least 2 seated, all ready
- **arranging → showdown:** everyone is set, or the deadline passes
- A set hand can be edited until that moment, as long as someone else is still arranging
- **standings → arranging:** everyone connected is ready, with a time limit so one person cannot stall the table

Send the arrangement as it changes, lightly throttled. If someone disconnects with all 13 placed, there is a hand to use.

## Joining
- A 4-character code and a link. Leave out characters that look alike (0/O, 1/I)
- No account: a name and a face. Keep a private token on the device so the same person gets the same seat back
- Limit code guesses, and let tables expire

## Losing signal
| | |
|---|---|
| Dropped | Seat goes grey with a countdown. The round goes on |
| Back in time | Same cards, same arrangement, clock where it really is |
| Not back at the deadline, all 13 placed | The hand counts |
| Not back at the deadline, cards missing | They sit the round out, 0 points against everyone |
| Not back within 1 minute, or left | They are **away**: still at the table, greyed out, not dealt in. The game goes on without them and nobody waits for them |
| Opens the game again while away | An "I'm back" button. Press it and they are dealt in next round, with the points they had |
| Only one player left who is not away | The match stops, at any stage. They wait, end it or leave: see "Only you are left" in `2-screens.md` |
| The host drops | The next seat becomes host, so nobody is stuck |

The "sit out" rule is for people who lost signal. Someone who is connected and runs out of time fouls. Igor confirmed the 1 minute and the away rule on 23 December 2026. They replace the earlier idea of the host choosing what happens. The new host and "13 placed" rules are proposals that nobody has confirmed yet. Igor asked for the stop when one player is left; what happens to the round cut short is our choice.

## Suggested technology
TypeScript throughout, React for menus, canvas for the table, one shared rules package. For the table, one small stateful process each with WebSockets, such as a Cloudflare Durable Object per table, or a plain Node server with WebSockets if hosting that is easier. There is little to store: nothing needs a database at first. Solo records and experience stay on the device, unless the player asks for a code (below). A device counts its own rounds from the showdown it is sent.

## One player on several devices
Asked for by Igor on 24 December 2026: play on a computer and a phone and keep the score, without an account. The details below are our choice.

- **The code:** 12 letters and digits, `K7Q2-M9XD-4HTP`, made by the server. Whoever has it is that player. It is also the backup, and there is no other way back. Case, spaces and dashes do not matter.
- **The link** keeps the code after the `#`, so no server sees it. The game takes it out of the address at once and asks before joining.
- **Shared:** name, face, card back, place, experience, unlocks shown, solo records, open solo runs. **Not shared:** sound, music, vibration, motion, suit colours, and the number of cards chosen for solo.
- **Without a code** nothing is sent, and nothing changes.

| When both have something | |
|---|---|
| Experience | Every hand of both, each once |
| Records | The best. After "Reset solo records" only those made since count, on every device that has heard of it |
| Name, face, card back, place | From the code when joining. After that the latest change, each by itself |
| The same run on both | The one with more hands played goes on. With as many on both, the one touched last |
| A run finished on one, open on the other | It is finished |
| A different run on each | Both are kept. The one touched last is on the table, and the other comes when it ends |
| The same hand of the same run | The latest. It counts once, or twice if each device dealt its own cards |

- **Clocks:** a change is always stamped later than what it replaces, by the server's clock. A device with a wrong clock wins or loses nothing by it.
- **When it sends:** 3 seconds after a change; moved cards within a minute or when the page is left. It asks for news on opening the game, coming back to it, going to another page and when the network returns. No socket and no polling, so two devices side by side do not follow each other card by card.
- **During a game** nothing that comes in changes the screen. In a solo run that went further elsewhere, a small button says so and takes you there. The same holds for a game in another tab of the browser, as long as that tab is in view.
- **Tables** belong to the device that sat down. The same person opening the table's link on a second device is a second player there. Both count the experience of their own hands.
- **Ending it:** "Stop using it here" leaves everything on the device. "Delete the saved copy" ends the code for every device, and each keeps what it has. A copy nobody opens for a year goes by itself, and the screen says so.

A best made on a device that has not heard of a reset yet goes with the reset. Its experience and its run stay.
