# Online play

What the design needs. The technology is a suggestion, so check current docs and agree with Igor before starting.

## The server owns
- The shuffle (use a cryptographic random source), the deal, and who is in which seat
- The clock: send a deadline, not ticks. Clients draw the countdown. It takes 0:30 to 5:00 in whole steps of 15 seconds and refuses the rest
- How many cards a round deals: the table's setting, or fewer when the deck is short (`1-rules.md`)
- Checking hands: 13 different cards out of the ones dealt, in rows of 3, 5 and 5
- Scoring, with the shared rules code

Before the showdown a client receives its own cards and, for the others, only a count of placed cards, whether they are set, and whether they are connected. Never send other cards "hidden": anyone can read them. The cards a player leaves out are never sent to anyone else, not at the showdown either.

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
TypeScript throughout, React for menus, canvas for the table, one shared rules package. For the table, one small stateful process each with WebSockets, such as a Cloudflare Durable Object per table, or a plain Node server with WebSockets if hosting that is easier. There is little to store: nothing needs a database at first. Solo records and experience stay on the device. A device counts its own rounds from the showdown it is sent.
