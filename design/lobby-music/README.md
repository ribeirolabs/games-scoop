# Music outside a game

**Igor picked C, `c-something-to-hum`.** It is in the game: `apps/web/src/kit/lobby.ts`. A and B are kept here, with their code, and are not in the game.

The three ideas, for home, choosing a game, the waiting room, Settings and How to play. Each file plays about 28 seconds of it, then someone deals and the table's tune comes in, as in the game.

| | Idea | Pace | Who plays | Loop |
|---|---|---|---|---|
| `a-slow-hand` | The table's own bass line, at two thirds of its pace | 80 a minute | Plucked bass, long soft chords. No drum, no brushes | 60 s |
| `b-late-bar` | A small bar, late: a slow waltz | 90 a minute, three to a bar | Bass, electric piano, brushes, a few notes on a soft mallet in the gaps | 64 s |
| `c-something-to-hum` | A little melody over a lazy bass | 120 a minute, but half as busy as the table | Mallet melody, bass, soft chords, light brushes. The melody rests for the last 16 s | 64 s |

All in C minor, like the table's tune and the sounds. Made in code, no files in the game, no samples.

**Into the deal:** the lobby drops away for a third of a second and the table's tune comes in on the lobby's next beat, from its top. In `c` both have the same pace, so the beat never changes. In `b` a bar lasts as long as one of the table's. In `a` it picks up speed. The deal itself waits for nothing.

## Measured, not heard
These were written by an AI that cannot listen. Whether they are pleasant is for a person to say. `node design/lobby-music/render.ts` makes the files again and prints the numbers. Loudness is in LUFS, before the Music setting.

| | Peak | Loudness | Over 200 Hz | Over 400 Hz | Step at the seam, against the biggest inside |
|---|---|---|---|---|---|
| The table | 1.07 | -16.8 | -27.6 | -32.9 | 0.0956 of 0.285 |
| `a-slow-hand` | 0.49 | -20.2 | -29.2 | -34.4 | 0.0093 of 0.059 |
| `b-late-bar` | 0.51 | -20.5 | -28.6 | -31.7 | 0.0108 of 0.1345 |
| `c-something-to-hum` | 0.53 | -22 | -28.1 | -32.2 | 0.0126 of 0.1126 |

- Each is 3 to 5 dB softer than the table's tune, and 0 to 2 dB softer in what a phone's speaker gives.
- Nothing clips: in the game the peaks are about a tenth of full at Medium.
- "Over 200 Hz" stands in for a phone's speaker. It was not played on one.
