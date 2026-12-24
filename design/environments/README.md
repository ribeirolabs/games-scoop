# Places to play

The prototype of eight looks for the table. Igor approved all eight on 24 December 2026, and they are in the game now, in `apps/web/src/rooms`. Change them there. This stays for the record.

It runs the game's own table and showdown from `apps/web/src` and only replaces what is around and under the cards, so sizes, cards, springs and buttons are the real ones.

| File | What it does |
|---|---|
| `src/envs.js` | The eight places. Start here to change one |
| `src/room.js` | Paints a place once, then copies it each frame |
| `src/envTable.js`, `src/envShow.js` | Where the game's two scenes ask the place how to look |
| `src/paint.js` | Pixel painting, and `asLightAs`, which gives every table exactly today's lightness |
| `src/main.jsx`, `src/Notes.jsx` | The page around it |

```
npm ci                                      # once, at the top of the repo
node design/environments/build.mjs          # makes dist/index.html, one file, no outside requests
node design/environments/shots.mjs <folder> # every place, moment and size
node design/environments/motion.mjs         # everything moves, and Less motion stops it
node design/environments/measure.mjs        # contrast, drawing time, code size. Build again after
```

Not covered: solo, two hands, the standings, the podium and the menus.
