# Pictures for sharing

Ten pictures, 1200 by 630, made from the game itself. `npm run social` makes them all again, in under a minute. `npm run social -- five royal` makes only those.

- `apps/web/public/social.png` is the one shown when a link is shared. It is left out of what is kept for offline play.
- The other nine go to `design/social/`.

| Where | What |
|---|---|
| `apps/web/src/dev/social.demo.tsx` | The moments: fixed cards, scored by the real rules. It refuses a card dealt twice, or points that could not happen. Development only, not in the build |
| `shots.ts` | For each picture: the screen, how to get to the moment, the tilt. `THUMBNAIL` says which one is for links |
| `picture.ts` | What is around the screen: the name, the suits, the background |
| `make.ts` | Opens the game with its own clock and its own chance, so the same moment comes every time |

After a change to how the game looks, run it and look at every picture, small ones too.
Outside Claude's machines it needs a browser first: `npx playwright install chromium`.

# The film

About ten minutes of play, upright, 1080 by 1920 at 60 pictures a second, in parts that also work alone. It is not kept in the repository: give a folder outside it.

- `npm run video -- /some/folder` films every part, in about 20 minutes on four cores. `... /some/folder foul 20` films only that one, and only 20 seconds of it.
- `npm run join -w @scoop/social -- /some/folder 30.4` puts them together as `scoop.mp4`, with the times in `times.txt`. The number is where in `friends` the opening scoop starts. Needs `ffmpeg`, as filming does.

`parts.ts` has the deals and what happens. `player.ts` is the thumb that plays. `clock.js` holds the game's time still and moves it one picture at a time, so nothing is ever skipped, and writes the sound on that same clock. Online rounds run on the real engine in the page: `apps/web/src/dev/filmNet.ts`.

# The promo

25 seconds for Reels, Shorts and the like: `npm run promo -- /some/folder`, about 4 minutes. `... /some/folder royal` films only that shot again, and `none` only puts it together.
`promo.ts` has the shots, the camera and the words. `beat.ts` cuts the game's own tune (`apps/web/src/kit/tune.ts`) to the film. The game's Music is off while filming. Every cut falls on a beat.
