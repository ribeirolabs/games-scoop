# Motion and sound

Open `feel/index.html` and play a few hands first. The numbers live in `feel/page.html`: `FEELS` for the springs, `S` for the sounds. Rebuild with `python3 build.py`.

It draws the table on one canvas, with buttons in normal HTML. That works well on a phone, and the same split is a good start for the game.

## Springs
| | Punchy (default) | Less motion |
|---|---|---|
| Stiffness, damping | 380, 23 | 210, 25 |
| Card tilt | 1 | 0.5 |
| Jump when scoring | 18 | 10 |
| Screen shake | on | off |
| Sparks | 1 | 0.35 |
| Freeze on big hits | 90 ms | none |

Physics runs in fixed steps of 1/120 s, so it feels the same at any frame rate. With `prefers-reduced-motion`, shake and flash are off as well.

## The moments
| Moment | What happens |
|---|---|
| Deal | The cards fly in 48 ms apart, then turn over 44 ms apart, each with a snap that climbs in pitch |
| Drag | The card lifts, leans with speed and casts a longer shadow. A spot lights up under it |
| Select | The card lifts and gets a gold rim, with the pick up sound. Less where cards are close together, so it never hides the rank behind it. It stays behind the next card in the hand |
| Several cards land | One after another, 50 ms apart, each with the put down sound: a quick run, not one loud hit. With less motion they go together, with one sound |
| Someone sets | A double knock and a "Set" tag on their portrait |
| Clock | The table's edge burns down like a fuse. In solo there is no clock, and the edge is plain wood |
| Last 10 seconds | A tick each second, louder and higher. The room darkens at the edges |
| Last 5 | Ticks double, a heartbeat joins, the edges turn red, loose cards shake |
| Showdown | Row by row. Their cards turn, then the winning cards jump one at a time, one note each, climbing across all three rows |
| Chance of a scoop | If the first two rows are won: dark room, two heartbeats, slower cards |
| Bonus | The label turns gold and shows the points. Jump, notes and sparks grow with the bonus. From +12, the table shakes and time stops for a beat |
| Scoop | Their cards are laid out, swept to you, then "Scoop!" slams down. Then 3 points are counted out |
| Whole table | Gold band, the 十三 stamp, the cat |
| Scooped | Your cards are swept away. "Scooped!" lands, then sags |
| Standings | Points count up, players pass one place at a time, the crown moves last |
| Match end | Podium from 4th to 1st, a drumroll in the dark before the winner, crown, confetti, cat |
| Experience | After the points, a short pause, then the bar fills in steps while +XP counts up: about 0.6 s with the pause for 10, about 1.2 s for 60. The new part is cream, and turns gold when it lands. With less motion only the end shows, with one short sound |
| A new level | The bar fills to the end and blinks, the number jumps out, squares fly off. Then the bar empties and goes on. Several levels in one go each get this, a little shorter |
| A new card back or place | About a second after the bar has landed, it turns over in the line under the result, with the sound of one card. With less motion it is just there. Nothing waits for it |
| The place around the table | Slow: hills go by, snow falls, a drum turns, the sea rises and falls. Painted 15 times a second, however fast the cards move. Still with less motion |
| Hold | Holding anywhere on the table runs showdowns 2.6 times faster |

Online, everyone watches the same showdown but may hold to speed it up. Run it locally from the server's result and wait for each player's "ready" before the next round.

## Sound
All sounds are generated with Web Audio, with no files. Notes come from a C minor pentatonic scale. Igor makes beats, so expect him to replace some of these with his own samples: keep each sound behind a named function, as in `S`.

- Experience has three sounds: `gain`, round drops that glide up as the bar fills, `gained`, a small bell with more notes for a bigger gain, and `level`. All are quieter than the points, and nothing like their ticks. A small gain starts higher and is over sooner, but all end on the same note.
- Browsers block sound until the first touch. Start audio on a tap, before the first deal.
- On iPhone, sound plays in silent mode and follows the volume buttons, like a video. That stops music from other apps, so the game only holds the phone's audio while Card sounds or Music is on and the page is in sight. With both off there is no audio at all.
- Phones may vibrate on key moments. iPhones ignore it, so never rely on it.

## Music
The promo's tune, asked for by Igor: plucked bass, brushes, soft drum, a few chords, 120 a minute, in the key of the sounds. `apps/web/src/kit/tune.ts` makes it, for the game and for `npm run promo`. No files.

- **The loop** is 32 bars, 64 seconds: eight verses of four bars. The first is the promo's. In the others the line walks elsewhere, or the drum, the brushes or the chords sit out. What rings past the end goes on at the start, so there is no seam.
- **When:** from the deal to the last result, alone and online, on between hands, and through the standings and the end of a match. It comes and goes in about a second. Everywhere else the lobby's tune plays.
- **The lobby's tune**, asked for by Igor: home, choosing a game, the waiting room, Settings, How to play, and when a match stops for lack of players. Going between those never restarts it. A little melody on a soft mallet over a lazy bass, with soft chords and light brushes, at the table's pace but half as busy. The loop is 32 bars, 64 seconds, and the melody rests for the last eight. Igor picked it out of three, which are in `design/lobby-music`. `apps/web/src/kit/lobby.ts` makes it.
- **Into a game** the table's tune comes in from its top on the lobby's next beat, and the lobby's goes a third of a second before it. The deal waits for neither: if the table's tune is not made yet, the lobby's plays on until it is. **Back out** the lobby's comes up slowly, from where it was.
- **How loud:** the player chooses Off, Low, Medium or High in Settings, asked for by Igor, because a phone's buttons turn music and sounds up and down together. `LEVEL` in `kit/music.ts` has the numbers. The one setting covers both tunes. The lobby's is about 5 dB softer than the table's, and about the same on a phone's speaker, which loses the table's bass. Medium is the default, about 5 dB lower against the sounds than in the promo. High is as in the promo, Low 5 dB below Medium. At Medium, a typical beat is 7 dB under a card put down and 11 under a card turning over. The brushes are softer than in the promo, and the bass has a few more overtones, because a phone's speaker gives nothing of its low notes.
- **It makes room** for the clock's last 10 seconds, the showdown, fouls, big bonuses, a little for experience and more for a new level, and most of all the scoop, where it nearly stops. Each sound in `S` that wants room says so with `room(how far down, how long)`. With Card sounds off it does not step back.
- **Music and Card sounds** are separate. Music on its own works, and turning it on again goes on where it was. Off means nothing is made or kept, so back on takes a moment: it is made again.
- **After a lock, a call or another app** an iPhone waits for the first touch, because the player may have put on music of their own. Other devices go on when the page is seen again. The first touch anywhere starts it, in the menus too, and on an iPhone that stops music from other apps unless Music and Card sounds are both off.
- **Two windows:** only the one touched last plays.
- A worker makes each loop at the first touch, first the one that is needed now, then the other, so it is there before the deal. The browser repeats it by itself, so no code runs while it plays. Together they take 18 MB of memory: 12 for the table's, 6 for the lobby's, which has half the sample rate.
