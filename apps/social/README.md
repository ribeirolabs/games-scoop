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
